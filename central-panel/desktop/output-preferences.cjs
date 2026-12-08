'use strict';
const fs=require('node:fs/promises'),path=require('node:path');
const {app,shell}=require('electron');
let queue=Promise.resolve();
function file(){return path.join(app.getPath('userData'),'output-preferences.json')}
async function get(){try{return JSON.parse(await fs.readFile(file(),'utf8')).openAfterExport===true}catch{return false}}
function setting(value){if(value===undefined)return queue.then(get);if(typeof value!=='boolean')throw Error('Invalid setting');const p=queue.then(async()=>{const target=file(),tmp=target+'.tmp';await fs.mkdir(path.dirname(target),{recursive:true});await fs.writeFile(tmp,JSON.stringify({openAfterExport:value}),'utf8');await fs.rename(tmp,target);return value});queue=p.catch(()=>{});return p}
async function openProduced(filePath){if(typeof filePath!=='string'||!path.isAbsolute(filePath)||!['.xlsx','.xls','.csv','.pdf','.docx','.json'].includes(path.extname(filePath).toLowerCase()))return;try{if(await setting()&&(await fs.stat(filePath)).isFile()){const error=await shell.openPath(filePath);return error||undefined}}catch(e){return e.message}}
module.exports={setting,openProduced};
