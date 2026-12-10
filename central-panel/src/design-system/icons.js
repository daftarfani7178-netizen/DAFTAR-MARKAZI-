import {createElement,LayoutDashboard,FileText,Package,PenTool,Ruler,Box,Link,ClipboardCheck,Mail,Star,Settings,PanelRight,Search,Moon,ArrowLeft,Palette,Plus,Download,Check,AlertTriangle,Info,X,LoaderCircle,ChevronDown,Filter,Calendar,Folder,Trash2,CheckCircle,AlertCircle,Calculator} from 'lucide';
const catalog=Object.freeze({dashboard:LayoutDashboard,file:FileText,box:Package,pen:PenTool,ruler:Ruler,calculator:Calculator,cube:Box,link:Link,check:ClipboardCheck,mail:Mail,star:Star,settings:Settings,panel:PanelRight,search:Search,moon:Moon,arrow:ArrowLeft,palette:Palette,plus:Plus,download:Download,success:CheckCircle,warning:AlertTriangle,info:Info,close:X,loading:LoaderCircle,chevron:ChevronDown,filter:Filter,calendar:Calendar,folder:Folder,trash:Trash2,tick:Check,error:AlertCircle});
export const iconNames=Object.freeze(Object.keys(catalog));
export function icon(name){
 const svg=createElement(catalog[name]||FileText);
 svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');svg.setAttribute('stroke-width','1.75');return svg;
}
export const iconMarkup=name=>icon(name).outerHTML;
