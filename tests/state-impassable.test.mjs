import test from 'node:test';
import assert from 'node:assert/strict';
import {propertySlots,patchStateProperties} from '../src/state-category-edit.ts';
const raw='\ufeffstate={\r\n id=1\r\n impassable=yes # note\r\n history={1939.1.1={impassable=no}}\r\n provinces={10}\r\n}\r\n';
const patch=(value,source=raw)=>patchStateProperties(source,1,[],[{key:'impassable',value}]);
const slot=source=>propertySlots(source,1).find(s=>s.key==='impassable');
test('set explicit yes/no and preserve dated content and comments',()=>{assert.equal(patch('no'),raw.replace('impassable=yes','impassable=no'));assert.equal(patch('yes'),raw);});
test('remove and reinsert optional property, preserving other fields',()=>{const next=patch(null);assert.equal(slot(next).value,null);assert.ok(next.includes('# note'));assert.equal(slot(patch('yes',next)).value,'yes');});
test('invalid, ambiguous or commented removal is rejected',()=>{for(const v of ['true','1','yes # injection',''])assert.throws(()=>patch(v));assert.ok(slot(raw.replace('impassable=yes','impassable=yes impassable=no')).issue);assert.throws(()=>patch(null,raw.replace('impassable=yes','impassable # preserve\r\n =yes')),/comment/);});
