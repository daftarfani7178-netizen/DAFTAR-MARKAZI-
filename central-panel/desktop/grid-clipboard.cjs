'use strict';
const {execFile}=require('node:child_process');
const {promisify}=require('node:util');
const path=require('node:path');

const limit=2*1024*1024;
const run=promisify(execFile);

async function gridClipboard(request,clipboard){
 if(request?.formats===true){
  if(process.platform==='win32'){
   try{
    const {stdout}=await run(path.join(__dirname,'.exact-cad-bin','excel-clipboard-reader.exe'),[],
     {windowsHide:true,timeout:2500,maxBuffer:limit*12});
    if(stdout.trim())return JSON.parse(stdout);
   }catch{
    // An unavailable native reader or busy clipboard still permits ordinary text paste.
   }
  }
  const item=(await clipboard.read())[0];
  async function read(type){
   if(!item?.types.includes(type))return '';
   const payload=await item.getType(type);
   return payload.size<=limit?payload.text():'';
  }
  const [text,html]=await Promise.all([read('text/plain'),read('text/html')]);
  return {text,html,xml:''};
 }
 if(request?.read===true)return (await clipboard.readText()).slice(0,limit+1);
 if(typeof request?.write==='string'&&request.write.length<=limit){
  await clipboard.writeText(request.write);
  return true;
 }
 throw Error('Clipboard limit');
}

module.exports={gridClipboard};
