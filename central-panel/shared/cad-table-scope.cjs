'use strict';
function tableScope(raw){
 if(!raw||typeof raw.documentId!=='string'||!/^[A-F0-9]{64}$/.test(raw.documentId)
    ||!Number.isInteger(raw.insunits)||raw.insunits<0||![null,0,1,2].includes(raw.secureLoad))return null;
 return {documentId:raw.documentId,insunits:raw.insunits,secureLoad:raw.secureLoad};
}
function verifyTableScope(raw,requestId,expected){
 const wanted=tableScope(expected),actual=tableScope(raw);
 const error=code=>({status:'error',code});
 if(!wanted)return error('INVALID_REQUEST');
 if(!actual||raw.version!==1||raw.requestId!==requestId||raw.mode!=='status'||raw.status!=='ready')return error('INVALID_RESPONSE');
 if(actual.documentId!==wanted.documentId||actual.insunits!==wanted.insunits||actual.secureLoad!==wanted.secureLoad)return error('DRAWING_CHANGED');
 return {status:'ready'};
}
module.exports={tableScope,verifyTableScope};
