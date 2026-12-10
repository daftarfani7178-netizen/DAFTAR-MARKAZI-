import test from 'node:test';
import assert from 'node:assert/strict';
import scope from '../shared/cad-table-scope.cjs';
const expected={documentId:'A'.repeat(64),insunits:4,secureLoad:2};
const reply={...expected,version:1,requestId:'new-request',mode:'status',status:'ready'};
test('table scope accepts only a valid document fingerprint and secure settings',()=>{
 assert.deepEqual(scope.tableScope({...expected,drawing:'test.dwg'}),expected);
 for(const raw of [null,{...expected,documentId:'test.dwg'},{...expected,insunits:-1},{...expected,insunits:'4'},{...expected,secureLoad:3}])assert.equal(scope.tableScope(raw),null);
});
test('apply verifies fresh response for exactly the original drawing and settings',()=>{
 assert.deepEqual(scope.verifyTableScope(reply,'new-request',expected),{status:'ready'});
 for(const patch of [{documentId:'B'.repeat(64)},{insunits:6},{secureLoad:1}])assert.equal(scope.verifyTableScope({...reply,...patch},'new-request',expected).code,'DRAWING_CHANGED');
});
test('stale, malformed and failed responses cannot approve insertion',()=>{
 for(const raw of [null,{...reply,requestId:'old-request'},{...reply,version:2},{...reply,mode:'table'},{...reply,status:'error'},{...reply,secureLoad:3}])assert.equal(scope.verifyTableScope(raw,'new-request',expected).code,'INVALID_RESPONSE');
 assert.equal(scope.verifyTableScope(reply,'new-request',{}).code,'INVALID_REQUEST');
});

test('external read-only table session permits existing SECURELOAD=0 without changing settings',()=>{
 const off={...expected,secureLoad:0},response={...reply,secureLoad:0};
 assert.deepEqual(scope.tableScope(off),off);assert.deepEqual(scope.verifyTableScope(response,'new-request',off),{status:'ready'});
 assert.equal(scope.verifyTableScope(reply,'new-request',off).code,'DRAWING_CHANGED');
});

test('legacy security capability is explicitly absent, not equivalent to a disabled or missing value',()=>{
 const legacy={...expected,secureLoad:null},response={...reply,secureLoad:null};
 assert.deepEqual(scope.tableScope(legacy),legacy);
 assert.deepEqual(scope.verifyTableScope(response,'new-request',legacy),{status:'ready'});
 assert.equal(scope.verifyTableScope({...response,secureLoad:0},'new-request',legacy).code,'DRAWING_CHANGED');
 const missing={...legacy};delete missing.secureLoad;assert.equal(scope.tableScope(missing),null);
});
