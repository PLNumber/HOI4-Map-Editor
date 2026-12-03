import test from 'node:test';
import assert from 'node:assert/strict';
import {rectangleFromPoints,validateSplitRectangle} from '../src/province-create.ts';
const grid={width:8,height:8,ids:Uint32Array.from(Array.from({length:64},(_,i)=>i%8<5?1:2))};
const land=new Set([1,2]);
test('inclusive selection normalizes drag direction',()=>{
 assert.deepEqual(rectangleFromPoints({x:4,y:5},{x:2,y:3}),{x:2,y:3,width:3,height:3});
});
test('accept inland rectangle in one province',()=>{
 assert.equal(validateSplitRectangle(grid,1,40,land,{x:2,y:2,width:2,height:3}),6);
});
test('reject edges, crossing source, and too-small rectangle',()=>{
 for(const r of [{x:0,y:2,width:2,height:2},{x:4,y:2,width:2,height:2},{x:2,y:2,width:1,height:3},{x:2,y:6,width:2,height:2}])assert.throws(()=>validateSplitRectangle(grid,1,40,land,r));
});
test('reject water neighbors and removing the source',()=>{
 const g={...grid,ids:grid.ids.slice()};g.ids[17]=3;
 assert.throws(()=>validateSplitRectangle(g,1,40,land,{x:2,y:2,width:2,height:2}));
 assert.throws(()=>validateSplitRectangle(grid,1,4,land,{x:2,y:2,width:2,height:2}));
});
