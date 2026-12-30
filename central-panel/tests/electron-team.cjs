'use strict';
const {app,BrowserWindow}=require('electron');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {randomUUID}=require('node:crypto');
const profile=fs.mkdtempSync(path.join(os.tmpdir(),'office-team-'));
app.setPath('userData',profile);
const restricted=process.argv.includes('--restricted'),queryOnly=process.argv.includes('--search');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(check){
 for(let i=0;i<100;i++){const r=await check();if(r)return r;await sleep(100)}
 throw Error('Missing UI: '+check);
}
async function test(){
 const exportMode=process.argv.includes('--export');
 const nodes=['بلوک نمونه','پروژه دوم'].map(name=>({name,id:randomUUID(),kind:'project',parent:null,archived:false}));
 const db={dmProjects:{version:1,nodes},contracts:[],statements:[],contractors:[],settings:{},inquiries:[]};
 const ledger=require('../desktop/contract-ledger.cjs').createContractLedger(path.join(profile,'pilot-data','contracts','ledger'));
 ledger.handle({op:'save',expected:0,data:JSON.stringify(db)});
 const dir=path.join(profile,'pilot-data','correspondence');fs.mkdirSync(dir,{recursive:true});
 fs.writeFileSync(path.join(dir,'archive.json'),JSON.stringify([{title:'گزارش بازدید',number:'۰۰۷',path:'private.docx'}]));
 if(restricted||exportMode){
  const t=require('../desktop/team.cjs').createTeam({home:profile,root:profile,catalog:()=>db.dmProjects});
  await t.handle('setup',{name:'مدیر',password:'admin-test-password'});
  if(exportMode){
   await t.handle('user',{name:'مجری',password:'member-test-password',role:'member',active:true,projects:[nodes[0].id]});
   const assignee=t.handle('list').users.find(u=>u.role==='member').id;
   for(let i=0;i<103;i++)t.handle('task',{title:'فعالیت '+i,due:'2027-02-15',project:nodes[0].id,status:'open',remind:3,priority:'normal',assignee});
   const member=require('../desktop/team.cjs').createTeam({home:profile,root:profile,catalog:()=>db.dmProjects});
   await member.handle('login',{name:'مجری',password:'member-test-password'});
   const list=member.handle('list');assert.equal(list.users.length,1);
   member.handle('task',{...list.tasks[0],status:'done'});
   require('electron').dialog.showSaveDialog=async()=>({filePath:path.join(profile,'team.xlsx')});
  }else await t.handle('user',{name:'بازرس',password:'viewer-test-password',role:'viewer',active:true,projects:[nodes[0].id]});
 }
 require('../desktop/main.cjs');
 await app.whenReady();
 const w=await wait(()=>BrowserWindow.getAllWindows().find(w=>w.webContents.getURL().endsWith('/dist/index.html')&&!w.webContents.isLoading()));
 const run=js=>w.webContents.executeJavaScript(js);
 const find=selector=>wait(()=>run('!!document.querySelector('+JSON.stringify(selector)+')'));
 const click=async selector=>{await find(selector);await run('document.querySelector('+JSON.stringify(selector)+').click()')};
 async function shot(name){
  if(!process.env.DM_TEAM_DIR)return;
  await sleep(230);
  const r=await run("(()=>{const b=document.querySelector('.tm').getBoundingClientRect();return {x:Math.ceil(b.x),y:Math.max(0,Math.ceil(b.y)),width:Math.floor(b.width),height:Math.ceil(b.height)}})()");
  fs.writeFileSync(path.join(process.env.DM_TEAM_DIR,name+'.png'),(await w.webContents.capturePage(r)).toPNG());
 }
 if(exportMode){
  await find('.tm-login');
  await run("document.querySelector('.tm-login input').value='مدیر';document.querySelector('[type=password]').value='admin-test-password';document.querySelector('.tm-login').requestSubmit()");
  await click('[data-team=alerts]');
  await find('.tm-list article');
  assert.match(await run("document.querySelector('.tm-list').innerText"),/تکمیل وظیفه/);
  await click('[data-team=reports]');
  await find('.tm-table tbody tr');
  await run("const typeTeam=document.querySelectorAll('.tm-bar select')[1];typeTeam.value='وظیفه';typeTeam.dispatchEvent(new Event('change'))");
  await wait(()=>run("document.querySelector('.tm-bar:last-child span')?.textContent.includes('۱۰۳')"));
  await click('.tm .tm-bar:last-child button:last-child');
  await wait(()=>run("document.querySelectorAll('.tm-table tbody tr').length===3"));
  await click('.tm>div:last-child>.tm-bar:first-child button:last-child:not(:disabled)');
  await wait(()=>fs.existsSync(path.join(profile,'team.xlsx')));
  console.log('ADMIN_EXPORT '+path.join(profile,'team.xlsx'));return;
 }
 if(restricted){
  await find('.tm-login');
  assert.equal(await run("window.centralPanel.team('list').then(()=>false,()=>true)"),true);
  await run("document.querySelector('.tm-login input').value='بازرس';document.querySelector('[type=password]').value='viewer-test-password';document.querySelector('.tm-login').requestSubmit()");
  await click('[data-team=reports]');await find('.tm-table tbody tr');
  assert.equal(await run("document.querySelectorAll('.tm-table tbody tr').length"),1);
  assert(!await run("!!document.querySelector('#nav,[data-team=users]')"));
  assert.equal(await run("window.centralPanel.projectProgress().then(()=>false,()=>true)"),true);
  console.log('Restricted login, project/archives isolation and main IPC rejection OK');return;
 }
 await find('[data-team=tasks]');
 if(!queryOnly){
  await click('[data-team=tasks]');await click('.tm .tm-bar:nth-child(1) + p + div .tm-bar button');
  await run("document.querySelector('.tm-form input[type=text]').value='بازدید کارگاه ۱۴۰۵';document.querySelector('.tm-form').requestSubmit()");
  await find('.tm-list article');await shot('tasks');
  await click('#team-alerts');await find('.tm-list article');
  await click('.tm-list article button');
  await wait(()=>run("document.querySelector('#team-alerts').textContent.includes('۰')"));
  console.log('Task form and reminder acknowledgement OK');
 }
 await run("let qTeam=document.querySelector('#query');qTeam.value='007';qTeam.dispatchEvent(new Event('input'));document.querySelector('#results button').click()");
 await find('.tm-table tbody tr');
 const text=await run("document.querySelector('.tm-table').innerText");
 assert(text.includes('بازدید')&&!text.includes('private.docx'));
 await run("const searchTeam=document.querySelector('.tm input[type=search]');searchTeam.value='';searchTeam.dispatchEvent(new Event('input'))");
 await wait(()=>run("document.querySelectorAll('.tm-table tbody tr').length>=3"));
 await shot('reports');
 console.log('Global search, archive metadata and combined report OK');
 if(!queryOnly){
  await click('[data-team=users]');await click('.tm>div:last-child>button');
  await run("document.querySelector('.tm-form input[type=text]').value='مدیر';document.querySelectorAll('.tm-form input[type=password]').forEach(f=>f.value='admin-test-password');document.querySelector('.tm-form').requestSubmit()");
  await find('.tm article');assert(await run("window.centralPanel.team('status').then(r=>r.enabled)"));
  console.log('First admin setup via UI OK');
 }
}
setTimeout(()=>app.exit(2),30000);
test().then(()=>app.exit(0)).catch(e=>{console.error(e);app.exit(1)});
