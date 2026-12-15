import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import policy from '../desktop/pilot-policy.cjs';
import theme from '../desktop/pilot-theme.cjs';
import central from '../desktop/central-theme.cjs';
import registry from '../shared/pilot-registry.json' with {type:'json'};
const root=fileURLToPath(new URL('../../',import.meta.url));
const contract=policy.lookup('contracts');
const hash=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
test('contract pilot pins entry and every referenced resource, with unique isolated profile',()=>{
 assert.equal(contract.storage,'bsc_contracts_v1');
 assert.equal(registry.filter(m=>m.partition===contract.partition).length,1);
 assert.equal(contract.resources.length,contract.verified.length);
 const html=readFileSync(resolve(root,contract.path),'utf8');
 const paths=[...new Set([...html.matchAll(/(?:src|href)="([^"]+)"/g)].map(m=>'1-سامانه قرارداد/app/'+m[1]))];
 assert.deepEqual([...contract.resources].sort(),paths.sort());
 for(const {path,blob} of [{path:contract.path,blob:contract.blob},...contract.verified]){
  const b=readFileSync(resolve(root,path)),lf=Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n')),crlf=Buffer.from(lf.toString('utf8').replace(/\n/g,'\r\n'));
  assert.ok([b,lf,crlf].some(x=>hash(x)===blob),path);
 }
});
test('contract pilot denies network and shared data, allows only explicit report extensions',()=>{
 const entry='file:///contract/index.html',resource='file:///contract/js/store.js';
 assert.equal(policy.allowedRequest(resource,entry,[resource]),true);
 for(const url of ['file:///contract/api/state','file:///contract/data/contracts.json','http://127.0.0.1:8080/api/ping','https://example.com/'])assert.equal(policy.allowedRequest(url,entry,[resource]),false);
 for(const name of ['contract.docx','statement.xlsx','backup.json'])assert.equal(policy.allowedDownload(contract,name),true);
 for(const name of ['../x.docx','x.exe','x.html'])assert.equal(policy.allowedDownload(contract,name),false);
});
test('central light/dark tokens; separate screen-only paper preview palette',()=>{
 for(const mode of ['light','dark']){
  const css=theme.pilotTheme('contracts',mode);
  assert.ok(css.startsWith('@media screen{'));
  assert.ok(css.includes('color-scheme:'+mode+'!important'));
  for(const selector of ['button.nav-item.active','.input:focus','table.grid-tbl input:focus','.preview-doc,.cov-wrap,#print-host','#dm-contract-pilot-notice'])assert.ok(css.includes(selector),selector);
  assert.ok(!css.includes('@media print'));
  assert.doesNotThrow(()=>new Function(central.centralThemeScript('contracts',mode)));
 }
});

import contractShell from '../desktop/contract-shell.cjs';
test('contract shell provides collapsible side navigation and internal back through the existing central host',()=>{
 assert.doesNotThrow(()=>new Function(contractShell.contractShellScript()));
 const css=theme.pilotTheme('contracts','dark');for(const rule of ['#app.dm-contract-collapsed','#dm-contract-collapse','grid-template-columns:64px minmax(0,1fr)','.dm-contract-collapsed .nav-item span'])assert.ok(css.includes(rule),rule);
});
