import test from 'node:test';
import assert from 'node:assert/strict';
import {decodeDds} from '../src/dds-decode.ts';
function fixture(four,size,w=4,h=4){const b=new Uint8Array(128+size),v=new DataView(b.buffer);for(const [i,n] of [[0,0x20534444],[4,124],[12,h],[16,w],[76,32],[80,4],[84,four]])v.setUint32(i,n,true);return [b,v];}
test('BC1 red, transparent selector and edge clipping',()=>{const [b,v]=fixture(0x31545844,8,3,2);v.setUint16(128,0xf800,true);assert.deepEqual([...decodeDds(b).rgba.slice(0,4)],[255,0,0,255]);assert.equal(decodeDds(b).rgba.length,24);v.setUint16(128,0,true);v.setUint32(132,0xffffffff,true);assert.equal(decodeDds(b).rgba[3],0);});
test('BC2 explicit alpha and BC3 interpolated alpha',()=>{const [b,v]=fixture(0x33545844,16);b[128]=0x8f;v.setUint16(136,0xf800,true);const x=decodeDds(b).rgba;assert.equal(x[3],255);assert.equal(x[7],136);const [c,w]=fixture(0x35545844,16);c[128]=0;c[129]=255;c[130]=7;w.setUint16(136,0xf800,true);assert.equal(decodeDds(c).rgba[3],255);});
test('unsupported formats and truncated blocks rejected',()=>{const [b,v]=fixture(0x31545844,7);assert.throws(()=>decodeDds(b));v.setUint32(84,0x30315844,true);assert.throws(()=>decodeDds(b));});
