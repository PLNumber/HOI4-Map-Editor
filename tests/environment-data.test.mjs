import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeIndexedBmp,riverTiles,elevationStats,elevationColor} from '../src/environment-data.ts';
function bmp(topDown=false){
 const w=3,h=2,offset=1078,b=new Uint8Array(offset+8),d=new DataView(b.buffer);
 b.set([66,77]);d.setUint32(2,b.length,true);d.setUint32(10,offset,true);d.setUint32(14,40,true);d.setInt32(18,w,true);d.setInt32(22,topDown?-h:h,true);d.setUint16(26,1,true);d.setUint16(28,8,true);
 for(let i=0;i<256;i++)b.set([i,i,i,0],54+i*4);
 b.set(topDown?[254,3,3,0,0,11,255,0]:[0,11,255,0,254,3,3,0],offset);return b;
}
test('indexed BMP preserves palette and normalizes both row orders and padding',()=>{
 for(const topDown of [true,false]){const m=decodeIndexedBmp(bmp(topDown),3,2);assert.deepEqual([...m.pixels],[254,3,3,0,11,255]);assert.equal(m.palette[11],'#0b0b0b');}
});
test('reject truncated mismatched compressed and out-of-palette sources',()=>{
 assert.throws(()=>decodeIndexedBmp(bmp().subarray(0,1080),3,2));assert.throws(()=>decodeIndexedBmp(bmp(),4,2));const b=bmp();new DataView(b.buffer).setUint32(30,1,true);assert.throws(()=>decodeIndexedBmp(b,3,2));const c=bmp();new DataView(c.buffer).setUint32(46,2,true);assert.throws(()=>decodeIndexedBmp(c,3,2));
});
test('river vector runs preserve codes across tile boundaries, ignoring backgrounds only',()=>{
 const m=decodeIndexedBmp(bmp(),3,2),tiles=riverTiles(m,2);assert.equal(tiles.reduce((n,t)=>n+t.cells,0),4);assert.deepEqual(tiles.map(t=>[t.index,t.x,t.path]),[[3,0,'M1 0h1v1h-1Z'],[3,2,'M2 0h1v1h-1Z'],[0,0,'M0 1h1v1h-1Z'],[11,0,'M1 1h1v1h-1Z']]);m.pixels[0]=12;assert.throws(()=>riverTiles(m));
});
test('elevation uses exact polygon membership, not bbox or centroid',()=>{
 const m=decodeIndexedBmp(bmp(),3,2),p={path:'M0 0L3 0L3 1L1 1L1 2L0 2Z',area:4};assert.deepEqual(elevationStats(m,p),{min:0,max:254,mean:65,count:4});assert.throws(()=>elevationStats(m,{path:'M0 0L4 0L4 1L0 1Z',area:4}));assert.notEqual(elevationColor(95),elevationColor(96));assert.equal(elevationColor(undefined),'#b8b8b8');
});
