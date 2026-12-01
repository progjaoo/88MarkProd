import { randomUUID } from 'node:crypto';
import { resolve, sep } from 'node:path';
import {removeStoredFile as unlink} from './blobStorage.js';
import multer from 'multer';
import { z } from 'zod';
import { pool, transaction } from './db.js';
import { audit } from './records.js';
import { clientScope, hasCapability } from '../shared/permissions.js';
import { digest, fail, token } from './security.js';
import { uuid } from './validation.js';

const optionalUuid = z.union([uuid, z.literal('')]).optional();
const safeName = value => String(value || '').split(/[\\/]/).at(-1).replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 250) || 'arquivo';

function requireDrive(user, write = false) {
  if (!hasCapability(user, 'drive')) fail(403, 'Seu perfil não tem permissão para acessar os arquivos.');
  if (write && user.role === 'viewer') fail(403, 'Seu acesso é somente leitura.');
}

function clientClause(user, values) {
  const scope = clientScope(user);
  if (scope.all) return '';
  values.push(scope.clientIds);
  return ` AND (client_id IS NULL OR client_id=ANY($${values.length}::uuid[]))`;
}

async function assertClient(db, user, clientId) {
  if (!clientId) return;
  const scope = clientScope(user);
  if (!scope.all && !scope.clientIds.includes(clientId)) fail(404, 'Pasta não encontrada.');
  if (!(await db.query('SELECT id FROM m_clients WHERE id=$1', [clientId])).rowCount) fail(422, 'Escolha um cliente existente.');
}

async function getFolder(db, user, id, lock = false) {
  uuid.parse(id);
  const folder = (await db.query(`SELECT * FROM drive_folders WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id])).rows[0];
  if (!folder) fail(404, 'Pasta não encontrada.');
  const scope = clientScope(user);
  if (!scope.all && folder.client_id && !scope.clientIds.includes(folder.client_id)) fail(404, 'Pasta não encontrada.');
  return folder;
}

async function getFile(db, user, id, lock = false) {
  uuid.parse(id);
  const file = (await db.query(`SELECT * FROM drive_files WHERE id=$1 ${lock ? 'FOR UPDATE' : ''}`, [id])).rows[0];
  if (!file) fail(404, 'Arquivo não encontrado.');
  const scope = clientScope(user);
  if (!scope.all && file.client_id && !scope.clientIds.includes(file.client_id)) fail(404, 'Arquivo não encontrado.');
  return file;
}

async function ensureParentClient(db, user, parentId, clientId) {
  if (!parentId) return clientId;
  const parent = await getFolder(db, user, parentId);
  if (parent.client_id && clientId && parent.client_id !== clientId) fail(422, 'A pasta de destino pertence a outro cliente.');
  return parent.client_id || clientId;
}

async function breadcrumbs(db, folder) {
  const items = [];
  let current = folder;
  while (current) {
    items.unshift({ id: current.id, name: current.name });
    if (items.length > 100) fail(409, 'A estrutura de pastas contém um ciclo.');
    current = current.parent_id ? (await db.query('SELECT id,name,parent_id FROM drive_folders WHERE id=$1', [current.parent_id])).rows[0] : null;
  }
  return items;
}

function download(res, filePath, name, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.download(filePath, name, error => { if (error && !res.headersSent) next(error); });
}

export function installDrivePublic(app, { uploadDir, publicLimit }) {
  app.get('/api/public/drive/:token', publicLimit, async (req, res, next) => {
    const value = z.string().regex(/^[A-Za-z0-9_-]{40,60}$/).parse(req.params.token);
    const file = (await pool.query(`SELECT f.filename,f.name FROM drive_shares s JOIN drive_files f ON f.id=s.file_id
      WHERE s.token_hash=$1 AND s.revoked_at IS NULL AND s.expires_at>now()`, [digest(value)])).rows[0];
    if (!file) fail(404, 'Este link não está mais disponível.');
    const filePath = resolve(uploadDir, file.filename);
    if (!filePath.startsWith(resolve(uploadDir) + sep)) fail(404, 'Arquivo não encontrado.');
    res.set('X-Robots-Tag', 'noindex, nofollow');
    download(res, filePath, safeName(file.name), next);
  });
}

export function installDrive(app, { uploadDir }) {
  const upload = multer({ storage: multer.diskStorage({ destination: uploadDir, filename: (_req, _file, done) => done(null, randomUUID()) }), limits: { fileSize: 20 * 1024 * 1024, files: 1 } });

  app.get('/api/drive/folders', async (req, res) => {
    requireDrive(req.user);
    const values = [];
    const scope = clientClause(req.user, values);
    const folders = (await pool.query(`SELECT id,name,parent_id AS "parentId",client_id AS "clientId",version,created_at AS "createdAt",updated_at AS "updatedAt"
      FROM drive_folders WHERE true${scope} ORDER BY name`, values)).rows;
    res.json(folders);
  });

  app.get('/api/drive', async (req, res) => {
    requireDrive(req.user);
    const query = z.object({ folderId: optionalUuid, q: z.string().max(200).optional() }).parse(req.query);
    const values = [];
    const scope = clientClause(req.user, values);
    let folder = null;
    if (query.folderId) folder = await getFolder(pool, req.user, query.folderId);
    const search = (query.q || '').trim();
    let folders;
    let files;
    if (search) {
      values.push(`%${search}%`);
      const pattern = `$${values.length}`;
      folders = (await pool.query(`SELECT id,name,parent_id AS "parentId",client_id AS "clientId",version,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM drive_folders WHERE name ILIKE ${pattern}${scope} ORDER BY updated_at DESC LIMIT 200`, values)).rows;
      files = (await pool.query(`SELECT id,name,folder_id AS "folderId",client_id AS "clientId",mime,size,version,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM drive_files WHERE name ILIKE ${pattern}${scope} ORDER BY updated_at DESC LIMIT 200`, values)).rows;
    } else {
      let parentClause = 'parent_id IS NULL';
      let fileParentClause = 'folder_id IS NULL';
      if (query.folderId) {
        values.push(query.folderId);
        parentClause = `parent_id=$${values.length}`;
        fileParentClause = `folder_id=$${values.length}`;
      }
      folders = (await pool.query(`SELECT id,name,parent_id AS "parentId",client_id AS "clientId",version,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM drive_folders WHERE ${parentClause}${scope} ORDER BY name`, values)).rows;
      files = (await pool.query(`SELECT id,name,folder_id AS "folderId",client_id AS "clientId",mime,size,version,created_at AS "createdAt",updated_at AS "updatedAt"
        FROM drive_files WHERE ${fileParentClause}${scope} ORDER BY name`, values)).rows;
    }
    res.json({ folders, files, folder: folder ? { id: folder.id, name: folder.name, clientId: folder.client_id } : null, breadcrumbs: folder ? await breadcrumbs(pool, folder) : [] });
  });

  app.post('/api/drive/folders', async (req, res) => {
    requireDrive(req.user, true);
    const data = z.object({ name: z.string().trim().min(1).max(180), parentId: optionalUuid, clientId: optionalUuid }).strict().parse(req.body);
    const id = randomUUID();
    const row = await transaction(async db => {
      let clientId = data.clientId || null;
      await assertClient(db, req.user, clientId);
      clientId = await ensureParentClient(db, req.user, data.parentId || null, clientId);
      const created = (await db.query(`INSERT INTO drive_folders(id,name,parent_id,client_id,created_by,updated_by)
        VALUES($1,$2,$3,$4,$5,$5) RETURNING id,name,parent_id AS "parentId",client_id AS "clientId",version,created_at AS "createdAt",updated_at AS "updatedAt"`,
      [id, data.name, data.parentId || null, clientId, req.user.id])).rows[0];
      await audit(db, req.user, 'created', 'drive_folders', id, { name: data.name });
      return created;
    });
    res.status(201).json(row);
  });

  app.patch('/api/drive/folders/:id', async (req, res) => {
    requireDrive(req.user, true);
    const data = z.object({ name: z.string().trim().min(1).max(180), parentId: optionalUuid, version: z.number().int().positive() }).strict().parse(req.body);
    const row = await transaction(async db => {
      const old = await getFolder(db, req.user, req.params.id, true);
      if (old.version !== data.version) fail(409, 'Esta pasta mudou. Atualize e tente novamente.');
      const parentId = data.parentId || null;
      if (parentId === old.id) fail(422, 'Uma pasta não pode ficar dentro dela mesma.');
      if (parentId) {
        const parent = await getFolder(db, req.user, parentId);
        if (parent.client_id && parent.client_id !== old.client_id) fail(422, 'A pasta de destino pertence a outro cliente.');
        const cycle = await db.query(`WITH RECURSIVE descendants(id) AS (
          SELECT id FROM drive_folders WHERE parent_id=$1
          UNION ALL SELECT child.id FROM drive_folders child JOIN descendants d ON child.parent_id=d.id
        ) SELECT 1 FROM descendants WHERE id=$2 LIMIT 1`, [old.id, parentId]);
        if (cycle.rowCount) fail(422, 'Não é possível mover uma pasta para dentro de uma subpasta dela.');
      }
      const updated = (await db.query(`UPDATE drive_folders SET name=$2,parent_id=$3,updated_by=$4,version=version+1,updated_at=now()
        WHERE id=$1 RETURNING id,name,parent_id AS "parentId",client_id AS "clientId",version,created_at AS "createdAt",updated_at AS "updatedAt"`,
      [old.id, data.name, parentId, req.user.id])).rows[0];
      await audit(db, req.user, 'updated', 'drive_folders', old.id, { name: data.name, parentId });
      return updated;
    });
    res.json(row);
  });

  app.delete('/api/drive/folders/:id', async (req, res) => {
    requireDrive(req.user, true);
    const { version } = z.object({ version: z.number().int().positive() }).strict().parse(req.body);
    await transaction(async db => {
      const folder = await getFolder(db, req.user, req.params.id, true);
      if (folder.version !== version) fail(409, 'Esta pasta mudou. Atualize e tente novamente.');
      const occupied = await db.query(`SELECT 1 FROM drive_folders WHERE parent_id=$1 UNION ALL SELECT 1 FROM drive_files WHERE folder_id=$1 LIMIT 1`, [folder.id]);
      if (occupied.rowCount) fail(409, 'Esvazie a pasta antes de excluí-la.');
      await db.query('DELETE FROM drive_folders WHERE id=$1', [folder.id]);
      await audit(db, req.user, 'deleted', 'drive_folders', folder.id, { name: folder.name });
    });
    res.json({ ok: true });
  });

  app.post('/api/drive/files', (req, _res, next) => { requireDrive(req.user, true); next(); }, upload.single('file'), async (req, res) => {
    if (!req.file) fail(422, 'Selecione um arquivo de até 20 MB.');
    try {
      const data = z.object({ folderId: optionalUuid, clientId: optionalUuid }).strict().parse(req.body);
      const id = randomUUID();
      const row = await transaction(async db => {
        let clientId = data.clientId || null;
        await assertClient(db, req.user, clientId);
        clientId = await ensureParentClient(db, req.user, data.folderId || null, clientId);
        const name = safeName(req.file.originalname);
        const file = (await db.query(`INSERT INTO drive_files(id,folder_id,client_id,name,filename,mime,size,created_by,updated_by)
          VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8) RETURNING id,name,folder_id AS "folderId",client_id AS "clientId",mime,size,version,created_at AS "createdAt",updated_at AS "updatedAt"`,
        [id, data.folderId || null, clientId, name, req.file.filename, req.file.mimetype || 'application/octet-stream', req.file.size, req.user.id])).rows[0];
        await audit(db, req.user, 'uploaded', 'drive_files', id, { name, size: req.file.size });
        return file;
      });
      res.status(201).json(row);
    } catch (error) {
      await unlink(req.file.path).catch(() => {});
      throw error;
    }
  });

  app.get('/api/drive/files/:id/download', async (req, res, next) => {
    requireDrive(req.user);
    const file = await getFile(pool, req.user, req.params.id);
    const filePath = resolve(uploadDir, file.filename);
    if (!filePath.startsWith(resolve(uploadDir) + sep)) fail(404, 'Arquivo não encontrado.');
    // Prévia de imagem e vídeo na própria tela (miniatura e ampliação); o resto só baixa.
    if (req.query.preview === '1') {
      if (!/^(image\/(png|jpeg|webp|gif)|video\/(mp4|webm))$/.test(file.mime)) fail(422, 'Este formato está disponível somente para download.');
      res.set('X-Content-Type-Options', 'nosniff');
      return res.type(file.mime).sendFile(filePath, error => { if (error && !res.headersSent) next(error); });
    }
    download(res, filePath, safeName(file.name), next);
  });

  app.patch('/api/drive/files/:id', async (req, res) => {
    requireDrive(req.user, true);
    const data = z.object({ name: z.string().trim().min(1).max(250), folderId: optionalUuid, version: z.number().int().positive() }).strict().parse(req.body);
    const row = await transaction(async db => {
      const old = await getFile(db, req.user, req.params.id, true);
      if (old.version !== data.version) fail(409, 'Este arquivo mudou. Atualize e tente novamente.');
      const folderId = data.folderId || null;
      const inheritedClientId = await ensureParentClient(db, req.user, folderId, old.client_id);
      if (inheritedClientId !== old.client_id) fail(422, 'Não é possível mover o arquivo para outro cliente.');
      const updated = (await db.query(`UPDATE drive_files SET name=$2,folder_id=$3,updated_by=$4,version=version+1,updated_at=now()
        WHERE id=$1 RETURNING id,name,folder_id AS "folderId",client_id AS "clientId",mime,size,version,created_at AS "createdAt",updated_at AS "updatedAt"`,
      [old.id, data.name, folderId, req.user.id])).rows[0];
      await audit(db, req.user, 'updated', 'drive_files', old.id, { name: data.name, folderId });
      return updated;
    });
    res.json(row);
  });

  app.delete('/api/drive/files/:id', async (req, res) => {
    requireDrive(req.user, true);
    const { version } = z.object({ version: z.number().int().positive() }).strict().parse(req.body);
    const file = await transaction(async db => {
      const old = await getFile(db, req.user, req.params.id, true);
      if (old.version !== version) fail(409, 'Este arquivo mudou. Atualize e tente novamente.');
      await db.query('DELETE FROM drive_files WHERE id=$1', [old.id]);
      await audit(db, req.user, 'deleted', 'drive_files', old.id, { name: old.name, size: old.size });
      return old;
    });
    await unlink(resolve(uploadDir, file.filename)).catch(() => {});
    res.json({ ok: true });
  });

  app.get('/api/drive/files/:id/shares', async (req, res) => {
    requireDrive(req.user);
    const file = await getFile(pool, req.user, req.params.id);
    const shares = (await pool.query(`SELECT id,expires_at AS "expiresAt",revoked_at AS "revokedAt",created_at AS "createdAt"
      FROM drive_shares WHERE file_id=$1 ORDER BY created_at DESC`, [file.id])).rows;
    res.json(shares);
  });

  app.post('/api/drive/files/:id/shares', async (req, res) => {
    requireDrive(req.user, true);
    const { expiresInDays = 7 } = z.object({ expiresInDays: z.number().int().min(1).max(365).optional() }).strict().parse(req.body);
    const value = token();
    const share = await transaction(async db => {
      const file = await getFile(db, req.user, req.params.id, true);
      const created = (await db.query(`INSERT INTO drive_shares(id,file_id,token_hash,expires_at,created_by)
        VALUES($1,$2,$3,now()+($4 * interval '1 day'),$5) RETURNING id,expires_at AS "expiresAt",created_at AS "createdAt"`,
      [randomUUID(), file.id, digest(value), expiresInDays, req.user.id])).rows[0];
      await audit(db, req.user, 'shared', 'drive_files', file.id, { expiresAt: created.expiresAt });
      return created;
    });
    res.status(201).json({ ...share, token: value });
  });

  app.delete('/api/drive/shares/:id', async (req, res) => {
    requireDrive(req.user, true);
    const id = uuid.parse(req.params.id);
    await transaction(async db => {
      const share = (await db.query('SELECT * FROM drive_shares WHERE id=$1 FOR UPDATE', [id])).rows[0];
      if (!share) fail(404, 'Link não encontrado.');
      const file = await getFile(db, req.user, share.file_id, true);
      if (!share.revoked_at) await db.query('UPDATE drive_shares SET revoked_at=now() WHERE id=$1', [id]);
      await audit(db, req.user, 'revoked_share', 'drive_files', file.id, { shareId: id });
    });
    res.json({ ok: true });
  });
}
