import {useEffect,useState} from 'react';
import {api} from '../lib/api';
import '../components/PublicExperience.css';

// Política de privacidade pública (/privacidade). A Meta exige a URL para o app de Social.
// Texto-base escrito para o 88MarkPro: a agência deve revisar com o jurídico antes de publicar o app.
export default function PrivacyPolicy(){
 const [agency,setAgency]=useState<{name:string;email:string}>({name:'88MarkPro',email:''});
 useEffect(()=>{let live=true;api<{name:string;email:string}>('/public/agency-privacy').then(v=>{if(live)setAgency(v);}).catch(()=>{});return()=>{live=false;};},[]);
 const who=agency.name&&agency.name!=='88MarkPro'?agency.name:'A agência';
 const contact=agency.email?<a href={'mailto:'+agency.email}>{agency.email}</a>:'o contato informado pela agência';
 return <main className="public-experience privacy-page"><article className="public-proposal-card" style={{maxWidth:760,margin:'0 auto',padding:'32px 28px',lineHeight:1.6}}>
  <h1 style={{fontSize:30,margin:'0 0 4px'}}>Política de privacidade</h1>
  <p className="muted" style={{marginTop:0}}>{who==='A agência'?'88MarkPro':who} · atualizada em 1º de dezembro de 2026</p>
  <h2>Quem somos</h2>
  <p>{who} usa o 88MarkPro para organizar demandas, aprovações e publicações de redes sociais dos seus clientes. Esta página explica quais dados o sistema trata e por quê.</p>
  <h2>Dados que tratamos</h2>
  <ul>
   <li><strong>Equipe e clientes:</strong> nome, e-mail, telefone e informações de trabalho cadastradas pela agência.</li>
   <li><strong>Conexão com Facebook e Instagram:</strong> quando alguém conecta uma conta, guardamos o identificador e o nome do usuário da Meta que autorizou, as Páginas e contas profissionais do Instagram escolhidas (identificador, nome, nome de usuário, foto e número de seguidores) e os tokens de acesso concedidos.</li>
   <li><strong>Conteúdo e resultados:</strong> textos, imagens e vídeos preparados para publicação, datas de agendamento, links das publicações e métricas de alcance e interação fornecidas pela Meta.</li>
  </ul>
  <h2>Para que usamos</h2>
  <p>Somente para publicar e agendar o conteúdo que a agência preparar, mostrar o desempenho das publicações e, quando habilitado, organizar comentários. Não vendemos dados e não usamos as informações da Meta para publicidade, criação de perfis ou qualquer finalidade fora do serviço prestado ao cliente.</p>
  <h2>Como protegemos</h2>
  <p>Os tokens de acesso ficam guardados no servidor, cifrados (AES-256-GCM), e nunca são exibidos na tela nem enviados ao navegador. O acesso ao sistema exige login, e cada pessoa vê apenas os clientes liberados para ela.</p>
  <h2>Compartilhamento</h2>
  <p>Os dados são enviados à Meta apenas pelas APIs oficiais e apenas quando a agência pede uma publicação, um agendamento ou a leitura de métricas. Usamos provedores de hospedagem e banco de dados para manter o sistema funcionando.</p>
  <h2>Por quanto tempo guardamos</h2>
  <p>Enquanto a conta estiver conectada. Ao desconectar a conta no 88MarkPro, os tokens e os dados de conexão são apagados. Publicações já feitas continuam na rede social, conforme as regras da Meta.</p>
  <h2>Como pedir a exclusão</h2>
  <ul>
   <li>No 88MarkPro: Social → Contas → Desconectar.</li>
   <li>No Facebook: Configurações → Integrações comerciais → remover o app. A Meta nos avisa e os dados de conexão são apagados automaticamente; você recebe um código para acompanhar o pedido.</li>
   <li>Por e-mail: {contact}.</li>
  </ul>
  <h2>Contato</h2>
  <p>Dúvidas sobre privacidade: {contact}.</p>
 </article></main>;
}
