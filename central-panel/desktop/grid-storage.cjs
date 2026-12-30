'use strict';
// Dedicated, bounded, atomic local data files. Never accept a renderer path.
const fs=require('node:fs'),path=require('node:path'),{randomUUID}=require('node:crypto');
const defaultLimits=new Map([['dm-grid-rebar-v1',128],['dm-takeoff-library-rebar-v1',256],['dm-grid-rebar-v1:before-restore',384],['dm-bend-shapes-v1',16],['dm-concrete-transfer-v1',16],['dm-total-takeoff-v1',64],['dm-detail-v1',192]]);
function createGridStorage(root,limits=defaultLimits){
 function file(key){if(!limits.has(key))throw Error('Unknown grid storage key');return path.join(root,key.replace(':','-')+'.json')}
 function get(key){const name=file(key);try{const st=fs.statSync(name);if(!st.isFile()||st.size>limits.get(key)*1024*1024*3)throw Error('Grid storage invalid');return fs.readFileSync(name,'utf8')}catch(e){if(e.code==='ENOENT')return null;throw e}}
 function set(key,value){const name=file(key);if(typeof value!=='string'||value.length>limits.get(key)*1024*1024)throw Error('Grid storage limit');JSON.parse(value);fs.mkdirSync(root,{recursive:true});const temp=name+'.'+randomUUID()+'.tmp';let fd;
  try{fd=fs.openSync(temp,'wx');fs.writeFileSync(fd,value,'utf8');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temp,name)}finally{if(fd!==undefined)fs.closeSync(fd);try{fs.unlinkSync(temp)}catch{}}
 }
 function remove(key){try{fs.unlinkSync(file(key))}catch(e){if(e.code!=='ENOENT')throw e}}
 function handle(p){if(!p||!limits.has(p.key))throw Error('Unknown grid storage key');if(p.op==='get')return get(p.key);if(p.op==='set'){set(p.key,p.value);return true}if(p.op==='remove'){remove(p.key);return true}throw Error('Unknown grid storage operation')}
 return {handle,sourceStat:key=>fs.lstatSync(file(key),{bigint:true})};
}
module.exports={createGridStorage};
