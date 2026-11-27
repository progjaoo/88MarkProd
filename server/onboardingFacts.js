export async function clientOnboardingFacts(db,clientId){
 if(!clientId)return {};
 const row=(await db.query(`SELECT
 EXISTS(SELECT 1 FROM m_contracts WHERE client_id=$1 AND status='Assinado externamente') AS contract,
 EXISTS(SELECT 1 FROM m_contracts WHERE client_id=$1 AND nullif(data->>'serviceId','') IS NOT NULL) AS services,
 EXISTS(SELECT 1 FROM m_boards WHERE client_id=$1) AS board,
 EXISTS(SELECT 1 FROM client_vault_entries WHERE client_id=$1) AS vault,
 EXISTS(SELECT 1 FROM portal_accounts WHERE client_id=$1 AND is_primary AND enabled) AS portal,
 EXISTS(SELECT 1 FROM portal_accounts WHERE client_id=$1 AND last_access_at IS NOT NULL) AS "portalAccess",
 EXISTS(SELECT 1 FROM m_transactions WHERE client_id=$1 AND data->>'type'='Receita') AS invoice,
 EXISTS(SELECT 1 FROM m_forms WHERE client_id=$1) AS form,
 EXISTS(SELECT 1 FROM form_responses r JOIN m_forms f ON f.id=r.form_id WHERE f.client_id=$1) AS "formResponse",
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'persona',''))>0) AS persona,
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'xray',''))>0) AS diagnosis,
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'competitors',''))>0) AS competitors,
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'positioning',''))>0) AS positioning,
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'visualIdentity',''))>0) AS "visualIdentity",
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'moodboard',''))>0) AS moodboard,
 EXISTS(SELECT 1 FROM m_strategies WHERE client_id=$1 AND length(coalesce(data->>'editorialLine',''))>0) AS "editorialLine",
 EXISTS(SELECT 1 FROM approvals a JOIN m_tasks t ON t.id=a.task_id WHERE t.client_id=$1 AND t.data->>'kind'='Post' AND a.status='Aprovado') AS "postApproval"`,[clientId])).rows[0];return row;
}
