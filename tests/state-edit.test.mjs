import test from 'node:test';
import assert from 'node:assert/strict';
import { editableSlots, patchState, directFields, EditJournal } from '../src/state-edit.ts';
const raw='\ufeffstate = {\r\n id = 1 # keep\r\n manpower=100\r\n resources = { steel = 8 # comment\r\n oil=0 }\r\n history={ owner=AAA buildings={ infrastructure=3 10={naval_base=2} } 1939.1.1={ buildings={ infrastructure=5 } } if={ limit={ always=yes } add_core_of=BBB } }\r\n provinces={ 10 }\r\n}\r\n';
test('patch only one exact span with BOM, comments, dates and CRLF preserved',()=>{
 const changed=patchState(raw,1,'resources/steel','15');assert.equal(changed,raw.replace('steel = 8','steel = 15'));assert.equal(patchState(changed,1,'resources/steel','15'),changed);
});
test('base infrastructure edit never touches dated or province buildings',()=>{
 const changed=patchState(raw,1,'history/buildings/infrastructure','4');assert.equal(changed,raw.replace('infrastructure=3','infrastructure=4'));assert.ok(directFields(changed,1).history.some(f=>f.key==='1939.1.1'));
});
test('absent and repeated keys cannot be edited',()=>{
 assert.throws(()=>patchState(raw,1,'resources/coal','10'));assert.throws(()=>patchState(raw.replace('steel = 8','steel=8 steel=9'),1,'resources/steel','2'));
 assert.throws(()=>editableSlots(raw.replace('provinces={ 10 }','history={} provinces={ 10 }'),1));
});
test('invalid values and state ID mismatch are rejected',()=>{
 for(const n of ['-1','6','1.2','1.00000000000000000001','1 # injected','NaN'])assert.throws(()=>patchState(raw,1,'history/buildings/infrastructure',n));
 assert.throws(()=>editableSlots(raw,2));assert.throws(()=>patchState(raw,1,'manpower','2147483648'));
});
test('undo redo and branch of session changes',()=>{
 const j=new EditJournal();j.push(1,'a','b');j.push(2,'c','d');assert.deepEqual(j.undo(),{id:2,value:'c'});assert.deepEqual(j.redo(),{id:2,value:'d'});j.undo();j.push(2,'c','e');assert.equal(j.canRedo,false);assert.deepEqual(j.undo(),{id:2,value:'c'});assert.deepEqual(j.undo(),{id:1,value:'a'});assert.equal(j.canUndo,false);
});
test('quoted comments and braces do not affect token boundaries',()=>{
 const input='state={id=1 name="x # { }" manpower=10 history={}}';assert.equal(patchState(input,1,'manpower','20'),input.replace('manpower=10','manpower=20'));
});
