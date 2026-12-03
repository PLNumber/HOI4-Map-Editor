import test from 'node:test';
import assert from 'node:assert/strict';
import {removeProvinceMember,mergeDraft} from '../src/province-merge.ts';
import {rebuildRasterGeometry} from '../src/raster-geometry.ts';
const grid={width:5,height:5,ids:Uint32Array.from(Array.from({length:25},(_,i)=>i===12?2:1))};
const plan={source:2,target:1,state:1,region:1,pixels:1},land=new Set([1,2]);
test('preserve source spans when removing member',()=>{
 const raw='state={id=1 provinces={1 2 # keep\n} history={foo={provinces={2}}}}';
 assert.deepEqual(removeProvinceMember(raw,'state',1,[1,2],2,1),{raw:raw.replace('1 2 #','1  #'),members:[1]});
 assert.throws(()=>removeProvinceMember(raw,'state',1,[1],2,1));
});
test('remove strategic region member',()=>assert.deepEqual(removeProvinceMember('strategic_region={id=3 provinces={1 2}}','strategic_region',3,[1,2],2,1).members,[1]));
test('merge exact raster and remove identity from interfaces',()=>{
 const draft=mergeDraft(grid,plan,land),orig=new Map([[1,{id:1,path:'',area:24}],[2,{id:2,path:'',area:1}]]);
 assert.deepEqual([...draft],[[12,1]]);
 const result=rebuildRasterGeometry(grid,draft,orig,[{a:1,b:2,path:'M2 2L3 2'}],new Set(),new Set([2]));
 assert.equal(result.geometry.get(1).area,25);assert.equal(result.geometry.has(2),false);
 assert.ok(result.boundaries.every(e=>e.a!==2&&e.b!==2));assert.equal(grid.ids[12],2);
 assert.throws(()=>rebuildRasterGeometry(grid,draft,orig,[]));
 assert.throws(()=>rebuildRasterGeometry(grid,new Map(),orig,[],new Set(),new Set([2])));
});
test('reject stale counts and coast',()=>{
 assert.throws(()=>mergeDraft(grid,{...plan,pixels:2},land));
 const wet={...grid,ids:grid.ids.slice()};wet.ids[11]=3;assert.throws(()=>mergeDraft(wet,plan,land));
});
