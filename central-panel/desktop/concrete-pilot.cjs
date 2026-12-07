'use strict';
const fs=require('node:fs/promises');
const path=require('node:path');
const LIMIT=32*1024*1024;
function validName(name,ext){return typeof name==='string'&&name.length<=240&&name===path.win32.basename(name)&&name===path.posix.basename(name)&&!/[\x00-\x1f<>:"|?*]/.test(name)&&path.extname(name).toLowerCase()==='.'+ext}
function concreteHandlers(win,root){
 const {app,dialog}=require('electron');
 async function save(name,ext,bytes,title,label){
  if(!validName(name,ext)||!Buffer.isBuffer(bytes)||bytes.length>LIMIT)throw Error('نام یا اندازه فایل نامعتبر است.');
  const result=await dialog.showSaveDialog(win,{title,defaultPath:path.join(app.getPath('documents'),name),filters:[{name:label,extensions:[ext]}]});
  if(result.canceled||!result.filePath)return null;
  await fs.writeFile(result.filePath,bytes);return result.filePath;
 }
 return new Map([
 ['save-binary',async ({name,b64}={})=>{if(typeof b64!=='string'||b64.length>LIMIT*1.4||!/^[A-Za-z0-9+/]*={0,2}$/.test(b64))throw Error('داده فایل نامعتبر است.');return save(name,'xlsx',Buffer.from(b64,'base64'),'ذخیره فایل اکسل','Excel Workbook')}],
 ['save-text',async ({name,text}={})=>{if(typeof text!=='string'||text.length>LIMIT)throw Error('داده پروژه نامعتبر است.');return save(name,'json',Buffer.from('\ufeff'+text,'utf8'),'ذخیره پروژه','Project JSON')}],
 ['open-text',async()=>{const r=await dialog.showOpenDialog(win,{title:'بازکردن پروژه',properties:['openFile'],filters:[{name:'Project JSON',extensions:['json']}]});if(r.canceled||!r.filePaths.length)return null;const p=r.filePaths[0],stat=await fs.stat(p);if(!stat.isFile()||stat.size>LIMIT||path.extname(p).toLowerCase()!=='.json')throw Error('فایل پروژه نامعتبر است.');return {path:p,data:(await fs.readFile(p,'utf8')).replace(/^\ufeff/,'')}}],
 ['save-plugin',async()=>save('MetreCAD.lsp','lsp',await fs.readFile(path.join(root,'cad','MetreCAD.lsp')),'ذخیره پلاگین اتوکد','AutoLISP')],
 ['cad-connect',async()=>({ok:false,code:'PILOT_DISABLED',detail:'اتصال اتوکد در پایلوت هنوز تأیید نشده است.'})],
 ['cad-test',async()=>({ok:false,out:'',err:'اتصال اتوکد در پایلوت هنوز تأیید نشده است.'})],
 ['cad-status',async()=>null],['read-cad',async()=>null]
 ]);
}
function limitConcreteCounts(renderer, parseCount) {
  for (const name of ['calcFw', 'calcSf', 'calcVol', 'calcPost']) {
    const calculate = renderer[name];
    renderer[name] = (item, parameters) => calculate(
      parseCount(item.count) < 0 ? { ...item, count: 0 } : item,
      parameters,
    );
  }
}

function concreteRendererScript() {
  return `(${limitConcreteCounts})(window, num); renderAll();`;
}

module.exports={concreteHandlers,validName,limitConcreteCounts,concreteRendererScript};
