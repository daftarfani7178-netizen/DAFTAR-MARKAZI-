'use strict';
// Embedded views only. Do not persist the old app's independent theme preference.
function applyCentralTheme(id,mode){
 const root=document.documentElement;
 root.dataset.theme=mode;
 root.dataset.dmCentralTheme=mode;
 if(id==='checklists-asbuilt-shop'){
  const button=document.getElementById('btnTheme');
  if(button)button.remove();
 }
 if(id==='concrete'&&!root.dataset.dmThemeInstalled){
  root.dataset.dmThemeInstalled='1';
  const original=window.openSettings;
  window.openSettings=function(...args){
   original(...args);
   const section=document.querySelector('[data-theme-btn]')?.closest('.settings-sec');
   if(section){const title=document.createElement('h4'),note=document.createElement('p');title.textContent='تم برنامه';note.textContent='تم از تنظیمات پنل مرکزی کنترل می‌شود.';section.replaceChildren(title,note)}
  };
  const settings=document.getElementById('btnSettings');
  if(settings){settings.removeEventListener('click',original);settings.addEventListener('click',window.openSettings)}
 }
 if(!root.dataset.dmThemeGuard){
  root.dataset.dmThemeGuard='1';
  new MutationObserver(()=>{
   const desired=root.dataset.dmCentralTheme;
   if(root.dataset.theme!==desired)root.dataset.theme=desired;
  }).observe(root,{attributes:true,attributeFilter:['data-theme']});
 }
}
function centralThemeScript(id,mode){
 if(!['rebar','concrete','checklists-permit','checklists-asbuilt-shop','correspondence'].includes(id))throw Error('Unknown pilot');
 if(!['light','dark'].includes(mode))throw Error('Unknown mode');
 return '('+applyCentralTheme.toString()+')('+JSON.stringify(id)+','+JSON.stringify(mode)+');';
}
module.exports={applyCentralTheme,centralThemeScript};
