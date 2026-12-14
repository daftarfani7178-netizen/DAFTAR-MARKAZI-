'use strict';
// Minimal OOXML workbook with uncompressed ZIP entries, typed numeric cells and inline text.
// Runs in renderer without Node, external services or macros.
function matrixWidth(rows){let width=1;for(const row of rows)if(row.length>width)width=row.length;return width}
function buildExactXlsx(sheets,{fontFamily='Tahoma'}={}){
 const enc=s=>new TextEncoder().encode(s);
 const xml=s=>String(s??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
 const decl='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
 const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 const files=[];
 const styled=sheets.some(s=>s.report===true||s.grid===true);
 const centeredReportStyles=new Map(),gridStyles=new Map(),extraFonts=[],extraFills=[],extraXfs=[],extraBorders=[],borderIds=new Map();
 const sideNames=['left','right','top','bottom'];
 function borderOf(st){if(st.borderEdges){const k=JSON.stringify(sideNames.map(s=>st.borderEdges[s]||'thin'));if(!borderIds.has(k)){borderIds.set(k,2+extraBorders.length);extraBorders.push('<border>'+sideNames.map(s=>{const v=st.borderEdges[s];return v==='none'?'<'+s+'/>':'<'+s+' style="'+(v==='medium'?'medium':'thin')+'"><color rgb="FF474747"/></'+s+'>'}).join('')+'<diagonal/></border>')}return borderIds.get(k)}if(!st.borders)return st.border===false?0:1;const k=sideNames.filter(side=>st.borders.includes(side)).join(',');if(!k)return 0;if(!borderIds.has(k)){borderIds.set(k,2+extraBorders.length);extraBorders.push('<border>'+sideNames.map(side=>st.borders.includes(side)?'<'+side+' style="thin"><color rgb="FF858078"/></'+side+'>':'<'+side+'/>').join('')+'<diagonal/></border>');}return borderIds.get(k);}

 const wholeDisplay=new Intl.NumberFormat("en-US",{maximumFractionDigits:2,useGrouping:false});
 const whole=v=>typeof v==="number"&&Number.isFinite(v)&&!wholeDisplay.format(v).includes(".");
 function gridStyle(st,value){st=st||{};const isWhole=(!st.format||st.format==="general")&&whole(value),key=JSON.stringify([st,isWhole]);if(gridStyles.has(key))return gridStyles.get(key);const font=3+extraFonts.length,fill=st.fill?5+extraFills.length:0;extraFonts.push('<font>'+(st.bold?'<b/>':'')+(st.italic?'<i/>':'')+(st.underline?'<u/>':'')+'<sz val="'+(st.size||11)+'"/><name val="' +xml(st.font||'Tahoma')+'"/>'+(st.color?'<color rgb="FF'+st.color.slice(1).toUpperCase()+'"/>':'')+'</font>');if(st.fill)extraFills.push('<fill><patternFill patternType="solid"><fgColor rgb="FF'+st.fill.slice(1).toUpperCase()+'"/><bgColor indexed="64"/></patternFill></fill>');const fmt=st.format==='text'?49:st.format==='percent'?174+Math.min(2,st.decimals??2):st.format==='number'?(st.thousands===false?183:165)+Math.min(2,st.decimals??2):isWhole?3:164;const align=(st.align?' horizontal="'+st.align+'"':'')+(st.vertical?' vertical="'+(st.vertical==='middle'?'center':st.vertical)+'"':'')+(st.wrap?' wrapText="1"':'')+(st.direction?' readingOrder="'+(st.direction==='rtl'?2:1)+'"':'');const index=9+extraXfs.length;extraXfs.push('<xf numFmtId="'+fmt+'" fontId="'+font+'" fillId="'+fill+'" borderId="'+borderOf(st)+'" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyNumberFormat="1" applyAlignment="1"><alignment'+align+'/></xf>');gridStyles.set(key,index);return index}

 const centeredReportXfs=["<xf numFmtId=\"0\" fontId=\"1\" fillId=\"2\" borderId=\"0\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\" horizontal=\"center\" wrapText=\"1\"/></xf>","<xf numFmtId=\"0\" fontId=\"2\" fillId=\"3\" borderId=\"1\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\" horizontal=\"center\" wrapText=\"1\"/></xf>","<xf numFmtId=\"0\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\" horizontal=\"center\" wrapText=\"1\"/></xf>","<xf numFmtId=\"0\" fontId=\"0\" fillId=\"4\" borderId=\"1\" xfId=\"0\" applyAlignment=\"1\"><alignment vertical=\"center\" horizontal=\"center\" wrapText=\"1\"/></xf>","<xf numFmtId=\"164\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>","<xf numFmtId=\"164\" fontId=\"0\" fillId=\"4\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>","<xf numFmtId=\"3\" fontId=\"0\" fillId=\"0\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>","<xf numFmtId=\"3\" fontId=\"0\" fillId=\"4\" borderId=\"1\" xfId=\"0\" applyNumberFormat=\"1\" applyAlignment=\"1\"><alignment horizontal=\"center\" vertical=\"center\"/></xf>"];
 function reportStyle(index,center){if(!center)return index;if(!centeredReportStyles.has(index)){centeredReportStyles.set(index,9+extraXfs.length);extraXfs.push(centeredReportXfs[index-1])}return centeredReportStyles.get(index)}
 const add=(name,body)=>files.push([enc(name),enc(decl+body)]);
 const col=n=>{let s='';for(;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s};
 if(!Array.isArray(sheets)||sheets.length<1||sheets.length>9)throw Error('Invalid worksheets');
 const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);return n});
 const crcParts=parts=>{let c=0xffffffff;for(const b of parts)for(const v of b)c=(c>>>8)^crcTable[(c^v)&255];return (c^0xffffffff)>>>0};
 const crc=b=>crcParts([b]);
 const concat=parts=>{const out=new Uint8Array(parts.reduce((n,p)=>n+p.length,0));let at=0;for(const p of parts){out.set(p,at);at+=p.length}return out};
 const be=n=>new Uint8Array([n>>>24,(n>>>16)&255,(n>>>8)&255,n&255]);
 function figurePng(shapes){
  const aspect=shapes[0].geometry.aspect;
  if(!Number.isFinite(aspect)||aspect<.001||aspect>1000)throw Error('Invalid CAD image aspect');
  const w=Math.max(2,Math.round(256*Math.min(1,aspect))),h=Math.max(2,Math.round(256*Math.min(1,1/aspect)));
  const stride=Math.ceil(w/8)+1,pixels=new Uint8Array(stride*h);
  function ink(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy;if(a>=0&&a<w&&b>=0&&b<h)pixels[b*stride+1+(a>>3)]|=128>>(a&7)}}
  function line(a,b){
   let x=Math.round(a[0]*(w-1)),y=Math.round(a[1]*(h-1)),u=Math.round(b[0]*(w-1)),v=Math.round(b[1]*(h-1));
   const dx=Math.abs(u-x),dy=-Math.abs(v-y),sx=x<u?1:-1,sy=y<v?1:-1;let err=dx+dy;
   for(;;){ink(x,y);if(x===u&&y===v)break;const t=2*err;if(t>=dy){err+=dy;x+=sx}if(t<=dx){err+=dx;y+=sy}}
  }
  let count=0;
  for(const f of shapes){
   const geo=f.geometry;
   if(Math.abs(geo.aspect/aspect-1)>1e-5||!Array.isArray(geo.paths)||geo.paths.length>128)throw Error('Invalid CAD image geometry');
   for(const path of geo.paths){if(!Array.isArray(path)||path.length<2||(count+=path.length)>40000||path.some(p=>!Array.isArray(p)||p.length!==2||!p.every(v=>Number.isFinite(v)&&v>=0&&v<=1)))throw Error('Invalid CAD image coordinates');for(let i=1;i<path.length;i++)line(path[i-1],path[i])}
  }
  // Bounded 1-bit indexed raster, a single stored Deflate block.
  const n=pixels.length;let a=1,b=0;for(const byte of pixels){a=(a+byte)%65521;b=(b+a)%65521}
  const z=concat([new Uint8Array([0x78,0x01,1,n&255,n>>>8,(~n)&255,((~n)>>>8)&255]),pixels,be((b<<16)|a)]);
  const chunk=(type,data)=>{const bytes=concat([enc(type),data]);return concat([be(data.length),bytes,be(crc(bytes))])};
  return concat([new Uint8Array([137,80,78,71,13,10,26,10]),chunk('IHDR',concat([be(w),be(h),new Uint8Array([1,3,0,0,0])])),chunk('PLTE',new Uint8Array([255,255,255,29,28,26])),chunk('tRNS',new Uint8Array([0,255])),chunk('IDAT',z),chunk('IEND',new Uint8Array())]);
 }
 const drawings=sheets.map(s=>s.grid===true?Object.entries(s.figures||{}).filter(([,list])=>list.some(f=>f.geometry)):[]);
 let mediaId=0;
 const xdr='http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing',drawingNs='http://schemas.openxmlformats.org/drawingml/2006/main';

 add('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+(styled?'<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>':'')+sheets.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+(drawings.some(d=>d.length)?'<Default Extension="png" ContentType="image/png"/>'+drawings.map((d,i)=>d.length?'<Override PartName="/xl/drawings/drawing'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>':'').join(''):'')+'</Types>');
 add('_rels/.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 add('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><bookViews><workbookView/></bookViews><sheets>'+sheets.map((s,i)=>'<sheet name="'+xml(s.name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
 add('xl/_rels/workbook.xml.rels','<Relationships xmlns="'+pkg+'">'+sheets.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+(styled?'<Relationship Id="rIdStyles" Type="'+rel+'/styles" Target="styles.xml"/>':'')+'</Relationships>');
 sheets.forEach((s,i)=>{
  const report=s.report===true, grid=s.grid===true, offset=report&&s.reportTitles!==false?2:0;
  const data=offset?[[s.title||s.name],[s.subtitle||'دفتر فنی | گزارش متره'],...s.rows]:s.rows;
  const width=matrixWidth(data),last=col(width)+Math.max(1,data.length),header=offset+1;
  if(width>16384||data.length>1048576)throw Error('Worksheet dimensions exceed XLSX limits');
  const reportText=v=>typeof v==='number'?String(Number(v.toFixed(2))).replace(/\B(?=(\d{3})+(?!\d))/g,','):String(v??'');
  const fitted=s.fitReport===true&&report&&!grid?Array(width).fill(7):null;
  if(fitted)for(const r of s.rows)for(let k=0;k<width;k++){if(fitted[k]>=64)continue;const text=reportText(r[k]);let longest=0;for(const line of text.split(/\r?\n/))longest=Math.max(longest,line.length);fitted[k]=Math.min(64,Math.max(fitted[k],Math.ceil(longest*1.08)+3))}
  const widths=fitted||Array.from({length:width},(_,k)=>Math.max(10,Math.min(42,Number(s.widths?.[k])||Math.max(13,...s.rows.slice(0,100).map(r=>Math.min(42,typeof r[k]==='number'?String(Number(r[k].toFixed(2))).length+5:String(r[k]??'').length+3))))));
  const rowPx=grid?Array.from({length:data.length},(_,r)=>Math.max(20,Math.min(300,s.heights?.[r]||30))):[];
  const colPx=c=>Math.max(42,Math.min(602,s.widths?.[c]||120));
  const prepared=drawings[i].map(([key,list])=>{
   const [r,c]=key.split(',').map(Number);
   if(!Number.isInteger(r)||!Number.isInteger(c)||r<0||c<0||r>=data.length||c>=width)throw Error('Invalid CAD image cell');
   const merge=(s.merges||[]).find(m=>r>=m[0]&&r<=m[2]&&c>=m[1]&&c<=m[3]);
   if(merge&&(merge[0]!==r||merge[1]!==c))throw Error('CAD image belongs to covered merge cell');
   const r1=merge?.[2]??r,c1=merge?.[3]??c,shapes=list.filter(f=>f.geometry),aspect=shapes[0].geometry.aspect;
   const totalWidth=Array.from({length:c1-c+1},(_,j)=>colPx(c+j)).reduce((a,b)=>a+b,0);
   const text=String(data[r][c]??''),textPx=text?Math.min(96,Math.max(22,18*Math.ceil(text.length/Math.max(1,Math.floor(totalWidth/9))))):0;
   const imageHeight=Math.min(100,Math.max(24,(totalWidth-8)/aspect));
   const need=textPx+imageHeight+8,have=rowPx.slice(r,r1+1).reduce((a,b)=>a+b,0);
   if(have<need)rowPx[r]=Math.min(300,rowPx[r]+need-have);
   return {r,c,r1,c1,totalWidth,textPx,shapes,aspect};
  });
  const paperHeight=s.orientation==='portrait'?(s.paper==='A3'?1191:842):(s.paper==='A3'?842:595);
  const printableHeight=paperHeight-0.8*72;
  // Keep compact totals on one print page without shrinking tall reports below 80% for height alone.
  const fitHeight=grid&&s.keepTotalsTogether&&rowPx.reduce((sum,height)=>sum+height*.75,0)*.8<=printableHeight?1:0;
  const pictureCells=new Map(prepared.map(p=>[p.r+','+p.c,p]));
  const rowChunks=[];let chunk='',chunkLength=0;
  for(let j=0;j<data.length;j++){const r=data[j];
   const row=j+1;
   const height=grid?rowPx[j]*.75:report?(offset&&j===0?32:offset&&j===1?24:fitted?Math.min(409,Math.max(19,...r.map((v,k)=>reportText(v).split(/\r?\n/).reduce((n,line)=>n+Math.max(1,Math.ceil(line.length/Math.max(1,(widths[k]-3)/1.08))),0)*15+5))):j===offset?34:Math.min(180,Math.max(23,...r.map((v,k)=>Math.ceil(String(v??'').length/Math.max(8,widths[k]-3))*16)))):0;
   const rowXml='<row r="'+row+'"'+(height?' ht="'+height+'" customHeight="1"':'')+'>'+r.map((v,k)=>{
    const cell=col(k+1)+row,numeric=typeof v==='number'&&Number.isFinite(v);
    const cellStyle=grid?(pictureCells.get(j+','+k)?.textPx?{...s.styles?.[j+','+k],vertical:'top',wrap:true}:s.styles?.[j+','+k]):undefined;
    const style=grid?' s="'+gridStyle(cellStyle,s.formulas?.[j+','+k]?undefined:v)+'"':report?' s="'+reportStyle(offset&&j===0?1:j<=offset?2:numeric?(whole(v)?7:5)+(j%2):3+(j%2),s.centerReport===true)+'"':'';
    const formula=grid?s.formulas?.[j+','+k]:undefined;
    if(formula)return '<c r="'+cell+'"'+style+(numeric?'':' t="str"')+'><f>'+xml(formula)+'</f><v>'+xml(v)+'</v></c>';
    return numeric?'<c r="'+cell+'"'+style+'><v>'+v+'</v></c>':'<c r="'+cell+'"'+style+' t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
   }).join('')+'</row>';
   chunk+=rowXml;chunkLength+=rowXml.length;if(chunkLength>=1024*1024){rowChunks.push(enc(chunk));chunk='';chunkLength=0}
  }
  if(chunkLength)rowChunks.push(enc(chunk));
  const freezeR=grid?(s.freeze?(s.freezeRows||(!s.freezeCols?1:0)):0):header,freezeC=grid&&s.freeze?s.freezeCols||0:0;
  const pane=freezeR||freezeC?'<pane'+(freezeR?' ySplit="'+freezeR+'"':'')+(freezeC?' xSplit="'+freezeC+'"':'')+' topLeftCell="'+col(freezeC+1)+(freezeR+1)+'" activePane="'+(freezeR?(freezeC?'bottomRight':'bottomLeft'):'topRight')+'" state="frozen"/>':'';
  const cols=grid?Array.from({length:width},(_,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+Math.max(6,Math.min(86,(s.widths?.[k]||120)/7))+'" customWidth="1"/>').join(''):report?widths.map((v,k)=>'<col min="'+(k+1)+'" max="'+(k+1)+'" width="'+v+'" customWidth="1"/>').join(''):'<col min="1" max="'+width+'" width="21" customWidth="1"/>';
  const sheetStart=decl+'<worksheet xmlns="'+ns+'"'+(prepared.length?' xmlns:r="'+rel+'"':'')+'>'+((report||grid)?'<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>':'')+'<dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0" rightToLeft="'+(grid&&!s.rtl?0:1)+'"'+((report||grid)?' showGridLines="0"':'')+'>'+pane+'</sheetView></sheetViews><cols>'+cols+'</cols><sheetData>';
  const sheetEnd='</sheetData>'+(grid?'':'<autoFilter ref="A'+header+':'+last+'"/>')+(grid&&s.merges?.length?'<mergeCells count="'+s.merges.length+'">'+s.merges.map(m=>'<mergeCell ref="'+col(m[1]+1)+(m[0]+1)+':'+col(m[3]+1)+(m[2]+1)+'"/>').join('')+'</mergeCells>':report&&offset&&width>1?'<mergeCells count="2"><mergeCell ref="A1:'+col(width)+'1"/><mergeCell ref="A2:'+col(width)+'2"/></mergeCells>':'') +((report||grid)?'<pageMargins left="0.25" right="0.25" top="0.4" bottom="0.4" header="0.2" footer="0.2"/><pageSetup paperSize="'+(grid&&s.paper==='A3'?8:9)+'" orientation="'+(grid&&s.orientation==='portrait'?'portrait':'landscape')+'" fitToWidth="1" fitToHeight="'+fitHeight+'"/>':'')+(prepared.length?'<drawing r:id="rIdDrawing"/>':'')+'</worksheet>';
  files.push([enc('xl/worksheets/sheet'+(i+1)+'.xml'),[enc(sheetStart),...rowChunks,enc(sheetEnd)]]);
  if(prepared.length){
   const dn=i+1,anchors=[],relationships=[],emu=v=>Math.max(0,Math.round(v*9525));
   for(const p of prepared){
    const id=++mediaId,rid='rId'+(anchors.length+1);
    const availableHeight=Math.max(1,rowPx.slice(p.r,p.r1+1).reduce((a,b)=>a+b,0)-p.textPx-8);
    const height=Math.max(.1,Math.min(100,availableHeight,(p.totalWidth-8)/p.aspect)),width=height*p.aspect;
    const x=emu((p.totalWidth-width)/2),y=emu(p.textPx+4),cx=emu(width),cy=emu(height);
    const desc=xml(p.shapes.map(f=>f.name+' '+f.handle).join('; '));
    files.push([enc('xl/media/cad'+id+'.png'),figurePng(p.shapes)]);
    relationships.push('<Relationship Id="'+rid+'" Type="'+rel+'/image" Target="../media/cad'+id+'.png"/>');
    anchors.push('<xdr:oneCellAnchor><xdr:from><xdr:col>'+p.c+'</xdr:col><xdr:colOff>'+x+'</xdr:colOff><xdr:row>'+p.r+'</xdr:row><xdr:rowOff>'+y+'</xdr:rowOff></xdr:from><xdr:ext cx="'+cx+'" cy="'+cy+'"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="'+id+'" name="CAD figure '+id+'" descr="'+desc+'"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="'+rid+'"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="'+cx+'" cy="'+cy+'"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>');
   }
   add('xl/worksheets/_rels/sheet'+dn+'.xml.rels','<Relationships xmlns="'+pkg+'"><Relationship Id="rIdDrawing" Type="'+rel+'/drawing" Target="../drawings/drawing'+dn+'.xml"/></Relationships>');
   add('xl/drawings/drawing'+dn+'.xml','<xdr:wsDr xmlns:xdr="'+xdr+'" xmlns:a="'+drawingNs+'" xmlns:r="'+rel+'">'+anchors.join('')+'</xdr:wsDr>');
   add('xl/drawings/_rels/drawing'+dn+'.xml.rels','<Relationships xmlns="'+pkg+'">'+relationships.join('')+'</Relationships>');
  }

 });
 if(styled)add('xl/styles.xml','<styleSheet xmlns="'+ns+'"><numFmts count="28"><numFmt numFmtId="164" formatCode="#,##0.##"/>'+Array.from({length:9},(_,i)=>'<numFmt numFmtId="'+(165+i)+'" formatCode="#,##0'+(i?'.'+'0'.repeat(i):'')+'"/><numFmt numFmtId="'+(174+i)+'" formatCode="0'+(i?'.'+'0'.repeat(i):'')+'%"/><numFmt numFmtId="'+(183+i)+'" formatCode="0'+(i?'.'+'0'.repeat(i):'')+'"/>').join('')+'</numFmts><fonts count="'+(3+extraFonts.length)+'"><font><sz val="11"/><name val="'+xml(fontFamily)+'"/><color rgb="FF1D1C1A"/></font><font><b/><sz val="16"/><name val="'+xml(fontFamily)+'"/><color rgb="FFFFFFFF"/></font><font><b/><sz val="11"/><name val="'+xml(fontFamily)+'"/><color rgb="FF1D1C1A"/></font>'+extraFonts.join('')+'</fonts><fills count="'+(5+extraFills.length)+'"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF4B5BD6"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFEEF0FF"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBFAF8"/><bgColor indexed="64"/></patternFill></fill>'+extraFills.join('')+'</fills><borders count="'+(2+extraBorders.length)+'"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE9E7E2"/></left><right style="thin"><color rgb="FFE9E7E2"/></right><top style="thin"><color rgb="FFE9E7E2"/></top><bottom style="thin"><color rgb="FFE9E7E2"/></bottom><diagonal/></border>'+extraBorders.join('')+'</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="'+(9+extraXfs.length)+'"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="right" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="4" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="3" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf><xf numFmtId="3" fontId="0" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>'+extraXfs.join('')+'</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 const parts=[],central=[];let offset=0,centralLength=0;
 function header(size){const b=new Uint8Array(size),v=new DataView(b.buffer);return {b,u16:(i,x)=>v.setUint16(i,x,true),u32:(i,x)=>v.setUint32(i,x,true)}}
 for(const [name,data] of files){const chunks=Array.isArray(data)?data:[data],size=chunks.reduce((a,b)=>a+b.length,0),c=crcParts(chunks),h=header(30),z=header(46);
  if(size>0xffffffff||offset+size+30+name.length>0xffffffff)throw Error('XLSX ZIP32 size limit');
  h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x800);h.u16(12,0x21);h.u32(14,c);h.u32(18,size);h.u32(22,size);h.u16(26,name.length);
  z.u32(0,0x02014b50);z.u16(4,20);z.u16(6,20);z.u16(8,0x800);z.u16(14,0x21);z.u32(16,c);z.u32(20,size);z.u32(24,size);z.u16(28,name.length);z.u32(42,offset);
  parts.push(h.b,name);for(const bytes of chunks)parts.push(bytes);central.push(z.b,name);offset+=30+name.length+size;centralLength+=46+name.length;
 }
 const end=header(22);end.u32(0,0x06054b50);end.u16(8,files.length);end.u16(10,files.length);end.u32(12,centralLength);end.u32(16,offset);
 const out=new Uint8Array(offset+centralLength+22);let pos=0;for(const p of [...parts,...central,end.b]){out.set(p,pos);pos+=p.length}return out;
}
module.exports={buildExactXlsx,matrixWidth};
