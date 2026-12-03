import test from 'node:test';
import assert from 'node:assert/strict';
import {effectiveGrid,rebuildRasterGeometry} from '../src/raster-geometry.ts';
import {rectangles} from '../src/vector-mesh.ts';
const grid={width:4,height:3,ids:Uint32Array.from([1,1,2,2,1,1,2,2,1,1,2,2])};
const original=new Map([[1,{id:1,path:'M0 0L2 0L2 3L0 3Z',area:6}],[2,{id:2,path:'M2 0L4 0L4 3L2 3Z',area:6}]]);
const edges=[{a:1,b:2,path:'M2 0L2 3'},{a:0,b:1,path:'M0 0L2 0M0 0L0 3M0 3L2 3'},{a:0,b:2,path:'M2 0L4 0M4 0L4 3M2 3L4 3'}];
function coverage(shape,w,h){const out=new Set();for(const [x,y,dx,dy] of rectangles(shape.path,shape.area))for(let j=y;j<y+dy;j++)for(let i=x;i<x+dx;i++){assert.ok(i<w&&j<h);assert.ok(!out.has(j*w+i));out.add(j*w+i);}return [...out].sort((a,b)=>a-b);}
test('exact edited pixels and vector areas, source unchanged',()=>{
 const draft=new Map([[6,1]]),r=rebuildRasterGeometry(grid,draft,original,edges),g=effectiveGrid(grid,draft);
 assert.equal(grid.ids[6],2);assert.equal(g.ids[6],1);assert.equal(r.geometry.get(1).area,7);assert.equal(r.geometry.get(2).area,5);
 for(const id of [1,2])assert.deepEqual(coverage(r.geometry.get(id),4,3),Array.from(g.ids.keys()).filter(i=>g.ids[i]===id));
});
test('shared interfaces contain exactly one edge per raster transition',()=>{
 const r=rebuildRasterGeometry(grid,new Map([[6,1]]),original,edges);
 const units=new Set();
 for(const e of r.boundaries)for(const m of e.path.matchAll(/M(\d+) (\d+)L(\d+) (\d+)/g)){
  let [x,y,a,b]=m.slice(1).map(Number);
  while(x!==a||y!==b){const nx=x+Math.sign(a-x),ny=y+Math.sign(b-y),key=x+','+y+':'+nx+','+ny;assert.ok(!units.has(key));units.add(key);x=nx;y=ny;}
 }
 assert.equal(units.size,19);
 assert.ok(r.boundaries.find(e=>e.a===1&&e.b===2).path.includes('M3 1L3 2'));
});
test('undo to empty restores original interface records',()=>{
 const r=rebuildRasterGeometry(grid,new Map(),original,edges);assert.equal(r.geometry.size,0);assert.deepEqual(r.boundaries,edges);assert.equal(effectiveGrid(grid,new Map()),grid);
});
test('holes and disconnected pixels round-trip exactly',()=>{
 const g={width:3,height:3,ids:Uint32Array.from([1,1,1,1,2,1,1,1,1])};
 const r=rebuildRasterGeometry(g,new Map([[0,2]]),original,[]);
 for(const id of [1,2])assert.deepEqual(coverage(r.geometry.get(id),3,3),Array.from(g.ids.keys()).filter(i=>(i===0?2:g.ids[i])===id));
});
test('reject unknown IDs and disappearing provinces',()=>{
 assert.throws(()=>rebuildRasterGeometry(grid,new Map([[6,99]]),original,edges));
 assert.throws(()=>rebuildRasterGeometry(grid,new Map([[2,1],[3,1],[6,1],[7,1],[10,1],[11,1]]),original,edges));
});
