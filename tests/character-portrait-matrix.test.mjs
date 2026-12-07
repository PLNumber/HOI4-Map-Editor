import test from 'node:test';
import assert from 'node:assert/strict';
import {portraitMatrixSlots} from '../src/character-portrait-matrix-model.ts';
test('six exact slots, missing and duplicate evidence, and unknown references',()=>{
 const a={label:'army.large',reference:'GFX_a'},b={label:'army.large',reference:'GFX_b'},c={label:'navy.small',reference:'GFX_c'},d={label:'unknown.large',reference:'GFX_d'};
 const result=portraitMatrixSlots([a,b,c,d]);
 assert.equal(result.slots.length,6);
 assert.deepEqual(result.slots.map(s=>s.label),['civilian.large','army.large','navy.large','civilian.small','army.small','navy.small']);
 assert.deepEqual(result.slots[1].items,[a,b]);assert.deepEqual(result.slots[5].items,[c]);assert.deepEqual(result.slots[0].items,[]);assert.deepEqual(result.other,[d]);
});
