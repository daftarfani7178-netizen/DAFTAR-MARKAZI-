import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs/promises';import path from 'node:path';import os from 'node:os';import fonts from '../desktop/font-library.cjs';
test('bundled font files are valid sfnt families and all three have OFL notices',async()=>{for(const [family,file] of fonts.builtins.filter(x=>x[1])){const p=new URL('../assets/fonts/'+file,import.meta.url),b=await fs.readFile(p);assert.equal(fonts.fontInfo(b).family,family);assert.match(await fs.readFile(new URL('../assets/fonts/'+file.replace('.ttf','.OFL.txt'),import.meta.url),'utf8'),/SIL OPEN FONT LICENSE/i)}});
test('font library rejects invalid font and unknown family, persists a known default and exposes only trusted CSS',async()=>{const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-font-'));try{const invalid=path.join(root,'fake.ttf');await fs.writeFile(invalid,'fake');const lib=fonts.createFontLibrary({root:path.join(root,'user'),picker:async()=>invalid});assert.equal((await lib.get()).defaultFont,'Vazirmatn');await assert.rejects(lib.importFont());await assert.rejects(lib.setDefault('bad;url()'));await lib.setDefault('Inter');const reopened=fonts.createFontLibrary({root:path.join(root,'user'),picker:async()=>null});assert.equal((await reopened.get()).defaultFont,'Inter');const css=await reopened.css([],true);assert.match(css,/font-family:"Inter"/);assert.match(css,/--dm-font:"Inter"/);assert.equal((await reopened.importFont()).status,'cancelled')}finally{await fs.rm(root,{recursive:true,force:true})}});

test('local regular and bold faces of the same family are registered once in catalog and survive restart',async()=>{
 const {fileURLToPath}=await import('node:url'),policy=(await import('../desktop/pilot-policy.cjs')).default;
 const base=policy.lookup('correspondence').path.split('/').slice(0,-1).join('/')+'/fonts/';
 const regular=fileURLToPath(new URL('../../'+base+'BNazanin.ttf',import.meta.url)),bold=fileURLToPath(new URL('../../'+base+'BNazanin-Bold.ttf',import.meta.url));
 const root=await fs.mkdtemp(path.join(os.tmpdir(),'dm-font-face-'));
 try{
  const a=fonts.fontInfo(await fs.readFile(regular)),b=fonts.fontInfo(await fs.readFile(bold));assert.equal(a.family,b.family);assert.notEqual(a.weight,b.weight);
  let chosen=regular;const lib=fonts.createFontLibrary({root,picker:async()=>chosen});
  await lib.importFont();chosen=bold;await lib.importFont();await lib.setDefault(a.family);
  const c=await lib.get();assert.equal(c.fonts.filter(f=>f.family===a.family).length,1);assert.equal(c.fonts.find(f=>f.family===a.family).faces,2);
  const css=await lib.css([a.family]);assert.match(css,new RegExp('font-weight:'+a.weight+';'));assert.match(css,new RegExp('font-weight:'+b.weight+';'));
  assert.equal((await fonts.createFontLibrary({root,picker:async()=>null}).get()).defaultFont,a.family);
 }finally{await fs.rm(root,{recursive:true,force:true})}
});
