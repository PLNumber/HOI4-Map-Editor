import test from 'node:test';
import assert from 'node:assert/strict';
import {imagePlacement,jpegDimensions} from '../src/image-import.ts';
import {spriteFrameRect} from '../src/asset-preview.ts';
test('contain and stretch retain domain-specific sizing',()=>{assert.deepEqual(imagePlacement(200,100,{width:64,height:64,fit:'contain'}),{x:0,y:16,width:64,height:32});assert.deepEqual(imagePlacement(200,100,{width:82,height:52,fit:'stretch'}),{x:0,y:0,width:82,height:52});assert.throws(()=>imagePlacement(50000,1,{width:64,height:64,fit:'contain'}));});
test('sprite sheet requires valid explicit frame geometry',()=>{assert.deepEqual(spriteFrameRect(576,32,18,18),{x:544,y:0,width:32,height:32});assert.throws(()=>spriteFrameRect(575,32,18,1));assert.throws(()=>spriteFrameRect(576,32,18,19));});
test('JPEG dimension preflight rejects oversized or invalid headers',()=>{const b=Uint8Array.from([255,216,255,192,0,8,8,0,32,0,64,1]);assert.deepEqual(jpegDimensions(b),{width:64,height:32});b[9]=255;assert.throws(()=>jpegDimensions(b));assert.throws(()=>jpegDimensions(b.slice(0,5)));});

test('cover crop preserves aspect and supports independent alignment',()=>{assert.deepEqual(imagePlacement(200,100,{width:100,height:100,fit:'cover'}),{x:-50,y:0,width:200,height:100});assert.deepEqual(imagePlacement(200,100,{width:100,height:100,fit:'cover',anchorX:1}),{x:-100,y:0,width:200,height:100});assert.deepEqual(imagePlacement(100,200,{width:100,height:100,fit:'cover',anchorY:0}),{x:0,y:0,width:100,height:200});assert.throws(()=>imagePlacement(100,200,{width:100,height:100,fit:'cover',anchorY:NaN}));});
