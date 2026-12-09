'use strict';
const {ipcRenderer}=require('electron');
window.addEventListener('DOMContentLoaded',()=>{
 const save=document.getElementById('save'),back=document.getElementById('back'),open=document.getElementById('open');
 if(!save||!back||!open)return;
 save.addEventListener('click',()=>ipcRenderer.send('panel:pdf-preview-action',{action:'save'}));
 back.addEventListener('click',()=>ipcRenderer.send('panel:pdf-preview-action',{action:'back'}));
 document.body.addEventListener('dblclick',event=>{if(event.target===document.body&&!save.disabled)ipcRenderer.send('panel:pdf-preview-action',{action:'back'})});
 open.addEventListener('change',()=>ipcRenderer.send('panel:pdf-preview-action',{action:'open',value:open.checked}));
 ipcRenderer.on('panel:pdf-preview-state',(_e,busy)=>{save.disabled=busy===true});
});
