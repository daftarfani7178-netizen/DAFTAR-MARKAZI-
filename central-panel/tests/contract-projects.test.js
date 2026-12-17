import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import model from '../shared/contract-projects.cjs';
const m=model.createProjectModel();
test('optional stable project references and typed hierarchy preserve archived identities',()=>{
 let c=m.validate(undefined);const p=randomUUID(),b=randomUUID(),f=randomUUID(),u=randomUUID(),other=randomUUID();
 for(const [id,kind,parent,name] of [[p,'project',null,'پروژه الف'],[b,'block',p,'۱'],[f,'floor',b,'۲'],[u,'unit',f,'۰۳'],[other,'project',null,'پروژه ب']])c=m.add(c,{id,kind,parent,name});
 assert.deepEqual(m.reference(c,p,u),{projectId:p,locationId:u,project:'پروژه الف',site:'بلوک ۱ / طبقه ۲ / واحد ۰۳'});
 assert.throws(()=>m.reference(c,other,u));assert.throws(()=>m.add(c,{id:randomUUID(),kind:'block',parent:p,name:'1'}));
 assert.throws(()=>m.add(c,{id:randomUUID(),kind:'unit',parent:p,name:'4'}));
 c=m.rename(c,u,'۰۴');assert.equal(m.chain(c,u).at(-1).id,u);
 c=m.archive(c,b,true);assert.deepEqual(m.children(c,p),[]);assert.throws(()=>m.reference(c,p,u));assert.equal(m.chain(c,u).length,4);
 c=m.archive(c,b,false);assert.equal(m.reference(c,p,u).site,'بلوک ۱ / طبقه ۲ / واحد ۰۴');
});
