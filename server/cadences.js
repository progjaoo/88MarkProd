import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { pool, transaction, unpack } from './db.js';
import { authorize, getRecord, listRecords, saveRecord, audit, notify } from './records.js';
import { editable, uuid } from './validation.js';
import { fail, localToday } from './security.js';

const cadenceInput = z.object({ cadenceId: uuid }).strict();

export async function leadCadences(user, leadId) {
  authorize(user, 'leads');
  authorize(user, 'cadences');
  await getRecord(pool, user, 'leads', leadId);
  const [cadences, enrollments] = await Promise.all([
    listRecords(user, 'cadences'),
    pool.query(`SELECT e.id,e.cadence_id AS "cadenceId",e.status,e.step_index AS "stepIndex",
      e.steps,e.started_at AS "startedAt",e.next_run_at AS "nextRunAt",e.ended_at AS "endedAt",
      e.last_error AS "lastError",c.title AS "cadenceTitle"
      FROM crm_cadence_enrollments e JOIN m_cadences c ON c.id=e.cadence_id
      WHERE e.lead_id=$1 ORDER BY e.created_at DESC LIMIT 100`, [leadId])
  ]);
  return {
    cadences: cadences.filter(item => item.status === 'Ativa' && item.steps?.length),
    enrollments: enrollments.rows.map(row => ({ ...row, stepCount: row.steps.length, steps: undefined }))
  };
}

export async function enrollLeadCadence(user, leadId, input) {
  authorize(user, 'leads', true);
  authorize(user, 'cadences', true);
  const data = cadenceInput.parse(input);
  return transaction(async db => {
    const lead = unpack(await getRecord(db, user, 'leads', leadId, true));
    if (['Fechado', 'Perdido'].includes(lead.status)) fail(422, 'Oportunidades fechadas ou perdidas não podem iniciar uma cadência.');
    const cadence = unpack(await getRecord(db, user, 'cadences', data.cadenceId, true));
    if (cadence.status !== 'Ativa' || !cadence.steps?.length) fail(422, 'Escolha uma cadência ativa com etapas configuradas.');
    const existing = (await db.query(`SELECT id FROM crm_cadence_enrollments
      WHERE cadence_id=$1 AND lead_id=$2 AND status='Ativa' FOR UPDATE`, [cadence.id, lead.id])).rows[0];
    if (existing) return { id: existing.id, alreadyActive: true };
    const id = randomUUID();
    const delay = cadence.steps[0].afterDays;
    const next = new Date(Date.now() + delay * 86400000).toISOString();
    await db.query(`INSERT INTO crm_cadence_enrollments(id,cadence_id,lead_id,created_by,steps,next_run_at)
      VALUES($1,$2,$3,$4,$5,$6)`, [id, cadence.id, lead.id, user.id, JSON.stringify(cadence.steps), next]);
    await audit(db, user, 'cadence_start', 'leads', lead.id, { cadenceId: cadence.id, enrollmentId: id });
    return { id, alreadyActive: false, nextRunAt: next };
  });
}

export async function stopLeadCadence(user, leadId, enrollmentId) {
  authorize(user, 'leads', true);
  authorize(user, 'cadences', true);
  return transaction(async db => {
    await getRecord(db, user, 'leads', leadId, true);
    const row = (await db.query(`SELECT id,status FROM crm_cadence_enrollments
      WHERE id=$1 AND lead_id=$2 FOR UPDATE`, [uuid.parse(enrollmentId), uuid.parse(leadId)])).rows[0];
    if (!row) fail(404, 'Cadência não encontrada nesta oportunidade.');
    if (row.status === 'Ativa') {
      await db.query(`UPDATE crm_cadence_enrollments SET status='Cancelada',next_run_at=NULL,ended_at=now(),updated_at=now() WHERE id=$1`, [row.id]);
      await audit(db, user, 'cadence_stop', 'leads', leadId, { enrollmentId: row.id });
    }
    return { status: row.status === 'Ativa' ? 'Cancelada' : row.status };
  });
}

export async function runCadences(user) {
  authorize(user, 'cadences', true);
  return transaction(async db => {
    await db.query('SELECT pg_advisory_xact_lock(884500)');
    const due = (await db.query(`SELECT * FROM crm_cadence_enrollments
      WHERE status='Ativa' AND next_run_at<=now() ORDER BY next_run_at LIMIT 100 FOR UPDATE SKIP LOCKED`)).rows;
    let executed = 0;
    for (const enrollment of due) {
      const leadRow = await getRecord(db, user, 'leads', enrollment.lead_id, true);
      let lead = unpack(leadRow);
      const step = enrollment.steps[enrollment.step_index];
      if (!step) {
        await db.query(`UPDATE crm_cadence_enrollments SET status='Concluída',next_run_at=NULL,ended_at=now(),updated_at=now() WHERE id=$1`, [enrollment.id]);
        continue;
      }
      if (['Fechado', 'Perdido'].includes(lead.status)) {
        await db.query(`UPDATE crm_cadence_enrollments SET status='Cancelada',next_run_at=NULL,ended_at=now(),updated_at=now() WHERE id=$1`, [enrollment.id]);
        await audit(db, user, 'cadence_auto_stop', 'leads', lead.id, { enrollmentId: enrollment.id, reason: lead.status });
        continue;
      }
      let result = {};
      if (step.action === 'Criar tarefa') {
        const board = unpack((await db.query('SELECT * FROM m_boards ORDER BY created_at LIMIT 1')).rows[0]);
        if (!board) fail(422, 'Crie um quadro de demandas antes de executar esta etapa.');
        let taskOwnerId = lead.ownerId || null;
        if (taskOwnerId && !(await db.query('SELECT id FROM users WHERE id=$1 AND active', [taskOwnerId])).rowCount) taskOwnerId = null;
        const task = await saveRecord(db, user, 'tasks', {
          title: `${step.title}: ${lead.title}`.slice(0, 500), status: 'Aberta', boardId: board.id,
          column: board.columns[0], kind: 'Demanda', ownerId: taskOwnerId || '', clientId: lead.clientId,
          dueDate: localToday(), description: step.title
        });
        result = { taskId: task.id };
      } else if (step.action === 'Marcar perdido') {
        lead = await saveRecord(db, user, 'leads', { ...editable('leads', lead), status: 'Perdido' }, lead.id, lead.version);
        result = { status: 'Perdido' };
      } else {
        await notify(db, lead.ownerId || enrollment.created_by, step.title, '/app/comercial?item=' + lead.id);
        result = { notifiedUserId: lead.ownerId || enrollment.created_by };
      }
      await db.query(`INSERT INTO crm_cadence_step_runs(id,enrollment_id,step_id,step_index,action,result)
        VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(enrollment_id,step_index) DO NOTHING`,
      [randomUUID(), enrollment.id, uuid.parse(step.id), enrollment.step_index, step.action, JSON.stringify(result)]);
      const nextIndex = enrollment.step_index + 1;
      const nextStep = enrollment.steps[nextIndex];
      if (!nextStep || lead.status === 'Perdido') {
        await db.query(`UPDATE crm_cadence_enrollments SET step_index=$2,status='Concluída',next_run_at=NULL,ended_at=now(),updated_at=now(),last_error=NULL WHERE id=$1`, [enrollment.id, nextIndex]);
      } else {
        const nextRun = new Date(Date.now() + nextStep.afterDays * 86400000).toISOString();
        await db.query(`UPDATE crm_cadence_enrollments SET step_index=$2,next_run_at=$3,updated_at=now(),last_error=NULL WHERE id=$1`, [enrollment.id, nextIndex, nextRun]);
      }
      await audit(db, user, 'cadence_step', 'leads', lead.id, { enrollmentId: enrollment.id, stepIndex: enrollment.step_index, action: step.action });
      executed++;
    }
    return { executed };
  });
}

export function installCadences(app) {
  app.get('/api/leads/:id/cadences', async (req, res) => res.json(await leadCadences(req.user, req.params.id)));
  app.post('/api/leads/:id/cadences', async (req, res) => res.status(201).json(await enrollLeadCadence(req.user, req.params.id, req.body)));
  app.delete('/api/leads/:id/cadences/:enrollmentId', async (req, res) => res.json(await stopLeadCadence(req.user, req.params.id, req.params.enrollmentId)));
}
