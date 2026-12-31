import {createElement,LayoutDashboard,FileText,Package,PenTool,Ruler,Box,Link,ClipboardCheck,Mail,Star,Settings,PanelRight,Search,Moon,ArrowLeft,Palette,Plus,Download,Check,AlertTriangle,Info,X,LoaderCircle,ChevronDown,Filter,Calendar,Folder,Trash2,CheckCircle,AlertCircle,Calculator} from 'lucide';
import mapping from './icon-kit/mapping.json';
const kit=import.meta.glob('./icon-kit/svg/*.svg',{eager:true,query:'?raw',import:'default'});
const byId=new Map(mapping.map(({id,icon})=>[id,icon]));
const aliases={plus:'action-add',star:'action-favorite',moon:'action-theme',panel:'action-sidebar',download:'action-download',filter:'action-filter',tick:'action-check',trash:'action-delete',close:'action-close',warning:'action-warning',error:'action-error',file:'contracts',box:'warehouse',pen:'tools',ruler:'takeoff',dashboard:'dashboard',settings:'settings',mail:'correspondence',palette:'design-system'};
// The operations are keyed by their permanent catalogue IDs. Several supplied
// assets describe a neighbouring trade, so keep the corrections explicit.
for(const [id,name] of Object.entries({
 'item-2':'wall','item-6':'wall','item-23':'trowel','item-31':'window',
 'item-45':'bolt','item-49':'arrows-diagonal','item-33':'stairs','item-41':'tools','item-89':'door','item-97':'dm-tiles'
}))byId.set(id,name);
for(const category of ['saze','saft','nazok']){
 byId.set('takeoff-library-'+category,byId.get('takeoff-'+category));
}
byId.set('rebar-library',byId.get('rebar-exact'));
byId.set('checklists-asbuilt-shop',byId.get('shop'));
const cached=new Map();
function kitIcon(id){
 const name=byId.get(id),raw=name&&kit['./icon-kit/svg/'+name+'.svg'];
 if(!raw)return null;
 if(cached.has(name))return cached.get(name).cloneNode(true);
 const svg=new DOMParser().parseFromString(raw,'image/svg+xml').documentElement;
 if(svg.localName!=='svg'||svg.querySelector('parsererror,script,foreignObject'))return null;
 svg.setAttribute('data-icon-kit',name);
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
 const template=document.importNode(svg,true);
 cached.set(name,template);
 return template.cloneNode(true);
}
const catalog=Object.freeze({dashboard:LayoutDashboard,file:FileText,box:Package,pen:PenTool,ruler:Ruler,calculator:Calculator,cube:Box,link:Link,check:ClipboardCheck,mail:Mail,star:Star,settings:Settings,panel:PanelRight,search:Search,moon:Moon,arrow:ArrowLeft,palette:Palette,plus:Plus,download:Download,success:CheckCircle,warning:AlertTriangle,info:Info,close:X,loading:LoaderCircle,chevron:ChevronDown,filter:Filter,calendar:Calendar,folder:Folder,trash:Trash2,tick:Check,error:AlertCircle});
export const iconNames=Object.freeze(Object.keys(catalog));
export function icon(name){
 const svg=kitIcon(aliases[name]||name)||createElement(catalog[name]||FileText);
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('stroke-width','1.75');return svg;
}
export const iconMarkup=name=>icon(name).outerHTML;
export const sectionIconMarkup=(id,fallback)=>kitIcon(id)?.outerHTML||iconMarkup(fallback);
