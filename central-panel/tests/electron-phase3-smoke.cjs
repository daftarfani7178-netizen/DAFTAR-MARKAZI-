const {app,BrowserWindow}=require('electron');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const os=require('node:os');
const path=require('node:path');
const {gridRendererScript}=require('../desktop/rebar-grid.cjs');
const {readExcelFile}=require('../desktop/excel-file.cjs');
const {createGrid}=require('../shared/grid-core.cjs');
const {buildExactXlsx}=require('../shared/exact-xlsx.cjs');
const {excelParts}=require('../desktop/excel-file.cjs');
const {modalLockScript}=require('../desktop/modal-scroll-lock.cjs');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'dm-phase3-ui-'));
app.setPath('userData',path.join(root,'profile'));
const fixture=path.join(root,'fixture.html');
fs.writeFileSync(fixture,'<!doctype html><html lang="fa"><meta charset="utf-8"><body><header></header></body></html>');
const watchdog=setTimeout(()=>{console.error('UI smoke timeout');app.exit(1)},60000);
async function exercise(){
 const assert=(ok,detail)=>{if(!ok)throw Error(detail)};
 const tick=()=>new Promise(r=>setTimeout(r,30));
 const d=document.querySelector('#dm-grid-dialog');
 const click=(scope,label)=>{const b=[...scope.querySelectorAll('button')].find(b=>b.textContent.trim()===label||b.getAttribute('aria-label')===label);assert(b,'Button not found: '+label);b.click()};
 const book=()=>JSON.parse(localStorage.getItem('dm-grid-rebar-v1'));
 const cell=(r,c)=>d.querySelector('td[data-r="'+r+'"][data-c="'+c+'"]');
 const select=(r,c)=>{const td=cell(r,c);assert(td,'Missing cell');td.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointerup'))};
 const edit=(r,c,v)=>{select(r,c);const f=d.querySelector('[aria-label="فرمول یا محتوای سلول"]');f.value=v;f.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))};
 const dragRow=(r,delta,end='pointerup')=>{
  const row=d.querySelector('tr[data-row="'+r+'"]'),grip=row.querySelector('.dm-grid-row-resize');
  grip.setPointerCapture=()=>{};
  const fire=(type,y)=>grip.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,button:0,pointerId:1,clientY:y}));
  fire('pointerdown',100);fire('pointermove',100+delta);
  const preview=row.getBoundingClientRect().height;
  fire(end,100+delta);return preview;
 };
 click(document.querySelector('#dm-rebar-landing'),'متره دقیق');await tick();
 assert(d.open,'Exact grid did not open');
 const icons=[...d.querySelectorAll('.dm-ribbon-icon')];
 assert(icons.length>=40&&icons.every(b=>b.title&&b.getAttribute('aria-label')&&b.querySelector('svg')),'Ribbon icon inventory');
 edit(0,0,'123');assert(book().sheets[0].cells[0][0]==='123','Edit persists');
 click(d.querySelector('nav'),'ویرایش');click(d,'کپی');await tick();
 select(0,1);click(d,'چسباندن');await tick();assert(book().sheets[0].cells[0][1]==='123','Copy/paste persists');
 d.querySelector('nav button').focus();document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'ز',code:'KeyZ'}));assert(book().sheets[0].cells[0][1]==='','Undo paste by physical shortcut');
 document.activeElement.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'y',code:'KeyY'}));assert(book().sheets[0].cells[0][1]==='123','Redo paste');
 select(4,3);click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const p=document.querySelector('dialog.dm-grid-export[open]');assert(p&&p.querySelector('svg.dm-cad-shape polyline'),'CAD preview geometry missing');
 click(p,'ثبت در جدول');await tick();
 const sh=book().sheets[0];assert(sh.cells[4][3]==='001'&&sh.figures['4,4'][0].geometry.paths.length===1,'CAD import persisted');
 assert(cell(4,4).querySelector('svg.dm-cad-shape polyline'),'CAD geometry not rendered in cell');
 assert(window.verified===1,'CAD scope not verified exactly once');
 assert(![...d.querySelectorAll('button')].some(b=>b.textContent.trim()==='اشکال خم'),'No shape import UI');assert(cell(4,4)?.querySelector('svg polyline'),'CAD geometry still renders');assert(!cell(4,4)?.querySelector('.dm-cad-figure'),'No CAD technical label under geometry');
 // Exercise real renderer controls after the import. Fresh sheet isolates destructive actions.
 click(d,'+ شیت');await tick();edit(0,0,'16');edit(0,1,'=A1*2');
 const activeSheet=()=>{const b=book();return b.sheets[b.active]};
 const action=(label,group='قالب‌بندی')=>{click(d.querySelector('nav'),group);click(d,label)};
 select(0,0);
 cell(1,2).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,ctrlKey:true}));window.dispatchEvent(new PointerEvent('pointerup'));action('ضخیم');assert(activeSheet().styles['0,0'].bold&&activeSheet().styles['1,2'].bold,'Noncontiguous format');select(0,0);action('ضخیم');select(0,0);
 for(const [label,key] of [['ضخیم','bold'],['مورب','italic'],['زیرخط','underline'],['کادر','border'],['شکستن متن','wrap'],['جداکننده هزارگان','thousands']]){action(label);assert(activeSheet().styles['0,0'][key]===true,label)}
 for(const [label,key,value] of [['چپ‌چین','align','left'],['وسط‌چین','align','center'],['راست‌چین','align','right'],['جهت متن RTL','direction','rtl'],['جهت متن LTR','direction','ltr']]){action(label);assert(activeSheet().styles['0,0'][key]===value,label)}
 const extend=(r,c)=>cell(r,c).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,shiftKey:true}));
 select(0,0);extend(2,0);action('پرکردن پایین','ویرایش');assert(activeSheet().cells[2][0]==='16','Fill down');
 select(2,0);extend(2,2);action('پرکردن راست','ویرایش');assert(activeSheet().cells[2][2]==='16','Fill across');
 select(2,2);action('پاک کردن','ویرایش');assert(activeSheet().cells[2][2]==='','Clear');
 select(0,1);assert(cell(0,1).textContent==='32','Formula result');
 action('جهت شیت RTL/LTR','چیدمان');assert(d.querySelector('.dm-grid-viewport').dir===(activeSheet().rtl?'rtl':'ltr'),'Sheet direction');
 action('ثابت کردن سربرگ','چیدمان');assert(activeSheet().freeze,'Freeze header');
 select(2,2);action('ثابت کردن تا سلول فعال','چیدمان');assert(activeSheet().freezeRows===2&&activeSheet().freezeCols===2,'Freeze rows and columns');
 action('لغو ثابت کردن','چیدمان');assert(!activeSheet().freeze,'Unfreeze');
 const rowCount=activeSheet().cells.length,colCount=activeSheet().cells[0].length;
 action('+ سطر','چیدمان');assert(activeSheet().cells.length===rowCount+1,'Append row');
 action('+ ستون','چیدمان');assert(activeSheet().cells[0].length===colCount+1,'Append column');
 select(3,3);cell(3,3).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:200}));const cm=d.querySelector('.dm-cell-menu');assert(!cm.hidden,'Cell context menu');click(cm,'درج سلول');await tick();const insert=document.querySelector('dialog.dm-grid-question[open]');assert(insert,'Insert cell dialog');click(insert,'انصراف');await tick();select(3,3);action('درج سطر','چیدمان');assert(activeSheet().cells.length===rowCount+2,'Insert row');
 action('حذف سطر','چیدمان');assert(activeSheet().cells.length===rowCount+1,'Delete row');
 action('درج ستون','چیدمان');assert(activeSheet().cells[0].length===colCount+2,'Insert column');
 action('حذف ستون','چیدمان');assert(activeSheet().cells[0].length===colCount+1,'Delete column');
 select(5,0);extend(5,1);action('ادغام','چیدمان');assert(activeSheet().merges.some(m=>m.join(',')==='5,0,5,1'),'Merge');
 action('ادغام','چیدمان');assert(!activeSheet().merges.length,'Same button unmerges');

 const ask=async value=>{await tick();const q=document.querySelector('dialog.dm-grid-question[open]');assert(q,'Expected native-free input modal');q.querySelector('input').value=value;q.querySelector('form').requestSubmit();await tick()};
 select(0,1);action('کپی مقادیر','ویرایش');await tick();select(6,0);action('چسباندن مقادیر','ویرایش');await tick();assert(activeSheet().cells[6][0]==='32','Paste value instead of formula');
 select(6,0);action('برش','ویرایش');await tick();assert(activeSheet().cells[6][0]==='','Cut clears original');select(6,1);action('چسباندن','ویرایش');await tick();assert(activeSheet().cells[6][1]==='32','Cut/paste');
 select(6,1);action('عرض ستون','چیدمان');await ask('180');assert(activeSheet().widths[1]===180,'Column width: '+JSON.stringify(activeSheet().widths)+' | '+d.querySelector('footer').textContent);
 action('ارتفاع سطر','چیدمان');await ask('45');assert(activeSheet().heights[6]===45,'Row height');
 assert(dragRow(6,24)===69&&activeSheet().heights[6]===69,'Dragging the RTL row boundary grows and saves the row');
 assert(dragRow(6,-300)===20&&activeSheet().heights[6]===20,'Dragging the row boundary upward honors the height minimum');
 assert(dragRow(6,40,'pointercancel')===60&&activeSheet().heights[6]===20&&cell(6,1).parentElement.getBoundingClientRect().height===20,'Cancelling restores the saved height');
 action('واگرد','ویرایش');assert(activeSheet().heights[6]===69,'Undo restores the previous dragged height');
 const pathOf=label=>icons.find(b=>b.getAttribute('aria-label')===label)?.querySelector('path')?.getAttribute('d');
 for(const [a,b] of [['کپی','کپی مقادیر'],['چسباندن','چسباندن مقادیر'],['درج سطر','+ سطر'],['حذف سطر','حذف ستون'],['ثابت کردن سربرگ','لغو ثابت کردن'],['جهت متن RTL','جهت متن LTR']])assert(pathOf(a)&&pathOf(b)&&pathOf(a)!==pathOf(b),'Icons not distinct: '+a+' '+b);
 click(d,'+ شیت');await tick();
 edit(0,0,'پوز');edit(0,1,'قطر mm');edit(0,2,'وزن کل kg');edit(1,0,'b');edit(1,1,'16');edit(1,2,'20');edit(2,0,'a');edit(2,1,'12');edit(2,2,'10');
 select(1,0);action('مرتب‌سازی صعودی','ویرایش');assert(activeSheet().cells[1][0]==='a'&&activeSheet().cells[2][0]==='b','Sort');
 action('فیلتر ستون','ویرایش');await ask('a');assert(!cell(1,0).parentElement.hidden&&cell(2,0).parentElement.hidden,'Filter');action('فیلتر ستون','ویرایش');await ask('');assert(!cell(2,0).parentElement.hidden,'Clear filter');
 action('جستجو','چیدمان');await ask('b');assert(cell(2,0).classList.contains('active'),'Search');
 action('جایگزینی متن','ویرایش');await ask('b');await ask('c');assert(activeSheet().cells[2][0]==='c','Replace text');
 select(1,2);extend(2,2);action('جمع محدوده','چیدمان');assert(activeSheet().cells[3][2]==='=SUM(C2:C3)'&&cell(3,2).textContent==='30','AutoSum');
 click(d,'+ شیت');await tick();select(0,0);const matrix=Array.from({length:2500},(_,r)=>Array.from({length:200},(_,c)=>r===2499&&c===199?'LAST':r===0&&c===0?'FIRST':'').join('\t')).join('\n');const dt=new DataTransfer();dt.setData('text/plain',matrix);d.querySelector('.dm-grid-viewport').dispatchEvent(new ClipboardEvent('paste',{bubbles:true,cancelable:true,clipboardData:dt}));await tick();assert(activeSheet().cells.length===2500&&activeSheet().cells[2499][199]==='LAST','Maximum logical capacity');assert(d.querySelectorAll('td[data-r]').length<20000,'Virtualized row count');const view=d.querySelector('.dm-grid-viewport');view.scrollTop=0;await tick();const edge=view.getBoundingClientRect(),startCell=cell(0,0);startCell.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1}));window.dispatchEvent(new PointerEvent('pointermove',{buttons:1,clientX:edge.left+Math.min(180,view.clientWidth/2),clientY:edge.bottom+50}));await new Promise(r=>setTimeout(r,220));window.dispatchEvent(new PointerEvent('pointerup'));assert(view.scrollTop>0,'Dragging beyond bottom scrolls automatically');assert([...view.querySelectorAll('td.selected')].some(td=>Number(td.dataset.r)>0),'Drag selection extends while scrolling');const stopped=view.scrollTop;await tick();assert(view.scrollTop===stopped,'Autoscroll stops on release');
 const dragEdge=async(side)=>{
  view.scrollTop=600;view.scrollLeft=activeSheet().rtl?-600:600;await tick();await tick();
  const r=view.getBoundingClientRect(),x=r.left+view.clientWidth/2,y=r.top+view.clientHeight/2;
  const td=document.elementFromPoint(x,y)?.closest('td[data-r]');assert(td,'Visible drag start '+side);
  td.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,clientX:x,clientY:y}));
  const beforeX=view.scrollLeft,beforeY=view.scrollTop;
  window.dispatchEvent(new PointerEvent('pointermove',{buttons:1,clientX:side==='left'?r.left-40:side==='right'?r.right+40:x,clientY:side==='up'?r.top-40:side==='down'?r.bottom+40:y}));
  await new Promise(r=>setTimeout(r,240));window.dispatchEvent(new PointerEvent('pointerup'));
  const delta=side==='left'?beforeX-view.scrollLeft:side==='right'?view.scrollLeft-beforeX:side==='up'?beforeY-view.scrollTop:view.scrollTop-beforeY;
  assert(delta>0,'Autoscroll '+side+' in '+(activeSheet().rtl?'RTL':'LTR'));
  assert(view.querySelectorAll('td.selected').length>1,'Selection expands '+side);
 };
 for(const side of ['left','right','up','down'])await dragEdge(side);
 action('جهت شیت RTL/LTR','چیدمان');await tick();for(const side of ['left','right','up','down'])await dragEdge(side);
 action('جهت شیت RTL/LTR','چیدمان');await tick();view.scrollTop=view.scrollHeight;await tick();assert(cell(2499,199)?.textContent==='LAST','Virtual scroll reaches end');
 select(2499,199);const bottomScroll=view.scrollTop,rightScroll=view.scrollLeft;
 const lastFormula=d.querySelector('[aria-label="فرمول یا محتوای سلول"]');lastFormula.value='=1+2';lastFormula.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 assert(cell(2499,199)?.textContent==='3'&&view.scrollTop===bottomScroll&&view.scrollLeft===rightScroll,'Editing GR2500 keeps the cell visible at the current scroll position');
 assert(dragRow(2499,25)===55&&activeSheet().heights[2499]===55&&cell(2499,199)?.textContent==='3','Dragging a virtualized row updates its height without losing its cell');
 click(d,'+ شیت');await tick();assert(activeSheet().cells.length===30&&activeSheet().cells[0].length===12,'New blank sheet stays compact');if(activeSheet().rtl)action('جهت شیت RTL/LTR','چیدمان');select(9,5);window.api.gridCadRead=async()=>({status:'done',drawing:'physical-order.dwg',cadScope:{fixture:true},cells:[['POS','SHAPE','WEIGHT'],['001','','12'],['GRAND TOTAL','','']],merges:[[2,0,2,2]],figures:{}});click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();const physical=document.querySelector('dialog.dm-grid-export[open]');assert(physical?.querySelector('table').dir==='ltr'&&physical.textContent.includes('مقصد A1'),'Empty LTR sheet imports at A1 independently of F10');click(physical,'ثبت در جدول');await tick();assert(activeSheet().cells.length===3&&activeSheet().cells[0].length===3&&!activeSheet().rtl,'Pristine CAD sheet exact occupied dimensions');assert(cell(0,0).textContent==='POS'&&cell(0,0).getBoundingClientRect().left<cell(0,2).getBoundingClientRect().left,'POS physically left');const leftRect=cell(0,0).getBoundingClientRect(),rightRect=cell(0,2).getBoundingClientRect(),width=d.querySelector('.dm-grid-viewport table').getBoundingClientRect().width;action('جهت شیت RTL/LTR','چیدمان');await tick();assert(activeSheet().rtl&&activeSheet().cells.length===3&&activeSheet().cells[0].length===3,'Mirror preserves exact sheet size');assert(cell(0,0).getBoundingClientRect().left>cell(0,2).getBoundingClientRect().left,'POS physically right after mirror');assert(cell(0,0).getBoundingClientRect().width===leftRect.width&&cell(0,2).getBoundingClientRect().width===rightRect.width,'Column widths unchanged by mirror');assert(Math.abs(d.querySelector('.dm-grid-viewport table').getBoundingClientRect().width-width)<1,'No extra mirrored width');assert(d.querySelector('.dm-grid-viewport tbody th').getBoundingClientRect().left>cell(0,0).getBoundingClientRect().left,'Row header physically right');assert(cell(2,0).colSpan===3&&cell(2,0).getBoundingClientRect().width>=cell(0,0).getBoundingClientRect().width+cell(0,1).getBoundingClientRect().width+cell(0,2).getBoundingClientRect().width-2,'Merged cell stays physically contiguous');action('جهت شیت RTL/LTR','چیدمان');await tick();assert(!activeSheet().rtl&&cell(0,0).getBoundingClientRect().left<cell(0,2).getBoundingClientRect().left,'Round-trip mirror');
 click(d,'+ شیت');await tick();select(0,0);const drop=new DataTransfer();drop.items.add(new File([new Uint8Array([1])],'fixture.xlsx',{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));d.querySelector('.dm-grid-viewport').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:drop}));await tick();const imp=document.querySelector('.dm-report-preview[open]');assert(imp,'XLSX drop preview');click(imp,'ورود در A1');await tick();assert(activeSheet().cells.length===3&&activeSheet().cells[0].length===3&&activeSheet().cells[1][2]==='=B2*2'&&activeSheet().merges.some(m=>m.join(',')==='2,0,2,2'),'XLSX drop imports exact cells, formula, merge');
 click(d,'+ شیت');await tick();action('جهت شیت RTL/LTR','چیدمان');
 select(2,0);extend(2,1);action('ادغام','چیدمان');select(1,1);
 window.api.gridCadRead=async()=>({status:'done',drawing:'rtl-fixture.dwg',cadScope:{fixture:true},
  cells:[['POS','SHAPE','WEIGHT'],['001','','12'],['TOTAL','','']],merges:[[2,0,2,1]],
  figures:{'1,1':[{name:'Bar',handle:'A',geometry:{aspect:2,paths:[[[0.1,0.2],[0.8,0.9]]]}}]}});
 click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const rtlPreview=document.querySelector('dialog.dm-grid-export[open]');assert(rtlPreview?.textContent.includes('مقصد A1'),'CAD destination remains visible');
 const verifiedBefore=window.verified;click(rtlPreview,'ثبت در جدول');await tick();
 assert(!rtlPreview.open&&window.verified===verifiedBefore+1,'CAD registration completes on an RTL sheet with existing blank merges');
 assert(activeSheet().rtl&&activeSheet().cells.length===3&&activeSheet().cells[0].length===3,'Empty RTL sheet retains its direction and exact dimensions');
 assert(cell(0,0).textContent==='POS'&&cell(0,0).getBoundingClientRect().left>cell(0,2).getBoundingClientRect().left,'RTL origin right; logical POS remains A1');
 assert(cell(2,0).colSpan===2&&cell(2,0).textContent==='TOTAL'&&cell(1,1).querySelector('svg polyline'),'Registration preserves merges and geometry');
 select(0,0);const originalRead=window.api.gridCadRead;
 window.api.gridCadRead=async()=>{const result=await originalRead();result.cells[1][0]='002';return result};
 click(d,'خواندن جدول از AutoCAD');await tick();const replacement=document.querySelector('dialog.dm-grid-export[open]');
 click(replacement,'ثبت در جدول');await tick();click(document.querySelector('.dm-grid-question[open]'),'بازگشت');await tick();
 assert(replacement.open&&cell(1,0).textContent==='001'&&window.verified===verifiedBefore+1,'Declined replacement leaves the table and verification intact');
 click(replacement,'ثبت در جدول');await tick();click(document.querySelector('.dm-grid-question[open]'),'تأیید');await tick();
 assert(!replacement.open&&cell(1,0).textContent==='002'&&window.verified===verifiedBefore+2,'Approved replacement registers exactly once');
 click(d,'وزن کل به تفکیک');await tick();const choice=document.querySelector('.dm-summary-select[open]');assert(choice&&choice.querySelectorAll('input[type=checkbox]').length===book().sheets.length,'Summary sheet selection');assert(![...choice.querySelectorAll('button')].some(b=>['انتخاب همه','لغو انتخاب همه'].includes(b.textContent)),'No bulk summary toggles');choice.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=false);click(choice,'نمایش خلاصه');assert(choice.open&&choice.textContent.includes('حداقل یک شیت'),'Empty summary selection blocked');choice.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:0,clientY:0}));await tick();assert(!choice.open,'Backdrop double click closes secondary modal');
 const column=d.querySelector('th[data-axis=col][data-index="2"]');column.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:200}));click(d.querySelector('.dm-cell-menu'),'حذف ستون');assert(activeSheet().cells[0].length===2,'Column header context deletes selected column');
 const row=d.querySelector('th[data-axis=row][data-index="1"]');row.dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:200}));click(d.querySelector('.dm-cell-menu'),'حذف سطر');assert(activeSheet().cells.length===2,'Row header context deletes selected row');
 select(0,0);const target=cell(0,0),beforeRect=target.getBoundingClientRect();target.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const editor=target.querySelector('textarea');assert(editor&&getComputedStyle(editor).borderTopWidth==='0px'&&getComputedStyle(editor).outlineStyle==='none','Editor has no internal border');assert(target.getBoundingClientRect().height===beforeRect.height,'Editing preserves row height');editor.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await tick();select(0,0);const enterTarget=cell(0,0);enterTarget.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const enterEditor=enterTarget.querySelector('textarea');enterEditor.value='POS';enterEditor.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));assert(cell(1,0).classList.contains('active'),'Enter commits and moves exactly one row');assert(cell(0,0).textContent==='POS','Enter persists data');
 // A second import into an already populated RTL sheet must retain unrelated addresses.
 click(d,'+ شیت');await tick();edit(5,5,'=2+3');action('جهت شیت RTL/LTR','چیدمان');select(0,0);
 click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const existing=document.querySelector('.dm-grid-export[open]');click(existing,'ثبت در جدول');await tick();
 assert(!existing.open&&!activeSheet().rtl&&activeSheet().cells[5][5]==='=2+3'&&cell(5,5).textContent==='5','Import adopts source direction without relocating existing formula');
 assert(cell(0,0).textContent==='POS'&&cell(0,0).getBoundingClientRect().left<cell(0,2).getBoundingClientRect().left,'Source physical order in populated sheet');
 // Header selection with Ctrl+- and structural Undo.
 const colHeader=d.querySelector('th[data-axis=col][data-index="4"]');colHeader.click();const oldWidth=activeSheet().cells[0].length;
 view.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'-',code:'Minus'}));
 assert(activeSheet().cells[0].length===oldWidth-1&&activeSheet().cells[5][4]==='=2+3','Ctrl-minus removes selected column and relocates other data');
 view.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'z',code:'KeyZ'}));
 assert(activeSheet().cells[0].length===oldWidth&&activeSheet().cells[5][5]==='=2+3','Undo structural deletion');
 const rowHeader=d.querySelector('th[data-axis=row][data-index="4"]');rowHeader.click();const oldHeight=activeSheet().cells.length;
 view.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'-',code:'Minus'}));
 assert(activeSheet().cells.length===oldHeight-1&&activeSheet().cells[4][5]==='=2+3','Ctrl-minus removes selected row');
 // Group selection by dragging, Shift and Ctrl; structural changes are atomic.
 const hdr=(axis,i)=>d.querySelector('th[data-axis="'+axis+'"][data-index="'+i+'"]');
 const down=(axis,i,opts={})=>hdr(axis,i).dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,buttons:1,...opts}));
 const over=(axis,i)=>hdr(axis,i).dispatchEvent(new PointerEvent('pointerover',{bubbles:true,buttons:1}));
 const release=()=>window.dispatchEvent(new PointerEvent('pointerup'));
 const selectedHeaders=axis=>[...d.querySelectorAll('th[data-axis="'+axis+'"].dm-axis-selected')].map(x=>Number(x.dataset.index));
 down('col',1);over('col',3);release();assert(selectedHeaders('col').join(',')==='1,2,3','Drag selects adjacent columns');
 down('row',1);release();down('row',3,{shiftKey:true});release();assert(selectedHeaders('row').join(',')==='1,2,3','Shift selects adjacent rows');
 down('col',1);release();down('col',3,{ctrlKey:true});release();assert(selectedHeaders('col').join(',')==='1,3','Ctrl selects disjoint columns');
 const bw=activeSheet().cells[0].length;hdr('col',1).dispatchEvent(new MouseEvent('contextmenu',{bubbles:true,clientX:200,clientY:200}));click(d.querySelector('.dm-cell-menu'),'حذف ستون');assert(activeSheet().cells[0].length===bw-2&&activeSheet().cells[4][3]==='=2+3','Delete disjoint columns without relocating unrelated formula incorrectly');
 view.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,cancelable:true,ctrlKey:true,key:'z',code:'KeyZ'}));assert(activeSheet().cells[0].length===bw,'Group deletion undoes in one operation');
 const tab=d.querySelector('.dm-sheet-tabs [aria-selected=true]'),tabRect=tab.getBoundingClientRect();tab.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));const rename=tab.querySelector('input'),renameStyle=getComputedStyle(rename);assert(rename&&renameStyle.borderTopWidth==='0px'&&renameStyle.outlineStyle==='none'&&tab.getBoundingClientRect().width===tabRect.width,'Sheet rename has one frame and stable width');rename.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 // Closing a preview on the backdrop must not register or verify the table.
 select(0,0);click(d,'خواندن جدول از AutoCAD');await tick();const dismiss=document.querySelector('.dm-grid-export[open]'),beforeDismiss=window.verified;
 dismiss.dispatchEvent(new MouseEvent('dblclick',{bubbles:true,clientX:0,clientY:0}));await tick();
 assert(!dismiss.open&&window.verified===beforeDismiss,'Backdrop cancellation never verifies CAD preview');
 // Replace only the destination when existing merges cross its left, right and bottom edges.
 click(d,'+ شیت');await tick();edit(2,0,'شناسه بیرون مقصد');edit(2,3,'داده پیشین');edit(5,5,'=2+3');
 select(2,0);extend(2,2);action('ادغام','چیدمان');
 select(2,3);extend(2,5);action('ادغام','چیدمان');
 select(3,2);extend(5,2);action('ادغام','چیدمان');
 select(5,5);extend(5,6);action('ادغام','چیدمان');
 const priorSheet=JSON.stringify(activeSheet());
 select(1,1);click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const crossingPreview=document.querySelector('dialog.dm-grid-export[open]'),beforeCrossing=window.verified;
 click(crossingPreview,'ثبت در جدول');await tick();
 const crossingPrompt=document.querySelector('.dm-grid-question[open]');assert(crossingPrompt?.textContent.includes('اطلاعات از قبل در این شیت'),'Only existing data triggers replacement prompt');
 click(crossingPrompt,'بازگشت');await tick();
 assert(crossingPreview.open&&JSON.stringify(activeSheet())===priorSheet&&window.verified===beforeCrossing,'Declining preserves all merges and values');
 click(crossingPreview,'ثبت در جدول');await tick();click(document.querySelector('.dm-grid-question[open]'),'تأیید');await tick();
 assert(!crossingPreview.open&&window.verified===beforeCrossing+1,'Confirmed CAD import handles crossing merges');
 assert(activeSheet().cells[1][1]==='POS'&&activeSheet().cells[2][3]==='12'&&cell(2,2).querySelector('svg polyline'),'CAD data starts at B2 with its geometry');
 assert(activeSheet().cells[2][0]==='شناسه بیرون مقصد'&&activeSheet().cells[5][5]==='=2+3'&&cell(5,5).colSpan===2,'Outside values, formulas and unrelated merges are preserved');
 assert(activeSheet().merges.map(m=>m.join(',')).sort().join(';')==='3,1,3,2;5,5,5,6','Conflicting merges open and the incoming merge is kept');
 action('واگرد','ویرایش');assert(JSON.stringify(activeSheet())===priorSheet,'One undo restores the original sheet and merges');
 // Existing blank merges must never cause a confirmation or block a CAD import.
 click(d,'+ شیت');await tick();select(2,0);extend(2,2);action('ادغام','چیدمان');select(2,3);extend(2,5);action('ادغام','چیدمان');select(3,2);extend(5,2);action('ادغام','چیدمان');
 select(1,1);click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();
 const blankMergePreview=document.querySelector('dialog.dm-grid-export[open]'),blankBefore=window.verified;
 click(blankMergePreview,'ثبت در جدول');await tick();
 assert(!blankMergePreview.open&&!document.querySelector('.dm-grid-question[open]')&&window.verified===blankBefore+1,'Blank existing merges import without prompt');
 assert(activeSheet().cells[0][0]==='POS','Empty sheet with blank merges imports at A1, not B2');
 // Same replacement policy applies to the current-sheet Excel import.
 click(d,'+ شیت');await tick();select(2,0);extend(2,2);action('ادغام','چیدمان');select(1,1);
 d.querySelector('.dm-grid-viewport').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:drop}));await tick();
 const excelBlank=document.querySelector('.dm-report-preview[open]');click(excelBlank,'ورود در B2');await tick();
 assert(!excelBlank.open&&!document.querySelector('.dm-grid-question[open]')&&activeSheet().cells[2][1]==='001','Excel ignores pre-existing blank crossing merge');
 select(1,1);d.querySelector('.dm-grid-viewport').dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:drop}));await tick();
 const excelOccupied=document.querySelector('.dm-report-preview[open]'),excelPrior=JSON.stringify(activeSheet());click(excelOccupied,'ورود در B2');await tick();const excelPrompt=document.querySelector('.dm-grid-question[open]');assert(excelPrompt?.textContent.includes('اطلاعات از قبل در این شیت'),'Excel warns only for existing destination values');
 click(excelPrompt,'بازگشت');await tick();assert(excelOccupied.open&&JSON.stringify(activeSheet())===excelPrior,'Excel cancellation is unchanged');click(excelOccupied,'بازگشت');await tick();
 // Three horizontally merged rows selected by their anchors become one rectangle.
 click(d,'+ شیت');await tick();edit(1,1,'first');
 for(let r=1;r<=3;r++){select(r,1);extend(r,3);action('ادغام','چیدمان')}
 select(1,1);extend(3,1);action('ادغام','چیدمان');assert(activeSheet().merges.map(m=>m.join(',')).join(';')==='1,1,3,3','Merge multiple existing merged rows');
 select(1,1);action('ادغام','چیدمان');assert(!activeSheet().merges.length&&activeSheet().cells[1][1]==='first','Toggle single merged region back to cells');
 assert(![...d.querySelectorAll('button')].some(b=>b.getAttribute('aria-label')==='جداسازی'),'One merge button');
 // Clear only the active sheet, including all presentation metadata, with undo.
 edit(1,1,'first');edit(4,4,'=2+3');action('ضخیم','قالب‌بندی');select(1,1);extend(1,3);action('ادغام','چیدمان');
 const clearBefore=JSON.stringify(activeSheet()),otherSheets=JSON.stringify(book().sheets.filter((_,i)=>i!==book().active));
 click(d.querySelector('nav'),'فایل و برداشت');click(d,'پاک‌سازی شیت');await tick();let clearPrompt=document.querySelector('.dm-grid-question[open]');assert(clearPrompt,'Clear confirmation');click(clearPrompt,'بازگشت');await tick();assert(JSON.stringify(activeSheet())===clearBefore,'Cancelled clear is unchanged');
 click(d,'پاک‌سازی شیت');await tick();click(document.querySelector('.dm-grid-question[open]'),'تأیید');await tick();
 const reset=activeSheet();assert(reset.name===JSON.parse(clearBefore).name&&reset.cells.length===30&&reset.cells[0].length===12&&reset.cells.every(row=>row.every(v=>v===''))&&!reset.merges.length&&!Object.keys(reset.styles).length&&!Object.keys(reset.figures).length&&!Object.keys(reset.widths).length&&!Object.keys(reset.heights).length&&!reset.rtl&&!reset.freeze,'Clear resets all active sheet content and layout');
 assert(JSON.stringify(book().sheets.filter((_,i)=>i!==book().active))===otherSheets,'Other sheets untouched');action('واگرد','ویرایش');assert(JSON.stringify(activeSheet())===clearBefore,'Undo restores cleared sheet');
 // Actual reported independent AFTER weights through the visible summary dialog.
 click(d,'+ شیت');await tick();select(0,0);
 window.api.gridCadRead=async()=>({status:'done',drawing:'derived-after.dwg',cadScope:{fixture:true},cells:[['DESCRIPTION','T12','T16','T18','T22','T28'],['WEIGHT (kg)','7217.47','192.20','7289.10','5936.97','7966.43'],['GRAND TOTAL (kg)','28602 Kg.','','','','']],merges:[[2,1,2,5]],figures:{}});
 click(d.querySelector('nav'),'فایل و برداشت');click(d,'خواندن جدول از AutoCAD');await tick();click(document.querySelector('dialog.dm-grid-export[open]'),'ثبت در جدول');await tick();
 const afterBefore=JSON.stringify(activeSheet()),afterName=activeSheet().name;
 click(d,'وزن کل به تفکیک');await tick();const afterChoice=document.querySelector('.dm-summary-select[open]');assert(afterChoice,'Select AFTER sheet');afterChoice.querySelectorAll('input[type=checkbox]').forEach(x=>x.checked=x.value===afterName);click(afterChoice,'نمایش خلاصه');await tick();
 const weightDialog=document.querySelector('.dm-weight-dialog[open]');assert(weightDialog,'AFTER weight dialog shown');const actualRows=[...weightDialog.querySelectorAll('table tr')].slice(1,-1).map(tr=>tr.lastElementChild.textContent);
 assert(JSON.stringify(actualRows)===JSON.stringify(['7,217.47','192.20','7,289.10','5,936.97','7,966.43']),'Summary preserves two decimals: '+actualRows);
 assert(weightDialog.querySelector('.dm-summary-hero strong').textContent==='28,602'&&weightDialog.textContent.includes('28,602.17'),'Declared and arithmetic totals shown separately');assert(JSON.stringify(activeSheet())===afterBefore,'Summary display never mutates source');click(weightDialog,'بازگشت');await tick();
 const before=document.documentElement.style.overflow;assert(d.matches(':modal')&&before==='hidden','Grid modal locks background');
 const nested=document.createElement('dialog'),scroller=document.createElement('div'),content=document.createElement('div');scroller.style.cssText='height:100px;width:240px;overflow-y:scroll;overflow-x:hidden';content.style.cssText='height:600px;width:200px';scroller.append(content);nested.append(scroller);document.body.append(nested);nested.showModal();await tick();scroller.scrollTop=20;await tick();assert(scroller.clientHeight>0&&scroller.scrollHeight>scroller.clientHeight,'Scrollable fixture layout: '+scroller.clientHeight+'/'+scroller.scrollHeight);
 const outside=new WheelEvent('wheel',{deltaY:100,bubbles:true,cancelable:true});document.body.dispatchEvent(outside);assert(outside.defaultPrevented,'Background wheel blocked');
 const inside=new WheelEvent('wheel',{deltaY:30,bubbles:true,cancelable:true});scroller.dispatchEvent(inside);assert(!inside.defaultPrevented,'Scrollable modal allows wheel: '+JSON.stringify({height:scroller.clientHeight,scrollHeight:scroller.scrollHeight,top:scroller.scrollTop,overflow:getComputedStyle(scroller).overflowY,modal:nested.matches(':modal')}));
 scroller.scrollTop=scroller.scrollHeight;const boundary=new WheelEvent('wheel',{deltaY:30,bubbles:true,cancelable:true});scroller.dispatchEvent(boundary);assert(boundary.defaultPrevented,'Modal boundary blocks scroll chaining');
 nested.close();nested.remove();assert(document.documentElement.style.overflow==='hidden','Nested close preserves underlying modal lock');
 click(d.querySelector('header'),'بازگشت');click(document.querySelector('#dm-rebar-landing'),'متره سرانگشتی');await tick();assert(document.documentElement.style.overflow==='', 'Modal close restores background scroll');
 return {icons:icons.length,passed:['initial CAD and clipboard workflow','font toggles','alignments','RTL/LTR','fill down/across','clear','formula','freeze/unfreeze','append/insert/delete rows and columns','merge/unmerge','copy and paste values','cut','column width and row height','row boundary resizing across RTL and virtual rows','distinct icons','sort','filter','search','replace','AutoSum','nested modal and wheel isolation','500000 logical cells with compact initial sheet','physical CAD column order and exact dimensions','XLSX drag-drop formula and merge','drag selection autoscroll','CAD adopts source direction','header deletion','summary sheet picker','borderless in-cell editing','backdrop dismissal','four-way LTR and RTL drag scroll','populated sheet source direction','header keyboard deletion and undo','CAD preview cancellation'],scrollRestored:true};


}
(async()=>{
 let win;
 try{
  await app.whenReady();
  win=new BrowserWindow({show:false,width:1160,height:735,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:false}});
  await win.loadFile(fixture);win.show();
  await win.webContents.executeJavaScript(`let clip='';window.verified=0;window.confirm=()=>true;window.api={gridOutputSetting:async()=>false,gridClipboard:async p=>{if('write' in p){clip=p.write;return true}return {text:clip,html:''}},gridCadRead:async()=>({status:'done',drawing:'fixture.dwg',cadScope:{fixture:true},cells:[['001','']],merges:[],figures:{'0,1':[{name:'Bar',handle:'A',geometry:{aspect:2,paths:[[[0.1,0.2],[0.8,0.9]]]}}]}}),gridCadVerify:async()=>{window.verified++;return {status:'ready'}}}; void 0;`);
  await win.webContents.executeJavaScript(modalLockScript('rebar')+';void 0;');
  const fixtureXlsx=buildExactXlsx([{name:'Excel Test',grid:true,rtl:false,rows:[['POS','T12',''],['001',5.257,10.514],['GRAND TOTAL','','']],styles:{'0,0':{fill:'#123456',bold:true},'1,1':{format:'number',decimals:2}},merges:[[2,0,2,2]],formulas:{'1,2':'B2*2'}}]);const parts=excelParts(fixtureXlsx);
  const parsed=await win.webContents.executeJavaScript('('+readExcelFile.toString()+')('+JSON.stringify(parts)+',('+createGrid.toString()+')())');assert.equal(parsed[0].sheet.cells[1][0],'001');assert.equal(parsed[0].sheet.cells[1][1],'5.257');assert.equal(parsed[0].sheet.cells[1][2],'=B2*2');assert.deepEqual(parsed[0].sheet.merges,[[2,0,2,2]]);assert.equal(parsed[0].sheet.styles['0,0'].fill,'#123456');
  await win.webContents.executeJavaScript('window.api.gridExcelParts=async()=>('+JSON.stringify(parts)+');void 0;');
  await win.webContents.executeJavaScript(gridRendererScript()+';void 0;');
  const result=await win.webContents.executeJavaScript('('+exercise.toString()+')()');
  console.log('Electron UI smoke PASS '+JSON.stringify(result));
  clearTimeout(watchdog);win.destroy();app.exit(0);
 }catch(e){console.error(e);clearTimeout(watchdog);if(win&&!win.isDestroyed())win.destroy();app.exit(1)}
})();
