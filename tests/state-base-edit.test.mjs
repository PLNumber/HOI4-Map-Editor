import test from 'node:test';
import assert from 'node:assert/strict';
import {baseSlots,patchBaseState,patchBaseStateBatch} from '../src/state-base-edit.ts';
const raw='\ufeffstate = {\r\n id=1\r\n manpower=100 # preserve\r\n history={ owner=ABC 1910.1.1={ manpower=20 } add_core_of=ABC add_core_of=DEF }\r\n provinces={ 10 }\r\n}\r\n';
test('replace exact scalar, preserve BOM CRLF comments and history',()=>{
 const next=patchBaseState(raw,1,'manpower','200');assert.equal(next,raw.replace('manpower=100','manpower=200'));assert.equal(patchBaseState(next,1,'manpower','200'),next);
});
test('missing supply can be inserted and removed; zero is explicit',()=>{
 assert.equal(baseSlots(raw,1)[1].value,null);const added=patchBaseState(raw,1,'local_supplies','0');assert.equal(baseSlots(added,1)[1].value,'0');assert.ok(!/[^\r]\n/.test(added));const deleted=patchBaseState(added,1,'local_supplies',null);assert.equal(baseSlots(deleted,1)[1].value,null);assert.ok(deleted.includes('1910.1.1={ manpower=20 }'));
});
test('missing manpower can be inserted, never removed',()=>{
 const missing=raw.replace('manpower=100','');const next=patchBaseState(missing,1,'manpower','10');assert.equal(baseSlots(next,1)[0].value,'10');assert.throws(()=>patchBaseState(raw,1,'manpower',null));
});
test('reject ambiguous, nonnumeric, wrong ID and unsupported field',()=>{
 const duplicate=raw.replace('manpower=100','manpower=100 manpower=101');assert.ok(baseSlots(duplicate,1)[0].issue);assert.throws(()=>patchBaseState(duplicate,1,'manpower','1'));assert.throws(()=>patchBaseState(raw,2,'manpower','1'));assert.throws(()=>patchBaseState(raw,1,'owner','ABC'));assert.throws(()=>patchBaseState(raw.replace('manpower=100','manpower=@foo'),1,'manpower','1'));
});
test('reject out-of-range, fractional manpower, injected and negative values',()=>{
 for(const v of ['-1','1.1','2147483648','1 # injected','1e2','NaN',''])assert.throws(()=>patchBaseState(raw,1,'manpower',v));assert.throws(()=>patchBaseState(raw,1,'local_supplies','1 # injected'));assert.equal(baseSlots(patchBaseState(raw,1,'local_supplies','1.5'),1)[1].value,'1.5');
});
test('removal cannot delete an embedded comment',()=>{
 const source=raw.replace('manpower=100','manpower=100\r\n local_supplies # embedded\r\n = 2');assert.throws(()=>patchBaseState(source,1,'local_supplies',null),/comment/);
});

test('batch edits both fields, preserves other source and is a no-op when empty',()=>{
 const next=patchBaseStateBatch(raw,1,[{key:'manpower',value:'250'},{key:'local_supplies',value:'3.5'}]);
 assert.equal(baseSlots(next,1)[0].value,'250');assert.equal(baseSlots(next,1)[1].value,'3.5');
 assert.ok(next.includes('1910.1.1={ manpower=20 } add_core_of=ABC add_core_of=DEF'));
 assert.equal(patchBaseStateBatch(raw,1,[]),raw);
});
test('invalid second field and duplicate field abort the whole batch',()=>{
 assert.throws(()=>patchBaseStateBatch(raw,1,[{key:'manpower',value:'250'},{key:'local_supplies',value:'-1'}]));
 assert.equal(baseSlots(raw,1)[0].value,'100');
 assert.throws(()=>patchBaseStateBatch(raw,1,[{key:'manpower',value:'250'},{key:'manpower',value:'300'}]),/Duplicate/);
});
