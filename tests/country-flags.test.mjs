import test from 'node:test';
import assert from 'node:assert/strict';
import {FLAG_SIZES,flagStem,encodeFlagTga,decodeFlagTga,flagDraft} from '../src/country-flags.ts';
const image=(w,h,n)=>({width:w,height:h,rgba:new Uint8ClampedArray(Array.from({length:w*h*4},(_,i)=>i%4===3?255:(n+i)%256))});
const set=n=>FLAG_SIZES.map(s=>Array.from(encodeFlagTga(image(s.width,s.height,n))));
test('bottom-up BGRA encoding and exact RGBA roundtrip',()=>{const a=image(2,2,1),b=encodeFlagTga(a);assert.deepEqual([...b.slice(18,22)],[11,10,9,255]);assert.deepEqual(decodeFlagTga(b),a);});
test('RLE and top/right origin decode, truncated packet rejected',()=>{const b=new Uint8Array(23);b[2]=10;b[12]=2;b[14]=1;b[16]=32;b[17]=56;b.set([129,3,2,1,255],18);assert.deepEqual([...decodeFlagTga(b).rgba],[1,2,3,255,1,2,3,255]);assert.throws(()=>decodeFlagTga(b.slice(0,22)));});
test('three sizes, independent variant, stale baseline and exact restore',()=>{const a=set(1),b=set(2),c=set(3);const d=flagDraft('AAA','AAA_custom',a,a,undefined,b);assert.deepEqual(d.modified,b);assert.throws(()=>flagDraft('AAA','AAA_custom',a,c,d,b));assert.equal(flagDraft('AAA','AAA_custom',a,b,d,a),undefined);assert.throws(()=>flagDraft('AAA','BBB',a,a,undefined,b));assert.throws(()=>flagDraft('AAA','AAA',a,a,undefined,[b[1],b[0],b[2]]));assert.equal(flagStem('AAA','AAA_../bad'),false);});
