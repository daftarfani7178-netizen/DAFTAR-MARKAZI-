import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import fonts from '../desktop/font-library.cjs';
test('bundled font files are valid sfnt families and all three have OFL notices',async()=>{for(const [family,file] of fonts.builtins.filter(x=>x[1])){const p=new URL('../assets/fonts/'+file,import.meta.url),b=await fs.readFile(p);assert.equal(fonts.fontInfo(b).family,family);assert.match(await fs.readFile(new URL('../assets/fonts/'+file.replace('.ttf','.OFL.txt'),import.meta.url),'utf8'),/SIL OPEN FONT LICENSE/i)}});
test('font library rejects invalid font and unknown family, persists a known default and exposes only trusted CSS',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-font-'));try{const invalid=path.join(root,'fake.ttf');await fs.writeFile(invalid,'fake');const lib=fonts.createFontLibrary({root:path.join(root,'user'),picker:async()=>invalid});assert.equal((await lib.get()).defaultFont,'Vazirmatn');await assert.rejects(lib.importFont());await assert.rejects(lib.setDefault('bad;url()'));await lib.setDefault('Inter');const reopened=fonts.createFontLibrary({root:path.join(root,'user'),picker:async()=>null});assert.equal((await reopened.get()).defaultFont,'Inter');const css=await reopened.css([],true);assert.match(css,/font-family:"Inter"/);assert.match(css,/--dm-font:"Inter"/);assert.equal((await reopened.importFont()).status,'cancelled')}finally{await fs.rm(root,{recursive:true,force:true})}});

test('same declared family supports regular and bold metadata, while differently named real font files stay distinct',async()=>{
 const {fileURLToPath}=await import('node:url'),policy=(await import('../desktop/pilot-policy.cjs')).default;
 const base=policy.lookup('correspondence').path.split('/').slice(0,-1).join('/')+'/fonts/';
 const regular=fileURLToPath(new URL('../../'+base+'BNazanin.ttf',import.meta.url)),bold=fileURLToPath(new URL('../../'+base+'BNazanin-Bold.ttf',import.meta.url));
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-font-face-'));
 try{
  const regularBytes=await fs.readFile(regular),a=fonts.fontInfo(regularBytes),b=fonts.fontInfo(await fs.readFile(bold));
  assert.equal(a.family,'B Nazanin');assert.notEqual(a.family,b.family);
  let chosen=regular;const lib=fonts.createFontLibrary({root:path.join(root,'library'),picker:async()=>chosen});
  await lib.importFont();chosen=bold;await lib.importFont();
  // Metadata-only fixture with same family and different weight; never rendered or shipped.
  const alternate=Buffer.from(regularBytes);let found=false;
  for(let j=0;j<alternate.readUInt16BE(4);j++){const at=12+j*16;if(alternate.toString('ascii',at,at+4)==='OS/2'){const offset=alternate.readUInt32BE(at+8);alternate.writeUInt16BE(a.weight===700?400:700,offset+4);found=true;break}}
  assert.ok(found);const alt=fonts.fontInfo(alternate);assert.equal(alt.family,a.family);assert.notEqual(alt.weight,a.weight);
  chosen=path.join(root,'metadata-test.ttf');await fs.writeFile(chosen,alternate);await lib.importFont();await lib.setDefault(a.family);
  const c=await lib.get();assert.equal(c.fonts.filter(f=>f.family===a.family).length,1);assert.equal(c.fonts.find(f=>f.family===a.family).faces,2);assert.equal(c.fonts.find(f=>f.family===b.family).faces,1);
  const css=await lib.css([a.family]);assert.match(css,new RegExp('font-weight:'+a.weight+';'));assert.match(css,new RegExp('font-weight:'+alt.weight+';'));
  assert.equal((await fonts.createFontLibrary({root:path.join(root,'library'),picker:async()=>null}).get()).defaultFont,a.family);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});

test('panel font install passes validated binary faces without data URLs or CSP changes',async()=>{
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-panel-font-'));try{const lib=fonts.createFontLibrary({root,picker:async()=>null});const selected=await lib.selectedFaces();assert.equal(selected.family,'Vazirmatn');assert.equal(selected.faces.length,1);assert.equal(fonts.fontInfo(Buffer.from(selected.faces[0].base64,'base64')).family,'Vazirmatn');let script;await fonts.installPanelFonts({executeJavaScript:async s=>{script=s;return true}},lib);assert.match(script,/new FontFace/);assert.doesNotMatch(script,/data:font|font-src|url\(/);assert.match(script,/Uint8Array/)}finally{await fs.rm(root,{recursive:true,force:true})}
});
