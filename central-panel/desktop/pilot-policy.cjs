'use strict';
const path=require('node:path');
const registry=require('../shared/pilot-registry.json');
const lookup=id=>typeof id==='string'?registry.find(m=>m.id===id):undefined;
function safeBounds(rect,content){
 if(!rect||typeof rect!=='object'||!['x','y','width','height'].every(k=>typeof rect[k]==='number'&&Number.isFinite(rect[k])))return null;
 const x=Math.max(0,Math.ceil(rect.x)),y=Math.max(0,Math.ceil(rect.y));
 const right=Math.min(content.width,Math.floor(rect.x+rect.width)),bottom=Math.min(content.height,Math.floor(rect.y+rect.height));
 if(right-x<1||bottom-y<1)return null;
 return {x,y,width:right-x,height:bottom-y};
}
function allowedDownload(module,name){
 if(!module||typeof name!=='string'||!name||name!==path.win32.basename(name)||name!==path.posix.basename(name)||/[\x00-\x1f<>:"|?*]/.test(name))return false;
 if(/^(?:con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³]) *(?:\.|$)/i.test(name))return false;
 return module.extensions.includes(path.extname(name).slice(1).toLowerCase());
}
function allowedRequest(url,entry,resources=[]){
 if(typeof url!=='string')return false;
 return url===entry||resources.includes(url)||url==='about:blank'||url==='about:srcdoc'||url.startsWith('data:')||url.startsWith('blob:');
}
module.exports={lookup,safeBounds,allowedDownload,allowedRequest};
