import {toneOf,variantOf,selectRows,nextTab,progressValue} from './model.js';
import {icon} from './icons.js';
let sequence=0;
const uid=prefix=>'dm-'+prefix+'-'+(++sequence);
export function element(tag,className='',text){
 const n=document.createElement(tag);if(className)n.className=className;if(text!==undefined&&text!==null)n.textContent=String(text);return n;
}
export function button(label,{variant='secondary',size='md',iconName,disabled=false,busy=false,onClick}={}){
 const b=element('button','dm-button');b.type='button';b.dataset.variant=variantOf(variant);b.dataset.size=['sm','md','lg'].includes(size)?size:'md';b.disabled=disabled||busy;
 if(busy){b.setAttribute('aria-busy','true');b.append(icon('loading'));b.classList.add('dm-busy')}
 else if(iconName)b.append(icon(iconName));
 b.append(element('span','',label));if(onClick)b.addEventListener('click',onClick);return b;
}
export function iconButton(label,iconName,onClick){const b=element('button','dm-icon-button');b.type='button';b.setAttribute('aria-label',label);b.title=label;b.append(icon(iconName));if(onClick)b.addEventListener('click',onClick);return b}
export function badge(text,tone='neutral'){const b=element('span','dm-badge',text);b.dataset.tone=toneOf(tone);return b}
export function panel(title,description){const s=element('section','dm-panel');const h=element('div','dm-panel-heading');h.append(element('h2','',title));if(description)h.append(element('p','dm-caption',description));s.append(h);return s}
export function field({label,help='',type='text',value='',options=[],required=false,disabled=false,placeholder='',ltr=false,invalidMessage='',rows=3}){
 const wrap=element('div','dm-field'),id=uid('field'),lab=element('label','dm-label',label);lab.htmlFor=id;
 if(required)lab.append(element('span','dm-required',' *'));
 let control;
 if(type==='select'){control=element('select','dm-input');for(const opt of options){const o=element('option','',opt.label);o.value=String(opt.value);o.disabled=!!opt.disabled;control.append(o)}}
 else if(type==='textarea'){control=element('textarea','dm-input');control.rows=rows}
 else{control=element('input','dm-input');control.type=type}
 control.id=id;control.required=required;control.disabled=disabled;control.value=String(value??'');if(placeholder)control.placeholder=placeholder;if(ltr)control.dir='ltr';
 const hint=element('span','dm-caption',help);hint.id=uid('help');hint.hidden=!help;
 const error=element('span','dm-field-error');error.id=uid('error');error.hidden=true;
 control.setAttribute('aria-describedby',hint.id+' '+error.id);
 function setError(message=''){error.textContent=message;error.hidden=!message;control.setAttribute('aria-invalid',String(!!message))}
 setError(invalidMessage);wrap.append(lab,control,hint,error);return {element:wrap,control,setError};
}
export function choice(label,{type='checkbox',checked=false,name,disabled=false,onChange}={}){
 const wrap=element('label','dm-choice');const input=element('input');input.type=type==='radio'?'radio':'checkbox';input.checked=checked;input.disabled=disabled;if(name)input.name=name;
 if(onChange)input.addEventListener('change',()=>onChange(input.checked));wrap.append(input,element('span','',label));return {element:wrap,control:input};
}
export function alertBox(title,message,tone='info'){
 const n=element('div','dm-alert');n.dataset.tone=toneOf(tone);n.setAttribute('role','status');
 const mark=icon(({success:'success',warning:'warning',danger:'error',info:'info'})[tone]||'info');const content=element('div','');content.append(element('strong','',title),element('p','',message));n.append(mark,content);return n;
}
export function progress(value,label='پیشرفت'){const v=progressValue(value),wrap=element('div','dm-progress'),head=element('div','dm-progress-head');head.append(element('span','',label),element('strong','',new Intl.NumberFormat('fa-IR').format(v)+'٪'));const meter=element('progress');meter.max=100;meter.value=v;meter.setAttribute('aria-label',label);wrap.append(head,meter);return wrap}
export function stateView(kind,{title,message,actionLabel,onAction}={}){
 const modes={empty:['folder','موردی برای نمایش نیست'],loading:['loading','در حال بارگذاری'],error:['error','بارگذاری انجام نشد']},mode=modes[kind]||modes.empty;
 const box=element('div','dm-state');box.dataset.state=kind;box.setAttribute('role','status');if(kind==='loading')box.setAttribute('aria-busy','true');box.append(icon(mode[0]),element('strong','',title||mode[1]));if(message)box.append(element('p','dm-caption',message));if(onAction&&actionLabel)box.append(button(actionLabel,{onClick:onAction,size:'sm'}));return box;
}
export function tabs(items,{initial=0,onChange}={}){
 if(!items.length)throw Error('At least one tab is required');
 const root=element('div','dm-tabs'),list=element('div','dm-tablist');list.setAttribute('role','tablist');const buttons=[],panes=[];let active=Math.max(0,Math.min(items.length-1,initial));
 const show=(index,focus=false)=>{active=index;buttons.forEach((b,i)=>{b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;panes[i].hidden=i!==index});if(focus)buttons[index].focus();onChange?.(index)};
 items.forEach((item,i)=>{const b=element('button','dm-tab',item.label),pane=element('section','dm-tabpanel');b.type='button';b.id=uid('tab');pane.id=uid('tabpanel');b.setAttribute('role','tab');b.setAttribute('aria-controls',pane.id);pane.setAttribute('role','tabpanel');pane.setAttribute('aria-labelledby',b.id);pane.tabIndex=0;
 pane.append(item.content);b.addEventListener('click',()=>show(i));b.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();show(nextTab(active,e.key,items.length,getComputedStyle(list).direction==='rtl'),true)}});buttons.push(b);panes.push(pane);list.append(b)});
 root.append(list,...panes);show(active);return root;
}
export function dataTable({caption,columns,rows,searchable=true,onRowAction}){
 const root=element('div','dm-table-box'),tools=element('div','dm-table-tools'),count=element('span','dm-caption'),scroll=element('div','dm-table-scroll'),table=element('table','dm-table'),cap=element('caption','dm-sr-only',caption),thead=element('thead'),tbody=element('tbody'),tr=element('tr');let query='',key='',direction='asc';const heads=[];
 if(searchable){const filter=field({label:'جستجو در جدول',type:'search',placeholder:'جستجوی ردیف‌ها'});filter.control.addEventListener('input',()=>{query=filter.control.value;render()});tools.append(filter.element)}
 tools.append(count);root.append(tools,scroll);scroll.append(table);table.append(cap,thead,tbody);thead.append(tr);
 for(const c of columns){const th=element('th');th.scope='col';if(c.sortable){const sort=button(c.label,{variant:'ghost',size:'sm',onClick:()=>{direction=key===c.key&&direction==='asc'?'desc':'asc';key=c.key;render()}});th.append(sort);heads.push([th,c]);}else th.textContent=c.label;tr.append(th)}
 if(onRowAction){const th=element('th','','عملیات');th.scope='col';tr.append(th)}
 function render(){const visible=selectRows(rows,columns,query,key,direction);count.textContent=new Intl.NumberFormat('fa-IR').format(visible.length)+' ردیف';heads.forEach(([th,c])=>th.setAttribute('aria-sort',c.key===key?(direction==='asc'?'ascending':'descending'):'none'));tbody.replaceChildren();
 if(!visible.length){const r=element('tr'),cell=element('td','','ردیفی یافت نشد.');cell.colSpan=columns.length+(onRowAction?1:0);r.append(cell);tbody.append(r);return}
 for(const row of visible){const r=element('tr');for(const col of columns){const cell=element('td');if(col.ltr)cell.dir='ltr';if(col.render){const content=col.render(row[col.key],row);if(content instanceof Node)cell.append(content);else cell.textContent=String(content??'')}else cell.textContent=String(row[col.key]??'');r.append(cell)}
 if(onRowAction){const cell=element('td');cell.append(button('مشاهده',{size:'sm',variant:'ghost',onClick:()=>onRowAction(row)}));r.append(cell)}tbody.append(r)}
 }
 render();return root;
}
export function overlay({title,body,drawer=false,confirmLabel='تأیید',cancelLabel='انصراف',onConfirm}){
 const opener=document.activeElement,dlg=element('dialog',drawer?'dm-overlay dm-drawer':'dm-overlay'),heading=element('h2','',title);heading.id=uid('dialog');dlg.setAttribute('aria-labelledby',heading.id);
 const top=element('div','dm-overlay-header');top.append(heading,iconButton('بستن','close',()=>dlg.close('cancel')));const content=element('div','dm-overlay-body');if(body instanceof Node)content.append(body);else content.textContent=String(body??'');
 const actions=element('div','dm-overlay-actions');actions.append(button(cancelLabel,{onClick:()=>dlg.close('cancel')}),button(confirmLabel,{variant:'primary',onClick:()=>dlg.close('confirm')}));dlg.append(top,content,actions);
 dlg.addEventListener('close',()=>{const result=dlg.returnValue;dlg.remove();if(opener?.isConnected)opener.focus();if(result==='confirm')onConfirm?.()},{once:true});document.body.append(dlg);try{dlg.showModal()}catch(error){dlg.remove();throw error}return dlg;
}
