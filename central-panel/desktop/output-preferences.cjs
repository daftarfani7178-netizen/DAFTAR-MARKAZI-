'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
function createOutputPreferences({app,shell,logger=console}){
 let queue=Promise.resolve();
 function file(){return path.join(app.getPath('userData'),'output-preferences.json')}
 async function get(){try{return JSON.parse(await fs.readFile(file(),'utf8')).openAfterExport===true}catch{return false}}
 function setting(value){if(value===undefined)return queue.then(get);if(typeof value!=='boolean')throw Error('Invalid setting');const p=queue.then(async()=>{const target=file(),tmp=target+'.tmp';await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(tmp,JSON.stringify({openAfterExport:value}),'utf8');await fs.rename(tmp,target);return value});queue=p.catch(()=>{});return p}
 function failed(code,message){try{logger.warn('[output-preferences] '+code)}catch{}return message}
 async function openProduced(filePath){
  if(typeof filePath!=='string'||!path.isAbsolute(filePath)||!['.xlsx','.xls','.csv','.pdf','.docx','.json'].includes(path.extname(filePath).toLowerCase()))return;
  try{
   if(!await setting())return;
   if(!(await fs.stat(filePath)).isFile())return failed('NOT_FILE','Output is not a file');
   const error=await shell.openPath(filePath);
   if(error)return failed('OPEN_FAILED',error);
  }catch(e){return failed('OPEN_FAILED',e instanceof Error?e.message:String(e))}
 }
 return {setting,openProduced};
}
let instance;
function preferences(){return instance??=createOutputPreferences(require('electron'))}
module.exports={createOutputPreferences,setting:(...args)=>preferences().setting(...args),openProduced:(...args)=>preferences().openProduced(...args)};
