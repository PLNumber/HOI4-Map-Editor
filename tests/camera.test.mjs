import test from 'node:test';
import assert from 'node:assert/strict';
import { projection, previewTransform, zoomView, stitchSegments } from '../src/render-geometry.ts';
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
test('preview matches committed projection at arbitrary world points and aspect ratios',()=>{
 for(const [w,h] of [[1280,720],[700,1100],[1800,450]]){
  const base=[0,0,5632,2048],next=[1000,200,1408,512];
  const a=projection(base,w,h),b=projection(next,w,h),t=previewTransform(base,next,w,h);
  for(const [x,y] of [[0,0],[128,64],[2560,1024],[5632,2048]]){
   near(t.k*(a.scale*x+a.x)+t.x,b.scale*x+b.x);
   near(t.k*(a.scale*y+a.y)+t.y,b.scale*y+b.y);
  }
 }
});
test('repeated zoom keeps cursor anchored even at clamps',()=>{
 let view=[0,0,5632,2048];const w=1330,h=780,x=237,y=329;
 const base=projection(view,w,h),px=(x-base.x)/base.scale,py=(y-base.y)/base.scale;
 for(const f of [...Array(40).fill(.8),...Array(60).fill(1.25)]){
  view=zoomView(view,w,h,x,y,f,56.32,22528);const p=projection(view,w,h);
  near(p.scale*px+p.x,x);near(p.scale*py+p.y,y);
 }
});
test('identity transform after commit',()=>assert.deepEqual(previewTransform([10,20,100,50],[10,20,100,50],1000,500),{k:1,x:0,y:0}));
test('stitch unordered runs into one continuous chain',()=>assert.equal(stitchSegments('M2 0L3 0M2 0L1 0M3 0L3 1'),'M1 0L2 0L3 0L3 1'));
test('stitch closed loops without dropping edges',()=>assert.equal(stitchSegments('M0 0L1 0M0 1L1 1M1 0L1 1M0 0L0 1'),'M0 0L1 0L1 1L0 1L0 0'));
test('branches are separate paths',()=>assert.equal((stitchSegments('M1 1L2 1M1 1L0 1M1 1L1 0').match(/M/g)||[]).length,3));
