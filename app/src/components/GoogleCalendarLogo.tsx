// Logotipo do Google Agenda para identificar a integração ("Conectar Google Agenda"), nas cores da marca.
export default function GoogleCalendarLogo({size=18}:{size?:number}){
 return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="google-calendar-logo">
  <path d="M17.5 3h-11A3.5 3.5 0 0 0 3 6.5v11A3.5 3.5 0 0 0 6.5 21h8.25L21 14.75V6.5A3.5 3.5 0 0 0 17.5 3Z" fill="#fff"/>
  <path d="M6.5 3A3.5 3.5 0 0 0 3 6.5V8h18V6.5A3.5 3.5 0 0 0 17.5 3Z" fill="#4285F4"/>
  <path d="M3 17.5A3.5 3.5 0 0 0 6.5 21H8V8H3Z" fill="#34A853"/>
  <path d="M16 8v6.75L21 14.75V8Z" fill="#FBBC04"/>
  <path d="M14.75 21 21 14.75h-4.5a1.75 1.75 0 0 0-1.75 1.75Z" fill="#EA4335"/>
  <path d="M17.5 3h-11A3.5 3.5 0 0 0 3 6.5v11A3.5 3.5 0 0 0 6.5 21h8.25L21 14.75V6.5A3.5 3.5 0 0 0 17.5 3Z" fill="none" stroke="#4285F4" strokeOpacity=".25"/>
  <text x="11.6" y="18.2" textAnchor="middle" fontSize="8.6" fontWeight="700" fontFamily="Arial, sans-serif" fill="#1a73e8">31</text>
 </svg>;
}
