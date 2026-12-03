import test from 'node:test';
import assert from 'node:assert/strict';
import {appendProvinceMember,splitDraft} from '../src/province-create.ts';
import {rebuildRasterGeometry} from '../src/raster-geometry.ts';
const grid={width:6,height:6,ids:new Uint32Array(36).fill(1)},land=new Set([1]);
const plan={id:2,rgb:'#aabbcc',source:1,state:1,region:1,terrain:'plains',continent:'1',rect:{x:2,y:2,width:2,height:2}};
test('append direct member and preserve nested blocks and comments',()=>{
 const raw='state={id=1 provinces={10 # keep\n } history={foo={provinces={9}}}}';
 assert.equal(appendProvinceMember(raw,'state',1,[10],10,11).raw,raw.replace('# keep\n }','# keep\n  11 }'));
 assert.throws(()=>appendProvinceMember(raw,'state',1,[10],10,10));
});
test('region membership uses separate native block',()=>{
 assert.deepEqual(appendProvinceMember('strategic_region={id=3 provinces={1}}','strategic_region',3,[1],1,2).members,[1,2]);
 assert.throws(()=>appendProvinceMember('strategic_region={id=3 provinces={1}}','strategic_region',4,[1],1,2));
});
test('new ID geometry and original restoration',()=>{
 const original=new Map([[1,{id:1,path:'M0 0L6 0L6 6L0 6Z',area:36}]]);
 const draft=splitDraft(grid,plan,36,land);assert.equal(draft.size,4);
 const r=rebuildRasterGeometry(grid,draft,original,[],new Set([2]));
 assert.equal(r.geometry.get(1).area,32);assert.equal(r.geometry.get(2).area,4);
 assert.ok(r.boundaries.some(e=>e.a===1&&e.b===2));
 assert.equal(rebuildRasterGeometry(grid,new Map(),original,[]).geometry.size,0);
 assert.throws(()=>rebuildRasterGeometry(grid,draft,original,[]));
});
test('reject invalid identity and invalid membership before publishing',()=>{
 assert.throws(()=>splitDraft(grid,{...plan,id:1},36,land));
 assert.throws(()=>appendProvinceMember('state={id=1 provinces={1 1}}','state',1,[1,1],1,2));
});
