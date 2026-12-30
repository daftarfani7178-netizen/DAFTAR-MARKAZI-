import {createElement,LayoutDashboard,FileText,Package,PenTool,Ruler,Box,Link,ClipboardCheck,Mail,Star,Settings,PanelRight,Search,Moon,ArrowLeft,Palette,Plus,Download,Check,AlertTriangle,Info,X,LoaderCircle,ChevronDown,Filter,Calendar,Folder,Trash2,CheckCircle,AlertCircle,Calculator} from 'lucide';
import mapping from './icon-kit/mapping.json';
const kit=import.meta.glob('./icon-kit/svg/*.svg',{eager:true,query:'?raw',import:'default'});
const byId=new Map(mapping.map(({id,icon})=>[id,icon]));
const aliases={file:'contracts',box:'warehouse',pen:'tools',ruler:'takeoff',dashboard:'dashboard',settings:'settings',mail:'correspondence',palette:'design-system'};
function kitIcon(id){
 const name=byId.get(id),raw=name&&kit['./icon-kit/svg/'+name+'.svg'];
 if(!raw)return null;
 const svg=new DOMParser().parseFromString(raw,'image/svg+xml').documentElement;
 if(svg.localName!=='svg'||svg.querySelector('parsererror,script,foreignObject'))return null;
 svg.setAttribute('data-icon-kit',name);
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 return document.importNode(svg,true);
}
const catalog=Object.freeze({dashboard:LayoutDashboard,file:FileText,box:Package,pen:PenTool,ruler:Ruler,calculator:Calculator,cube:Box,link:Link,check:ClipboardCheck,mail:Mail,star:Star,settings:Settings,panel:PanelRight,search:Search,moon:Moon,arrow:ArrowLeft,palette:Palette,plus:Plus,download:Download,success:CheckCircle,warning:AlertTriangle,info:Info,close:X,loading:LoaderCircle,chevron:ChevronDown,filter:Filter,calendar:Calendar,folder:Folder,trash:Trash2,tick:Check,error:AlertCircle});
export const iconNames=Object.freeze(Object.keys(catalog));
export function icon(name){
 const svg=kitIcon(aliases[name]||name)||createElement(catalog[name]||FileText);
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('stroke-width','1.75');return svg;
}
export const iconMarkup=name=>icon(name).outerHTML;
export const sectionIconMarkup=(id,fallback)=>kitIcon(id)?.outerHTML||iconMarkup(fallback);
