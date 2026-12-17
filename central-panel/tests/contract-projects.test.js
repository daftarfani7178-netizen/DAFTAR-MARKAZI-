import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import model from '../shared/contract-projects.cjs';
const m=model.createProjectModel();
test('optional stable project references and typed hierarchy preserve archived identities',()=>{
 let c=m.validate(undefined);const p=randomUUID(),b=randomUUID(),f=randomUUID(),u=randomUUID(),other=randomUUID();
 for(const [id,kind,parent,name] of [[p,'project',null,'پروژه الف'],[b,'block',p,'۱'],[f,'floor',b,'۲'],[u,'unit',f,'۰۳'],[other,'project',null,'پروژه ب']])c=m.add(c,{id,kind,parent,name});
 assert.deepEqual(m.takeoffLocation(c,u),{project:'پروژه الف',block:'۱',floor:'۲',unit:'۰۳',dmProjectRef:{projectId:p,locationId:u}});
 assert.deepEqual(m.reference(c,p,u),{projectId:p,locationId:u,project:'پروژه الف',site:'بلوک ۱ / طبقه ۲ / واحد ۰۳'});
 assert.throws(()=>m.reference(c,other,u));assert.throws(()=>m.add(c,{id:randomUUID(),kind:'block',parent:p,name:'1'}));
 assert.throws(()=>m.add(c,{id:randomUUID(),kind:'unit',parent:p,name:'4'}));
 c=m.rename(c,u,'۰۴');assert.equal(m.chain(c,u).at(-1).id,u);
 c=m.archive(c,b,true);assert.deepEqual(m.children(c,p),[]);assert.throws(()=>m.reference(c,p,u));assert.equal(m.chain(c,u).length,4);
 c=m.archive(c,b,false);assert.equal(m.reference(c,p,u).site,'بلوک ۱ / طبقه ۲ / واحد ۰۴');
});

test('takeoff stores optional project identity without changing legacy fields',async()=>{
 const {cleanDraft,CATALOG}=await import('../src/modules/total-takeoff-model.js');
 const p=randomUUID(),u=randomUUID(),raw={item:CATALOG[0].id,project:'آزاد',block:'A',dmProjectRef:{projectId:p,locationId:u}};
 assert.deepEqual(cleanDraft(raw).dmProjectRef,raw.dmProjectRef);
 assert.equal(cleanDraft({item:raw.item,project:'آزاد'}).dmProjectRef,undefined);
 assert.equal(cleanDraft(raw).project,'آزاد');
});

test('precise takeoff workbook preserves optional catalog identity across validation',async()=>{
 const {createGrid}=await import('../shared/grid-core.cjs').then(x=>x.default);
 const {createTakeoffLibrary}=await import('../shared/takeoff-library.cjs').then(x=>x.default);
 const g=createGrid(),lib=createTakeoffLibrary(g),ref={projectId:randomUUID(),locationId:randomUUID()};
 const base={version:1,sheets:[g.sheet()],project:'آزاد',title:'متره',location:'بلوک A',dmProjectRef:ref};
 assert.deepEqual(lib.workbook(lib.workbook(base)).dmProjectRef,ref);
 assert.equal(lib.workbook({...base,dmProjectRef:undefined}).dmProjectRef,undefined);
 assert.throws(()=>lib.workbook({...base,dmProjectRef:{projectId:'invalid',locationId:ref.locationId}}));
});
