import test from 'node:test';
import assert from 'node:assert/strict';
import {AssetCatalog,spriteBindings,validImagePath} from '../src/asset-catalog.ts';
import {pngDimensions} from '../src/asset-preview.ts';
test('direct texture, unique sprite, draft override and ambiguity',()=>{
 const files=[{path:'gfx/portraits/Test.dds',bytes:128}];const {bindings}=spriteBindings('spriteTypes={spriteType={name="GFX_test" texturefile="gfx/portraits/Test.dds" noOfFrames=2}}','interface/test.gfx');
 const c=new AssetCatalog(files,bindings);assert.equal(c.resolve('GFX_test').state,'resolved');assert.equal(c.resolve('GFX_test').binding.frames,2);assert.equal(c.resolve('"gfx/portraits/test.dds"').path,files[0].path);assert.equal(c.resolve('GFX_test',new Set([files[0].path])).origin,'draft');assert.equal(new AssetCatalog(files,[...bindings,...bindings]).resolve('GFX_test').state,'ambiguous');assert.equal(c.resolve('GFX_missing').state,'missing');assert.equal(validImagePath('gfx/../a.png'),false);
});
test('PNG dimensions are bounded before browser decode',()=>{const b=new Uint8Array(33);b.set([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]);const v=new DataView(b.buffer);v.setUint32(16,64);v.setUint32(20,32);assert.deepEqual(pngDimensions(b),{width:64,height:32});v.setUint32(16,100000);assert.throws(()=>pngDimensions(b));assert.throws(()=>pngDimensions(b.slice(0,10)));});

test('original mixed-case SpriteType declarations resolve without changing literal identity or ambiguity rules',()=>{
 const raw='SpriteTypes={ SpriteType={name="GFX_focus_example" texturefile="gfx/interface/goals/example.dds"} spriteType={name="GFX_idea_example" texturefile="gfx/interface/ideas/example.dds"} }';
 const {bindings,issues}=spriteBindings(raw,'interface/mixed.gfx');
 assert.equal(bindings.length,2);assert.deepEqual(issues,[]);
 const images=bindings.map(b=>({path:b.texture,bytes:128}));
 const catalog=new AssetCatalog(images,bindings);
 assert.equal(catalog.resolve('GFX_focus_example').path,images[0].path);
 assert.equal(catalog.resolve('GFX_idea_example').path,images[1].path);
 const duplicate=spriteBindings('spriteTypes={spriteType={name=GFX_focus_example texturefile="gfx/interface/goals/example.dds"}}','interface/duplicate.gfx').bindings;
 assert.equal(new AssetCatalog(images,[...bindings,...duplicate]).resolve('GFX_focus_example').state,'ambiguous');
});
