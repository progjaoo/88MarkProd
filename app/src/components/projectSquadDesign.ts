import {Shield,Rocket,Star,Flag,Target,Zap,Crown,Trophy,Swords,Compass,Megaphone,Palette,Camera,ChartNoAxesCombined,Folder} from 'lucide-react';
import {LayoutPanelLeft,BriefcaseBusiness,Video,Image,PenTool,Lightbulb,Grid2X2,Smartphone,Globe,Mail,Newspaper,TrendingUp,CalendarDays,ShoppingBag,Package,Tag,Users,Heart,Music,Coffee,Utensils,GraduationCap,Stethoscope,Dumbbell,Building2,House,Leaf,Plane,Car,BookOpen} from 'lucide-react';
export const projectIcons={Escudo:Shield,Foguete:Rocket,Estrela:Star,Bandeira:Flag,Alvo:Target,Raio:Zap,Coroa:Crown,Troféu:Trophy,Espadas:Swords,Bússola:Compass,Quadro:LayoutPanelLeft,Pasta:Folder,Maleta:BriefcaseBusiness,Megafone:Megaphone,Câmera:Camera,Vídeo:Video,Imagem:Image,Caneta:PenTool,Paleta:Palette,Ideia:Lightbulb,Grade:Grid2X2,Celular:Smartphone,Site:Globe,'E-mail':Mail,Jornal:Newspaper,Gráfico:ChartNoAxesCombined,Crescimento:TrendingUp,Calendário:CalendarDays,Sacola:ShoppingBag,Caixa:Package,Etiqueta:Tag,Pessoas:Users,Coração:Heart,Música:Music,Café:Coffee,Restaurante:Utensils,Educação:GraduationCap,Saúde:Stethoscope,Academia:Dumbbell,Empresa:Building2,Casa:House,Folha:Leaf,Viagem:Plane,Carro:Car,Livro:BookOpen};
export const projectInk=(color:string)=>{const rgb=color.replace('#','').match(/../g)?.map(c=>{const n=parseInt(c,16)/255;return n<=.04045?n/12.92:Math.pow((n+.055)/1.055,2.4);})||[0,0,0];return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?'#111111':'#ffffff';};
export const projectGradients=[
 {key:'gradiente-1',from:'#a5b8ed',to:'#e1bedb'}, {key:'gradiente-2',from:'#edb6ad',to:'#e6b4d2'},
 {key:'gradiente-3',from:'#e8c981',to:'#efb29b'}, {key:'gradiente-4',from:'#b49dd9',to:'#d2b1d0'},
 {key:'gradiente-5',from:'#99c3cc',to:'#b6d4d0'}, {key:'gradiente-6',from:'#c1d68e',to:'#d0deaa'},
 {key:'gradiente-7',from:'#f0acb6',to:'#edcc93'}, {key:'gradiente-8',from:'#8cbfe1',to:'#b5b0e3'},
 {key:'gradiente-9',from:'#efa191',to:'#edcb8e'}, {key:'gradiente-10',from:'#8accc5',to:'#a7cddc'},
 {key:'gradiente-11',from:'#c598c7',to:'#e1b2ce'}, {key:'gradiente-12',from:'#98c5b2',to:'#b6d29c'},
 {key:'gradiente-13',from:'#d9a6d2',to:'#e5c2d5'}, {key:'gradiente-14',from:'#d9d28d',to:'#e0b997'},
];
export const gradientStyle=(key?:string)=>{const value=projectGradients.find(item=>item.key===key)||projectGradients[0];return `linear-gradient(135deg,${value.from},${value.to})`;};
export const squadIcons=projectIcons;
export const projectStatusLabel=(status:string)=>status==='Planejado'?'Planejamento':status;
