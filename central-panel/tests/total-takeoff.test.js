
import test from 'node:test';
import assert from 'node:assert/strict';
import {CATALOG,calculate,empty,register,aggregate,load,persist,reportRows,cloneRecord,linkStatus,refreshLinks,applyCadSource,linkGeometry,typeDrafts,withTypeDrafts,registerTypeDrafts} from '../src/modules/total-takeoff-model.js';
import {TOP_LEVEL_MODULES,isTakeoff,ROUTES} from '../src/modules/registry.js';
const find=m=>CATALOG.find(x=>x.method===m).id;
test('total takeoff remains independent under the takeoff group with all four disciplines',()=>{assert.ok(ROUTES.includes('total-takeoff'));assert.equal(TOP_LEVEL_MODULES.some(x=>x.id==='total-takeoff'),false);assert.equal(isTakeoff('total-takeoff'),true);assert.equal(new Set(CATALOG.map(x=>x.group)).size,4)});
test('wall, room, duct and wire independently calculated',()=>{const wall=calculate(find('wall'),{length:10,height:3,thickness:.2,deduct:3.9,blockLength:.6,blockHeight:.25,waste:5});assert.ok(Math.abs(wall.rows.find(x=>x.unit==='m³').value-5.22)<1e-9);assert.equal(wall.rows.at(-1).value,183);const room=calculate(find('room'),{length:5,width:4,height:3,deduct:3.69,doorWidth:.9});assert.ok(Math.abs(room.rows.at(-1).value-17.1)<1e-9);const duct=calculate(find('duct'),{length:20,width:.6,height:.4,thickness:.0008,density:7850});assert.ok(Math.abs(duct.rows.at(-1).value-251.2)<1e-9);const wire=calculate(find('wire'),{length:10,vertical:2,conductors:3,extra:.5,waste:5});assert.equal(wire.rows.at(-1).value,39.375)});
test('reject impossible inputs and preserve precision',()=>{assert.throws(()=>calculate(find('area'),{area:2,deduct:3}));assert.throws(()=>calculate(find('count'),{count:1.5}));assert.throws(()=>calculate(find('line'),{length:'Infinity'}));assert.equal(calculate(find('line'),{length:'۲٫۵'}).rows[0].value,2.5)});
test('records persist, edit and clone independent; totals do not mix projects',()=>{let s=empty();const d={item:find('line'),inputs:{length:2},project:'A',floor:'1',specification:'تیپ آزمون'};s=register(s,d,'a','now');s=register(s,{...d,editId:'a',inputs:{length:3}},'unused','later');s=register(s,d,'b','now');s=register(s,{...d,project:'B'},'c','now');assert.equal(s.records[0].revision,2);assert.equal(aggregate(s.records).length,2);assert.equal(aggregate(s.records)[0].value,5);let raw;const storage={setItem:(_,v)=>raw=v,getItem:()=>raw};persist(storage,s);assert.deepEqual(load(storage),s);assert.equal(reportRows(s.records).length,4)});
test('every catalog method accepts a positive fixture',()=>{for(const item of CATALOG){const inputs=Object.fromEntries(item.fields.map(f=>[f.key,f.optional?0:2]));if(item.method==='slope')inputs.endThickness=.1;if(item.method==='roundElbow')inputs.radius=3;assert.ok(calculate(item.id,inputs).rows.length,item.label)}});

test('archive-inspired calculators use explicit parameters',()=>{const c=calculate(find('ceilingGrid'),{length:6,width:4,primarySpacing:1.2,secondarySpacing:.5,hangerSpacing:.65,primaryEdge:.2,secondaryEdge:.25,hangerEdge:.1,hangerLength:.4,pieceArea:3,waste:5});assert.equal(c.rows.find(x=>x.label==='تعداد آویز').value,40);const slope=calculate(find('slope'),{length:5,width:4,startThickness:.03,endThickness:.07});assert.ok(Math.abs(slope.rows.find(x=>x.unit==='m³').value-1)<1e-9);const j=calculate(find('masonryJoints'),{area:12,thickness:.2,blockLength:.59,blockHeight:.24,headJoint:.01,bedJoint:.01});assert.ok(j.rows.at(-1).value>0)});
test('retained history and independent copy; distinguish different pipe diameters',()=>{let s=empty();const item=find('pipe');for(const [i,diameter] of [.02,.03].entries())s=register(s,{item,project:'P',specification:'PPR',inputs:{length:2,diameter}},'p'+i,'t');assert.equal(aggregate(s.records).filter(x=>x.unit==='m').length,2);s=register(s,{item,project:'P',specification:'PPR',editId:'p0',inputs:{length:3,diameter:.02}},'unused','later');assert.equal(s.records[0].history[0].rows[0].value,2);s=cloneRecord(s,'p0','copy','new');assert.equal(s.records[2].revision,1);assert.deepEqual(s.records[2].rows,s.records[0].rows)});

test('geometry references remain snapshots and manual changes detach source',()=>{let s=empty();const item=find('area');s=register(s,{item,project:'P',inputs:{area:12,deduct:2}},'r','t');const draft=linkGeometry({item:find('material'),project:'P',inputs:{area:5,deduct:1,rate:2}},'area',s.records[0],2);assert.equal(draft.inputs.area,'10');assert.equal(draft.inputs.deduct,'0');s=register(s,{item,project:'P',editId:'r',inputs:{area:15,deduct:2}},'ignored','later');s=register(s,draft,'f','t');assert.equal(s.records[1].sources[0].revision,1);assert.equal(s.records[1].rows.find(q=>q.kind==='consumption').value,20);assert.throws(()=>linkGeometry({...draft,project:'Other'},'area',s.records[0],2));const cad=applyCadSource({item:find('line'),project:'P',inputs:{}},'length',{kind:'cad',mode:'length',documentId:'A'.repeat(64),drawing:'x.dwg',selection:'a'.repeat(64),handles:['A1'],unit:'m',value:12});assert.equal(cad.inputs.length,'12');assert.equal(cad.sources[0].drawing,'x.dwg');s=register(s,{...cad,inputs:{length:13}},'manual','t');assert.deepEqual(s.records.at(-1).sources,[])});

test('associated materials use documented basis and explicit measured components, retain location and repetition',async()=>{
 const {calculateDraft}=await import('../src/modules/total-takeoff-model.js');
 const d={item:find('wall'),project:'P',block:'A',floor:'2',unit:'203',code:'B1',identical:'2',coefficient:'1',inputs:{length:6,height:3,thickness:.2,blockLength:.6,blockHeight:.25,deduct:4,waste:0},components:[{label:'چسب نمونه',basis:'سطح خالص دیوار',unit:'kg',rate:'2',waste:'5',source:'نرخ آزمایشی'},{label:'بست نمونه',basis:'__direct__',unit:'عدد',rate:'7',waste:'0',source:'برداشت واقعی'}]};
 const r=calculateDraft(d);assert.equal(r.rows.find(x=>x.label==='سطح خالص دیوار').value,28);assert.equal(r.rows.find(x=>x.label==='چسب نمونه نظری').value,56);assert.ok(Math.abs(r.rows.find(x=>x.label==='سفارش چسب نمونه').value-58.8)<1e-9);assert.equal(r.rows.find(x=>x.label==='بست نمونه نظری').value,7);
 const saved=register(empty(),d,'x','now');assert.equal(saved.records[0].unit,'203');assert.equal(saved.records[0].components[0].source,'نرخ آزمایشی');assert.throws(()=>calculateDraft({...d,components:[{...d.components[0],source:''}]}));assert.throws(()=>calculateDraft({...d,components:[...d.components,d.components[0]]}));
});
test('contextual CAD maps only supported fields and refuses summed multi-entity dimensions',async()=>{
 const {cadFieldMode,itemOf}=await import('../src/modules/total-takeoff-model.js');
 const item=find('wall'),d={item,project:'P',inputs:{}},s={kind:'cad',mode:'length',documentId:'A'.repeat(64),drawing:'x.dwg',selection:'a'.repeat(64),handles:['A1'],parts:[{type:'LINE',handle:'A1'}],unit:'m',value:3};
 assert.equal(cadFieldMode(itemOf(item),'height'),'length');assert.equal(cadFieldMode(itemOf(item),'waste'),null);assert.equal(cadFieldMode(itemOf(item),'deduct'),'area');
 assert.equal(applyCadSource(d,'height',s).inputs.height,'3');assert.throws(()=>applyCadSource(d,'height',{...s,handles:['A1','A2']}));assert.throws(()=>applyCadSource(d,'waste',s));
});

test('CAD block counts are literal counts, and curved entities cannot populate width/height',async()=>{
 const {contextualCadSource,itemOf,cadFieldMode}=await import('../src/modules/total-takeoff-model.js');
 const item=find('count'),raw={kind:'cad-specialized',mode:'blocks',documentId:'A'.repeat(64),drawing:'count.dwg',selection:'a'.repeat(64),items:[{handle:'A1',name:'Socket'},{handle:'A2',name:'Socket'}]};
 assert.equal(cadFieldMode(itemOf(item),'count'),'blocks');const d=applyCadSource({item,project:'P',inputs:{}},'count',raw);assert.equal(d.inputs.count,'2');assert.equal(d.sources[0].value,2);assert.equal(d.sources[0].mode,'blocks');
 const line={kind:'cad',mode:'length',documentId:'A'.repeat(64),drawing:'x.dwg',selection:'a'.repeat(64),handles:['A1'],parts:[{type:'ARC',handle:'A1'}],unit:'m',value:3};assert.throws(()=>contextualCadSource(itemOf(find('wall')),'height',line),/LINE/);
});

test('scoped openings and transfer retain repetitions, location, materials and all four scopes',async()=>{
 const {calculateDraft}=await import('../src/modules/total-takeoff-model.js'),{wallDetailRow,wallDetailMaterials,measure}=await import('../src/modules/detail-model.js');
 const d={item:find('wall'),project:'P',block:'A',floor:'2',unit:'203',code:'W1',identical:'3',coefficient:'2',inputs:{length:6,height:3,thickness:.2,blockLength:.6,blockHeight:.25,deduct:0,waste:5},scopedCuts:['once','each','some','group'].map((scope,i)=>({id:String(i),desc:'بازشو '+i,area:'2',n:'1',factor:'1',scope,times:'2'})),components:[{label:'چسب',basis:'سطح خالص دیوار',unit:'kg',rate:'2',waste:'0',source:'دیتاشیت'}]};
 const r=calculateDraft(d);assert.equal(r.rows.find(q=>q.label==='سطح خالص دیوار').value,94);const row=wallDetailRow(d);assert.equal(row.block,'A');assert.equal(row.unit,'203');assert.equal(row.code,'W1');assert.equal(measure(row).net,94);assert.equal(row.cuts.length,4);assert.equal(wallDetailMaterials(row).rows.find(q=>q.label==='چسب نظری').value,188);assert.throws(()=>calculateDraft({...d,inputs:{...d.inputs,deduct:1}}));assert.throws(()=>calculateDraft({...d,scopedCuts:[{...d.scopedCuts[2],times:'4'}]}));const scalar={...d,scopedCuts:[],inputs:{...d.inputs,deduct:2}};assert.equal(measure(wallDetailRow(scalar)).net,96);assert.equal(calculateDraft(scalar).rows.find(q=>q.label==='سطح خالص دیوار').value,96);
});

test('report identifies wall thicknesses without overriding the explicit specification',()=>{let s=empty();for(const [i,thickness] of [.2,.3].entries())s=register(s,{item:find('wall'),project:'P',specification:'AAC',inputs:{length:5,height:3,thickness,blockLength:.6,blockHeight:.2}},'w'+i,'t');const rows=reportRows(s.records).slice(1);assert.ok(rows.some(r=>r[4].includes('AAC')&&r[4].includes('0.2 m')));assert.ok(rows.some(r=>r[4].includes('AAC')&&r[4].includes('0.3 m')));assert.equal(s.records[0].specification,'AAC')});

test('stacked type drafts persist independently and register atomically in original order',()=>{const item=find('wall'),a={item,project:'P',specification:'20',inputs:{length:5,height:3,thickness:.2,blockLength:.6,blockHeight:.2}},b={item,project:'P',specification:'30',inputs:{length:6,height:3,thickness:.3,blockLength:.6,blockHeight:.2}};let state=withTypeDrafts(empty(),[a,b],1),raw;const storage={setItem:(_,v)=>raw=v,getItem:()=>raw};persist(storage,state);state=load(storage);assert.deepEqual(typeDrafts(state).map(d=>d.inputs.thickness),['0.2','0.3']);assert.equal(state.typeIndex,1);assert.equal(state.records.length,0);state=withTypeDrafts(state,typeDrafts(state),0);assert.equal(state.draft.specification,'20');const invalid=withTypeDrafts(state,[a,{...b,inputs:{}}],1);assert.throws(()=>registerTypeDrafts(invalid,invalid.draft,['a','b'],'t'),/تیپ 2/);assert.equal(invalid.records.length,0);const saved=registerTypeDrafts(state,state.draft,['a','b'],'t');assert.deepEqual(saved.records.map(r=>r.specification),['20','30']);assert.equal(saved.draft,null);assert.equal(saved.typeDrafts,undefined);assert.equal(state.records.length,0);assert.throws(()=>withTypeDrafts(state,[a,{...b,item:find('pipe')}],0));});
test('a linked copy keeps project and frozen geometry across revisions and reload',()=>{
 const ref={projectId:'a'.repeat(36),locationId:'b'.repeat(36)};
 const base={project:'P',dmProjectRef:ref};
 let state=register(empty(),{...base,item:find('area'),inputs:{area:21,deduct:3}},'geometry','t1');
 const draft=linkGeometry({...base,item:find('material'),inputs:{rate:3}},'area',state.records[0],2);
 state=register(state,draft,'linked','t2');
 state=register(state,{...draft,editId:'linked',inputs:{...draft.inputs,rate:4}},'unused','t3');
 state=cloneRecord(state,'linked','frozen','t4');
 state=register(state,{...base,editId:'geometry',item:find('area'),inputs:{area:60,deduct:5}},'unused','t5');
 let data;
 const storage={getItem:()=>data,setItem:(key,value)=>{data=value}};
 persist(storage,state);
 const saved=load(storage);
 const [source,original,copy]=saved.records;
 assert.deepEqual(copy.dmProjectRef,ref);
 assert.deepEqual(copy.copiedFrom,{id:'linked',revision:2});
 assert.equal(copy.sources[0].kind,'snapshot');
 assert.equal(original.sources[0].kind,'record');
 assert.equal(original.history.length,1);
 assert.deepEqual(copy.history,[]);
 assert.equal(source.revision,2);
 assert.equal(refreshLinks(saved,original).inputs.area,'55');
 assert.equal(refreshLinks(saved,copy).inputs.area,'18');
 assert.equal(copy.rows.find(x=>x.kind==='consumption').value,72);
 assert.deepEqual(linkStatus(saved,copy),[]);
});
