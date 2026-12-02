import test from 'node:test';
import assert from 'node:assert/strict';
import { batchInstances, overlaps, contains } from '../src/gpu-batches.ts';
import { batchFillPaths, containsExactPath } from '../src/svg-batches.ts';
test('GPU fill partition retains every instance exactly once and its full bounds',()=>{
 const data=new Float32Array([0,0,2,2,1,510,0,10,3,2,1024,4,1,1,3]);
 const batches=batchInstances(data,'fill');assert.equal(batches.reduce((s,b)=>s+b.count,0),3);
 assert.deepEqual(batches.flatMap(b=>Array.from(b.data)),Array.from(data));
 assert.ok(batches.some(b=>contains(b.bounds,519,2)&&overlaps(b.bounds,[519,1,520,2])));
});
test('GPU edge partition preserves coordinates, flags and dash phase',()=>{
 const data=new Float32Array([1,1,5,1,2,0,4,2,8,2,128,7,1024,1,1024,8,4,0]);
 const batches=batchInstances(data,'edge');assert.equal(batches.reduce((s,b)=>s+b.count,0),3);
 assert.deepEqual(batches.flatMap(b=>Array.from(b.data)),Array.from(data));assert.equal(batches[0].mask,130);
});
test('SVG batches preserve complete rings and only combine same color and tile',()=>{
 const p='M0 0L1 0L1 1L0 1Z',q='M1 0L2 0L2 1L1 1Z';const b=batchFillPaths([{path:p,bounds:[0,0,1,1],color:'#000000'},{path:q,bounds:[1,0,2,1],color:'#000000'},{path:p,bounds:[0,0,1,1],color:'#ffffff'}]);
 assert.equal(b.length,2);assert.equal(b[0].path,p+q);assert.deepEqual(b[0].bounds,[0,0,2,1]);assert.ok(containsExactPath(b[0].path,1,.5));
});
test('SVG picking respects holes, islands and deterministic grid boundaries',()=>{
 const p='M0 0L4 0L4 4L0 4ZM1 1L3 1L3 3L1 3ZM5 5L6 5L6 6L5 6Z';
 assert.ok(containsExactPath(p,.5,.5));assert.ok(!containsExactPath(p,2,2));assert.ok(containsExactPath(p,5,5));assert.ok(!containsExactPath(p,4,0));
});
test('invalid batch parameters are rejected',()=>{assert.throws(()=>batchInstances(new Float32Array(3),'fill'));assert.throws(()=>batchFillPaths([],0));});
