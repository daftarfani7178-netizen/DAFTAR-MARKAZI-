'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {install}=require('../tools/install-local.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm8-'));
try{
 const a=install(root);
 if(!process.argv.includes('--launch-only')){
 const b=install(root);
 assert.notEqual(a,b);
 assert.equal(install(root,true),a);
 const launcher=()=>fs.readFileSync(path.join(root,'launch.cmd'),'utf8');
 const previous=launcher();
 assert(previous.includes(path.basename(a)+'\\central-panel'));
 fs.appendFileSync(path.join(b,'central-panel/package.json'),' ');
 assert.throws(()=>install(root,true),/Copy mismatch/);
 assert.equal(launcher(),previous);
 }
 const cwd=path.join(a,'central-panel');
 const test=path.join(cwd,'smoke.cjs');
 fs.writeFileSync(test,`const {app,BrowserWindow}=require('electron');
 app.setPath('userData',__dirname);
 try{require('./desktop/main.cjs')}catch(e){console.error(e);app.exit(1)}
 setTimeout(()=>app.exit(2),15000);
 app.on('browser-window-created',(_,win)=>win.webContents.on('did-finish-load',async()=>{
 await new Promise(r=>setTimeout(r,1200));
 try{const ok=await win.webContents.executeJavaScript("(async()=>document.body.innerText.length>20 && (await window.centralPanel.centralStatus(false)).sources===10)()");
 app.exit(ok?0:3)}catch(e){console.error(win.webContents.getURL(),e);app.exit(4)}
 }));`);
 require('node:child_process').execFileSync(path.join(cwd,'node_modules/electron/dist/electron.exe'),[test],{cwd,timeout:22000});
 console.log('Installed launch OK');
}finally{fs.rmSync(root,{recursive:true,force:true,maxRetries:4})}
