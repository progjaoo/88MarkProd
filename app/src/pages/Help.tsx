import {useState} from 'react';
import {Link} from 'react-router-dom';
import {PageHead} from './ModulePage';
const guides=[
 ['Primeiros passos','Configurações → Agência para preencher seus dados. Depois cadastre clientes, crie demandas e atribua responsáveis.','configuracoes'],
 ['Demandas e quadros','Crie quadros e defina as colunas. As demandas têm cliente, responsável, prioridade, prazos, descrição e legenda. Arraste os cartões ou use o seletor para movimentar.','demandas'],
 ['Solicitar e responder uma aprovação','Abra uma demanda salva e clique em Solicitar aprovação. Copie o link para o revisor. Cada rodada preserva a versão enviada e sua decisão. Alterações e reprovação exigem justificativa.','aprovacoes'],
 ['Propostas e contratos','Inclua serviços e quantidades na proposta. Depois de aceita e vinculada ao cliente, use Gerar contrato. O contrato começa como rascunho; o registro de assinatura exige documento já assinado externamente.','propostas'],
 ['Financeiro','Crie as contas e categorias. Registre receitas ou despesas com valor e vencimento. Para marcar como pago, informe a data do pagamento. Os totais usam os registros efetivos.','financeiro'],
 ['Cronômetro e timesheet','Inicie o cronômetro dentro da demanda e pause quando terminar. Uma pessoa tem um cronômetro por vez. A pausa grava o apontamento uma única vez.','timesheet'],
 ['Formulários públicos','Crie as perguntas, salve e gere um link. As respostas preservam a versão das perguntas. Inativar bloqueia novas respostas. Renovar ou revogar um link invalida o anterior.','formularios'],
 ['Notas e checklists pessoais','Escolha visibilidade Pessoal para limitar o registro ao autor e ao responsável. Conversas internas são acessíveis somente a seus participantes e criador.','notas'],
 ['Equipe e permissões','O administrador cria acessos, define perfis e pode desativar pessoas. Gestores acessam o financeiro; membros operam os demais módulos; leitura não altera dados.','configuracoes'],
 ['Integrações','O funcionamento interno não depende de provedores. Redes sociais, e-mail, Google Agenda, WhatsApp, assinatura eletrônica e IA estão aguardando configuração.','configuracoes'],
 ['Automações do CRM','O administrador cria regras por dias sem contato ou na etapa. Use Executar regras para aplicar ações elegíveis. Cada execução fica registrada e não se repete na mesma versão da oportunidade.','automacoes'],
 ['Backup e restauração','O banco e os anexos ficam em volumes Docker. Consulte README.md e os scripts de backup e restauração do projeto para preservar os dois conjuntos.','configuracoes']
];
export default function Help(){const [q,setQ]=useState('');return <><PageHead title="Central de ajuda" description="Guias para operar esta instalação do 88MarkPro."/><label>Buscar na ajuda<input value={q} onChange={e=>setQ(e.target.value)} placeholder="Como posso ajudar?"/></label><div className="help-grid">{guides.filter(x=>x.join(' ').toLowerCase().includes(q.toLowerCase())).map(([title,body,path])=><article className="card" key={title}><h2>{title}</h2><p className="muted">{body}</p><Link className="text-link" to={'/app/'+path}>Abrir área →</Link></article>)}</div></>;}
