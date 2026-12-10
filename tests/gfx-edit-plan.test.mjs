import test from 'node:test';
import assert from 'node:assert/strict';
import {planGfxEdit} from '../src/gfx-edit-plan.ts';
const path='interface/test.gfx',raw='spriteTypes = {\n # retain this\n spriteType = { name = "GFX_A" texturefile = "gfx/a.dds" noOfFrames = 1 }\n spriteType = { name = "GFX_B" texturefile = "gfx/b.tga" }\n}\n',sources=[{path,raw}];
test('new literal sprite plan detects case insensitive name and output collisions',()=>{
 const request={mode:'create',name:'GFX_New',texture:'gfx/new.tga'};
 const plan=planGfxEdit(sources,request,true);assert.equal(plan.before,null);assert.match(plan.after,/GFX_New/);
 assert.throws(()=>planGfxEdit(sources,{...request,name:'gfx_a'},true));
 assert.throws(()=>planGfxEdit(sources,request,false));
 assert.throws(()=>planGfxEdit(sources,request,true,path));
 assert.throws(()=>planGfxEdit(sources,{...request,texture:'gfx/../x.tga'},true));
});
test('unique replacement preserves all unrelated bytes and reports shared target texture',()=>{
 const request={mode:'replace',name:'GFX_A',texture:'gfx/b.tga',expected:{path,texture:'gfx/a.dds'}};
 const plan=planGfxEdit(sources,request,true);assert.equal(plan.before,raw);assert.equal(plan.after,raw.replace('"gfx/a.dds"','"gfx/b.tga"'));assert.deepEqual(plan.sharedTextureNames,['GFX_B']);
 assert.throws(()=>planGfxEdit(sources,{...request,expected:{path,texture:'gfx/stale.dds'}},true));
 assert.throws(()=>planGfxEdit([{path,raw:raw.replace('noOfFrames = 1','noOfFrames = 2')}],request,true));
 assert.throws(()=>planGfxEdit([...sources,{path:'interface/other.gfx',raw}],request,true));
});
test('other sprite kinds cannot be silently overwritten',()=>{
 const other=[{path,raw:'spriteTypes={ corneredTileSpriteType={name=GFX_A texturefile="gfx/a.dds"} }'}];
 assert.throws(()=>planGfxEdit(other,{mode:'create',name:'GFX_A',texture:'gfx/new.tga'},true));
 assert.throws(()=>planGfxEdit(other,{mode:'replace',name:'GFX_A',texture:'gfx/new.tga',expected:{path,texture:'gfx/a.dds'}},true));
});

import {planGfxForExistingTexture} from '../src/gfx-edit-plan.ts';
test('existing texture planning requires exact unique path and complete inventory',()=>{const req={mode:'create',name:'GFX_New',texture:'gfx/new.tga'};assert.equal(planGfxForExistingTexture(sources,[{path:req.texture}],req,true).texture,req.texture);assert.throws(()=>planGfxForExistingTexture(sources,[],req,true));assert.throws(()=>planGfxForExistingTexture(sources,[{path:req.texture},{path:'gfx/NEW.tga'}],req,true));assert.throws(()=>planGfxForExistingTexture(sources,[{path:req.texture}],req,false));});

import {planExistingGfxReplacement} from '../src/gfx-edit-plan.ts';
test('replacement preview pins original file and rejects extra sprite fields',()=>{const a=[{path,raw}],images=[{path:'gfx/new.tga'}];const p=planExistingGfxReplacement(a,images,'GFX_A','gfx/new.tga',true);assert.equal(p.before,raw);assert.equal(p.after,raw.replace('"gfx/a.dds"','"gfx/new.tga"'));assert.throws(()=>planExistingGfxReplacement([{path,raw:raw.replace('noOfFrames = 1','noOfFrames = 1 effectFile = "x"')}],images,'GFX_A','gfx/new.tga',true));});

test('unrelated malformed GFX is reported but does not block a unique edit; malformed target is rejected',()=>{const broken={path:'interface/broken.gfx',raw:'spriteTypes={spriteType={name=GFX_other texturefile="gfx/a.dds"}'};const a=[...sources,broken],images=[{path:'gfx/new.tga'}];const plan=planExistingGfxReplacement(a,images,'GFX_A','gfx/new.tga',true);assert.deepEqual(plan.skippedSources,[broken.path]);assert.equal(plan.after,raw.replace('"gfx/a.dds"','"gfx/new.tga"'));const req={mode:'create',name:'GFX_new',texture:'gfx/new.tga'};assert.deepEqual(planGfxForExistingTexture(a,images,req,true).skippedSources,[broken.path]);assert.throws(()=>planGfxForExistingTexture([...sources,{...broken,raw:broken.raw.replace('GFX_other','gfx_NEW')}],images,req,true),/malformed source/);assert.throws(()=>planExistingGfxReplacement([...sources,{...broken,raw:broken.raw.replace('GFX_other','GFX_A')}],images,'GFX_A','gfx/new.tga',true),/malformed source/);});

test('mixed case sprite block replacement retains original spelling and refuses duplicate names',()=>{
 const mixed=raw.replaceAll('spriteTypes','SpriteTypes').replaceAll('spriteType','SpriteType');
 const a=[{path,raw:mixed}],images=[{path:'gfx/new.tga'}];
 const p=planExistingGfxReplacement(a,images,'GFX_A','gfx/new.tga',true);
 assert.equal(p.after,mixed.replace('"gfx/a.dds"','"gfx/new.tga"'));
 assert.throws(()=>planExistingGfxReplacement([...a,{path:'interface/duplicate.gfx',raw}],images,'GFX_A','gfx/new.tga',true));
});
