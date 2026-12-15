'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),{randomUUID}=require('node:crypto');
async function writeAtomic(file,bytes,io=fs){const temp=path.join(path.dirname(file),'.'+path.basename(file)+'.'+randomUUID()+'.tmp');let handle;try{handle=await io.open(temp,'wx');await handle.writeFile(bytes);await handle.sync();await handle.close();handle=null;await io.rename(temp,file)}finally{if(handle)await handle.close().catch(()=>{});await io.unlink(temp).catch(()=>{})}}
module.exports={writeAtomic};
