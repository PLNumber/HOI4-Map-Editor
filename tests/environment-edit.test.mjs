import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeEnvironment,paintEnvironmentStroke,paintEnvironmentRect,effectiveEnvironment,environmentChanges,validateEnvironmentDraft,sameEnvironmentDraft} from '../src/environment-edit.ts';
function bmp(w,h,pixels,top=false){
 const stride=Math.ceil(w/4)*4,off=54+1024,b=new Uint8Array(off+stride*h),d=new DataView(b.buffer);
 b[0]=66;b[1]=77;d.setUint32(2,b.length,true);d.setUint32(10,off,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,top?-h:h,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 for(let i=0;i<256;i++)b.fill(i,54+i*4,57+i*4);
 for(let y=0;y<h;y++){const at=off+(top?y:h-y-1)*stride;b.set(pixels.slice(y*w,(y+1)*w),at);b.fill(77,at+w,at+stride);}
 return b;
}
test('decode own terrain and tree dimensions and observed indices',()=>{
 for(const l of ['terrain','trees','cities']){const b=decodeEnvironment(bmp(3,2,[0,2,2,0,2,0],true),l,10,10);assert.equal(b.map.width,3);assert.deepEqual([...b.allowed],[0,2]);assert.throws(()=>paintEnvironmentRect(b,l,new Map(),{x:0,y:0},{x:1,y:1},7));}
 assert.throws(()=>decodeEnvironment(bmp(3,2,[0,0,0,0,0,0]),'heightmap',10,10));
});
test('height brush interpolation and restoration preserve baseline',()=>{
 const b=decodeEnvironment(bmp(6,4,new Array(24).fill(20)),'heightmap',6,4);
 const draft=paintEnvironmentStroke(b,'heightmap',new Map(),{x:0,y:1},{x:5,y:1},{value:100,radius:1});
 assert.equal(draft.size,6);assert.deepEqual([...effectiveEnvironment(b,'heightmap',draft).pixels.slice(6,12)],Array(6).fill(100));assert.equal(b.map.pixels[6],20);
 assert.equal(environmentChanges('heightmap',b,draft).pixels[0].original,20);
 const reset=paintEnvironmentStroke(b,'heightmap',draft,{x:0,y:1},{x:5,y:1},{value:null,radius:1});assert.ok(sameEnvironmentDraft(reset,new Map()));
});
test('rectangle uses inclusive bounds and retains unchanged pixels',()=>{
 const b=decodeEnvironment(bmp(4,4,[0,...Array(15).fill(2)]),'trees',4,4);
 const d=paintEnvironmentRect(b,'trees',new Map(),{x:2,y:2},{x:1,y:1},0);
 assert.deepEqual([...d.keys()],[5,6,9,10]);
 assert.throws(()=>validateEnvironmentDraft(b,'trees',new Map([[16,0]])));
});
test('river orthogonal stroke, protected background and no rectangle',()=>{
 const b=decodeEnvironment(bmp(5,5,Array(25).fill(255).map((v,i)=>i===24?254:v)),'rivers',5,5);
 const d=paintEnvironmentStroke(b,'rivers',new Map(),{x:0,y:0},{x:3,y:3},{value:3,radius:1});
 assert.equal(d.size,7);
 assert.equal(paintEnvironmentStroke(b,'rivers',d,{x:4,y:4},{x:4,y:4},{value:0,radius:1}).size,7);
 assert.throws(()=>paintEnvironmentRect(b,'rivers',d,{x:0,y:0},{x:1,y:1},3));
 assert.throws(()=>paintEnvironmentStroke(b,'rivers',d,{x:0,y:0},{x:1,y:1},{value:3,radius:2}));
 assert.throws(()=>validateEnvironmentDraft(b,'rivers',new Map([[24,0]])));
});
test('reject wrong grayscale and unknown river index',()=>{
 const b=bmp(2,2,[0,0,0,0]);b[54]=9;
 assert.throws(()=>decodeEnvironment(b,'heightmap',2,2));
 assert.throws(()=>decodeEnvironment(bmp(2,2,[0,12,255,255]),'rivers',2,2));
});
