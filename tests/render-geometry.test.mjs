import test from 'node:test';
import assert from 'node:assert/strict';
import { activeLayer, bit, bounds, intersects, paddedTiles, splitSegments, tileBounds, visibleBox } from '../src/render-geometry.ts';
test('only highest enabled layer paints each shared interface',()=>{
 const mask=bit('province')|bit('state')|bit('country')|bit('blocked');
 assert.equal(activeLayer(mask,255),'blocked');
 assert.equal(activeLayer(mask,bit('province')|bit('state')),'state');
 assert.equal(activeLayer(mask,bit('water')),undefined);
});
test('horizontal segments split on tile boundaries without loss or overlap',()=>{
 const parts=[];splitSegments('M240 12L530 12',(key,path)=>parts.push([key,path]));
 assert.deepEqual(parts,[['0:0','M240 12H256'],['1:0','M256 12H512'],['2:0','M512 12H530']]);
});
test('reversed vertical segments on tile border have one owner',()=>{
 const parts=[];splitSegments('M256 520L256 250',(key,path)=>parts.push([key,path]));
 assert.deepEqual(parts,[['1:0','M256 250V256'],['1:1','M256 256V512'],['1:2','M256 512V520']]);
});
test('diagonal input rejected',()=>assert.throws(()=>splitSegments('M0 0L1 1',()=>{})));
test('multi-ring bounds include every component',()=>assert.deepEqual(bounds('M1 2L9 2L9 4Z M20 5L22 8Z'),[1,2,22,8]));
test('viewport includes letterbox area with conservative tile margin',()=>{
 assert.deepEqual(visibleBox([0,0,100,50],100,100),[0,-25,100,75]);
 assert.deepEqual(paddedTiles([0,0,100,50]),[-256,-256,512,512]);
 assert.equal(intersects(tileBounds('2:1'),[0,0,511,300]),false);
 assert.equal(intersects(tileBounds('1:1'),[0,0,511,300]),true);
});
