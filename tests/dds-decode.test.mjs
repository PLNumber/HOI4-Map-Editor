import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeDds} from '../src/dds-decode.ts';
function fixture(four,size,w=4,h=4){const b=new Uint8Array(128+size),v=new DataView(b.buffer);for(const [i,n] of [[0,0x20534444],[4,124],[12,h],[16,w],[76,32],[80,4],[84,four]])v.setUint32(i,n,true);return [b,v];}
test('BC1 red, transparent selector and edge clipping',()=>{const [b,v]=fixture(0x31545844,8,3,2);v.setUint16(128,0xf800,true);assert.deepEqual([...decodeDds(b).rgba.slice(0,4)],[255,0,0,255]);assert.equal(decodeDds(b).rgba.length,24);v.setUint16(128,0,true);v.setUint32(132,0xffffffff,true);assert.equal(decodeDds(b).rgba[3],0);});
test('BC2 explicit alpha and BC3 interpolated alpha',()=>{const [b,v]=fixture(0x33545844,16);b[128]=0x8f;v.setUint16(136,0xf800,true);const x=decodeDds(b).rgba;assert.equal(x[3],255);assert.equal(x[7],136);const [c,w]=fixture(0x35545844,16);c[128]=0;c[129]=255;c[130]=7;w.setUint16(136,0xf800,true);assert.equal(decodeDds(c).rgba[3],255);});
test('unsupported formats and truncated blocks rejected',()=>{const [b,v]=fixture(0x31545844,7);assert.throws(()=>decodeDds(b));v.setUint32(84,0x30315844,true);assert.throws(()=>decodeDds(b));});

function rgbFixture(bits,masks,w,h,pitch=0,extra=0){
 const tight=w*bits/8,row=pitch||tight;
 const [b,v]=fixture(0,row*h+extra,w,h);
 v.setUint32(80,0x40|(masks[3]?1:0),true);
 v.setUint32(88,bits,true);
 masks.forEach((m,i)=>v.setUint32(92+4*i,m,true));
 if(pitch){v.setUint32(8,8,true);v.setUint32(20,pitch,true);}
 return [b,v];
}
test('legacy BGRA and BGR with DWORD row padding',()=>{
 const [b]=rgbFixture(32,[0xff0000,0xff00,0xff,0xff000000],1,1);
 b.set([5,10,20,128],128);
 assert.deepEqual([...decodeDds(b).rgba],[20,10,5,128]);
 const [c]=rgbFixture(24,[0xff0000,0xff00,0xff,0],1,2,4);
 c.set([1,2,3,99,4,5,6,99],128);
 assert.deepEqual([...decodeDds(c).rgba],[3,2,1,255,6,5,4,255]);
});
test('legacy RGB555, RGB565 and alpha masks',()=>{
 const [b,v]=rgbFixture(16,[0x7c00,0x3e0,0x1f,0],2,1);
 v.setUint16(128,0x7c00,true);v.setUint16(130,0x3e0,true);
 assert.deepEqual([...decodeDds(b).rgba],[255,0,0,255,0,255,0,255]);
 const [c,w]=rgbFixture(16,[0xf800,0x7e0,0x1f,0],1,1);
 w.setUint16(128,0x7e0,true);
 assert.deepEqual([...decodeDds(c).rgba],[0,255,0,255]);
 const [d,z]=rgbFixture(16,[0x7c00,0x3e0,0x1f,0x8000],1,1);
 z.setUint16(128,0x801f,true);
 assert.deepEqual([...decodeDds(d).rgba],[0,0,255,255]);
});
test('top mip only with lower mip data present',()=>{
 const [b,v]=rgbFixture(16,[0x7c00,0x3e0,0x1f,0],2,2,0,2);
 v.setUint32(28,2,true);v.setUint16(128,0x7c00,true);
 assert.deepEqual([...decodeDds(b).rgba.slice(0,4)],[255,0,0,255]);
 assert.equal(decodeDds(b).rgba.length,16);
 v.setUint32(28,3,true);assert.throws(()=>decodeDds(b),/mipmap/);
});
function dx10(format,alpha=1){
 const [b,v]=fixture(0x30315844,24,1,1);
 for(const [i,n] of [[128,format],[132,3],[136,0],[140,1],[144,alpha]])v.setUint32(i,n,true);
 b.set([10,20,30,40],148);return [b,v];
}
test('DX10 RGBA8 and BGRA8, opaque mode',()=>{
 assert.deepEqual([...decodeDds(dx10(29)[0]).rgba],[10,20,30,40]);
 assert.deepEqual([...decodeDds(dx10(91)[0]).rgba],[30,20,10,40]);
 assert.deepEqual([...decodeDds(dx10(87,3)[0]).rgba],[30,20,10,255]);
});
test('reject unsupported DXGI, arrays, cubes, alpha modes, invalid masks and truncated RGB',()=>{
 assert.throws(()=>decodeDds(dx10(98)[0]),/DXGI/);
 assert.throws(()=>decodeDds(dx10(29,2)[0]),/alpha/);
 const [a,av]=dx10(29);av.setUint32(140,2,true);assert.throws(()=>decodeDds(a),/layout/);
 av.setUint32(140,1,true);av.setUint32(136,4,true);assert.throws(()=>decodeDds(a),/layout/);
 const [b,v]=rgbFixture(16,[0x7c00,0x3e0,0x1f,0],2,1);
 assert.throws(()=>decodeDds(b.subarray(0,-1)),/Truncated/);
 v.setUint32(96,0x7c00,true);assert.throws(()=>decodeDds(b),/Overlapping/);
 v.setUint32(96,0x2a0,true);assert.throws(()=>decodeDds(b),/Noncontiguous/);
 v.setUint32(96,0x10000,true);assert.throws(()=>decodeDds(b),/pixel width/);
});
