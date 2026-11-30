import {useAuth} from '../lib/session';
import {useData} from '../lib/data';
import './Mentions.css';

// Lista de pessoas da agência que aparece ao digitar "@" (descrição e comentários da demanda).
export type MentionUser={id:string;name:string;email?:string};
export function useMentionPeople(){
 const data=useData(),{user}=useAuth();
 return (data.users||[]).filter((u:any)=>u.active&&u.id!==user?.id) as MentionUser[];
}
export const mentionQuery=(text:string)=>{const m=text.match(/(^|\s)@([\p{L}\p{N}._-]{0,30})$/u);return m?m[2]:null;};
export const filterPeople=(people:MentionUser[],q:string)=>people.filter(p=>!q||p.name.toLocaleLowerCase('pt-BR').includes(q.toLocaleLowerCase('pt-BR'))).slice(0,6);
export function MentionList({people,active,onPick}:{people:MentionUser[];active:number;onPick:(p:MentionUser)=>void}){
 if(!people.length)return <div className="mention-list" role="listbox" aria-label="Marcar pessoa"><p>Ninguém encontrado na equipe.</p></div>;
 return <div className="mention-list" role="listbox" aria-label="Marcar pessoa">{people.map((p,i)=><button type="button" role="option" aria-selected={i===active} key={p.id} onMouseDown={e=>{e.preventDefault();onPick(p);}}><span className="mention-avatar">{p.name.slice(0,2).toUpperCase()}</span><span><strong>{p.name}</strong>{p.email&&<small>{p.email}</small>}</span></button>)}</div>;
}
// IDs das pessoas marcadas num HTML da descrição.
export const mentionIdsFromHtml=(html:string)=>[...String(html||'').matchAll(/data-mention-id="([0-9a-f-]{36})"/g)].map(m=>m[1]);
