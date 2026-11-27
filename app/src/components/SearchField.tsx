import {Search} from 'lucide-react';
import './SearchField.css';
export default function SearchField({label,value,onChange,placeholder=label,dark=false,className='',autoFocus=false}:{label:string;value:string;onChange:(value:string)=>void;placeholder?:string;dark?:boolean;className?:string;autoFocus?:boolean}){
 return <label className={'search-field '+(dark?'search-field-dark ':'')+className}><Search size={15} aria-hidden="true"/><input type="search" aria-label={label} value={value} onChange={e=>onChange(e.target.value)} placeholder={placeholder} autoFocus={autoFocus}/></label>;
}
