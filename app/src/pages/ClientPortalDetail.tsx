import {Link,useParams} from 'react-router-dom';
import {ArrowLeft} from 'lucide-react';
import {useData} from '../lib/data';
import PortalPanel from '../components/PortalPanel';
import '../production.css';
import '../components/ClientParity.css';
export default function ClientPortalDetail(){
 const {id}=useParams(),data=useData(),client=data.records.clients.find(c=>c.id===id);
 if(!data.canCapability('clientData')||!client)return <div className="empty"><h1>Painel indisponível</h1><Link to="/app/clientes/paineis" className="btn">Voltar para Painel do Cliente</Link></div>;
 return <section className="production-page client-portal-detail"><Link className="text-link" to="/app/clientes/paineis"><ArrowLeft size={12}/>Voltar para Painel do Cliente</Link><header><h1>{client.title}</h1><Link className="btn" to={'/app/clientes/'+client.id}>Abrir ficha do cliente</Link></header><PortalPanel key={client.id} client={client}/></section>;
}
