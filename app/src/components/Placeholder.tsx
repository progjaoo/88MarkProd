export default function Placeholder({label="imagem aqui", height=140}:{label?:string;height?:number}){
  return <div className="placeholder-img" style={{minHeight:height}} aria-label={label}>{label}</div>
}