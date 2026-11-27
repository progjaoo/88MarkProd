import {Link} from 'react-router-dom';
import {Layers,Link2,Send} from 'lucide-react';
import type {BatchResult} from '../lib/approvalBatch';
import {useData} from '../lib/data';

export default function DemandApprovalSelection({boardId,available,selected,queued,busy,results,onQueue,onSend,onClose}:{
 boardId:string;available:number;selected:number;queued:number;busy:boolean;results:BatchResult[];
 onQueue:()=>void;onSend:()=>void;onClose:()=>void;
}){
 const data=useData();
 const total=selected+queued;
 return <section className="demand-batch-panel" aria-label="Enviar posts em lote">
  <header><div>
   <h2><Layers size={17}/>Enviar posts em lote</h2>
   <p>{available?[
    `${selected} marcados no quadro`,`${queued} no lote`
   ].join(' · '):'Nenhum post disponível com estes filtros.'}</p>
  </div><div className="board-settings-links">
   <button type="button" className="btn" disabled={busy} onClick={onClose}>{results.length?'Fechar':'Cancelar'}</button>
   <button type="button" className="btn" disabled={busy||!selected||total>100} onClick={onQueue}>Colocar no lote</button>
   <button type="button" className="btn primary" disabled={busy||!total||total>100} onClick={onSend}><Send size={14}/>{busy?'Enviando…':'Enviar para aprovação'}</button>
  </div></header>
  {total>100&&<p className="error" role="alert">Selecione até 100 posts por lote.</p>}
  {results.length>0&&<>
   <ul className="demand-batch-results">{results.map(result=><li key={result.id}>
    <strong>{result.title}</strong>
    {result.error?<p className="error">{result.error}</p>:<><button type="button" className="btn" onClick={async()=>{
     try{await navigator.clipboard.writeText(result.url!);data.toast('Link de revisão copiado.');}
     catch{data.toast('Use Abrir revisão para acessar o link.');}
    }}><Link2 size={14}/>Copiar link</button><a href={result.url} className="btn" target="_blank" rel="noreferrer">Abrir revisão</a></>}
   </li>)}</ul>
   <Link className="btn" to={`/app/aprovacoes?quadro=${boardId}&historico=lotes`}>Ver lotes enviados</Link>
  </>}
 </section>;
}
