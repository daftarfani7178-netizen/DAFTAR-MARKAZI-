import '@fontsource/vazirmatn/400.css';
import '@fontsource/vazirmatn/700.css';
import './styles/tokens.css';
import {login,teamPanel} from './modules/team.js';
async function start(){
 const root=document.getElementById('app');
 if(window.centralPanel?.team){
  const state=await window.centralPanel.team('status');
  if(!state.user||state.user.role!=='admin'){
   document.body.classList.add('tm-only');
   if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';
   if(!state.user)return login(root,start);
   root.replaceChildren();
   const h=document.createElement('h1');h.textContent='دفتر مرکزی · مدیریت پروژه';
   root.append(h,teamPanel(true));return;
  }
 }
 document.body.classList.remove('tm-only');
 await import('./main.js');
}
start().catch(()=>{document.getElementById('app').textContent='راه‌اندازی پنل انجام نشد. دسترسی به پرونده‌های محلی را بررسی کنید.'});
