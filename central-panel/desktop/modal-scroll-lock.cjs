'use strict';
function installModalScrollLock(id){
 const root=document.documentElement;if(root.dataset.dmModalLock)return;root.dataset.dmModalLock='1';
 const selectors={rebar:'.overlay:not(.hidden)',concrete:'#overlay:not(.hidden)','checklists-permit':'.modal.on','checklists-asbuilt-shop':'#backdrop.on',correspondence:'.modal-backdrop:not([hidden])',shell:''};
 const selector=selectors[id]||'',active=[],nativeOrder=[],native=()=>[...document.querySelectorAll('dialog[open]')].filter(n=>n.matches(':modal'));
 const visible=n=>n.isConnected&&!n.hidden&&getComputedStyle(n).display!=='none'&&getComputedStyle(n).visibility!=='hidden';
 const top=()=>{const dialogs=native();if(dialogs.length){for(const n of nativeOrder.slice().reverse())if(dialogs.includes(n))return n;for(const n of active.slice().reverse())if(dialogs.includes(n))return n;return dialogs.at(-1)}const overlays=selector?[...document.querySelectorAll(selector)].filter(visible):[];for(const n of active.slice().reverse())if(overlays.includes(n))return n;return overlays.at(-1)};
 let locked=false,prior=null;
 function sync(){for(let i=nativeOrder.length-1;i>=0;i--)if(!nativeOrder[i].open||!nativeOrder[i].isConnected)nativeOrder.splice(i,1);const candidates=[...native(),...(selector?[...document.querySelectorAll(selector)].filter(visible):[])];for(let i=active.length-1;i>=0;i--)if(!candidates.includes(active[i]))active.splice(i,1);for(const n of candidates)if(!active.includes(n))active.push(n);
  const on=Boolean(top());if(on===locked)return;locked=on;
  if(on){prior=[root.style.overflow,document.body.style.overflow];root.style.overflow='hidden';document.body.style.overflow='hidden';root.classList.add('dm-modal-scroll-lock')}
  else{root.style.overflow=prior[0];document.body.style.overflow=prior[1];root.classList.remove('dm-modal-scroll-lock');prior=null}
 }
 const style=document.createElement('style');style.textContent='@media screen{html.dm-modal-scroll-lock,html.dm-modal-scroll-lock body{overscroll-behavior:none!important;overflow:hidden!important}dialog[open],.modal.on,.backdrop.on,.modal-backdrop:not([hidden]),#overlay:not(.hidden){overscroll-behavior:contain}dialog[open] *,.modal.on *,.backdrop.on *,.modal-backdrop:not([hidden]) *,#overlay:not(.hidden) *{overscroll-behavior:contain}.modal.on .modal-card,.backdrop.on .modal,.modal-backdrop:not([hidden]) .modal,#overlay:not(.hidden) .modal{max-height:calc(100vh - 32px);overflow-y:auto}}';document.head.append(style);
 if(typeof HTMLDialogElement!=='undefined'){const proto=HTMLDialogElement.prototype,original=proto.showModal;proto.showModal=function(...args){const wasOpen=this.open,result=original.apply(this,args);if(!wasOpen){const i=nativeOrder.indexOf(this);if(i>=0)nativeOrder.splice(i,1);nativeOrder.push(this);sync()}return result};const close=proto.close;proto.close=function(...args){const result=close.apply(this,args);sync();return result}}
 const candidate='dialog'+(selector?','+selector.replace(/:not\([^)]*\)/g,'').replace(/\.on\b/g,''):'');
 new MutationObserver(changes=>{if(changes.some(c=>c.type==='attributes'?c.target.matches(candidate):[...c.addedNodes,...c.removedNodes].some(n=>n.nodeType===1&&(n.matches(candidate)||n.querySelector(candidate)))))sync()}).observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:['open','hidden','class','style']});
 document.addEventListener('close',sync,true);document.addEventListener('cancel',()=>queueMicrotask(sync),true);
 function scrollable(target,modal,dx,dy){for(let n=target instanceof Element?target:null;n&&modal.contains(n);n=n.parentElement){const s=getComputedStyle(n);if(Math.abs(dy)>0&&/(auto|scroll)/.test(s.overflowY)&&n.scrollHeight>n.clientHeight+1&&(dy<0?n.scrollTop>0:n.scrollTop+n.clientHeight<n.scrollHeight-1))return true;if(Math.abs(dx)>0&&/(auto|scroll)/.test(s.overflowX)&&n.scrollWidth>n.clientWidth+1)return true;if(n===modal)break}return false}
 document.addEventListener('wheel',e=>{const m=top();if(!m)return;if(!m.contains(e.target)||(!e.ctrlKey&&!scrollable(e.target,m,e.deltaX,e.deltaY))){e.preventDefault();e.stopPropagation()}},{capture:true,passive:false});
 let lastTouch=null;document.addEventListener('touchstart',e=>{lastTouch=e.touches.length===1?[e.touches[0].clientX,e.touches[0].clientY]:null},{capture:true,passive:true});document.addEventListener('touchmove',e=>{const m=top();if(!m)return;const t=e.touches[0];if(!m.contains(e.target)){e.preventDefault();return}if(lastTouch&&e.touches.length===1){const dx=lastTouch[0]-t.clientX,dy=lastTouch[1]-t.clientY;lastTouch=[t.clientX,t.clientY];if(!scrollable(e.target,m,dx,dy))e.preventDefault()}},{capture:true,passive:false});
 document.addEventListener('keydown',e=>{const m=top();if(!m||!['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key))return;if(!m.contains(e.target)){e.preventDefault();e.stopPropagation()}},{capture:true});
 sync();
}
const modalLockScript=id=>'('+installModalScrollLock.toString()+')('+JSON.stringify(id)+');';
module.exports={modalLockScript,installModalScrollLock};
