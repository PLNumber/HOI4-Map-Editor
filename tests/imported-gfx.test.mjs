import test from 'node:test';
import assert from 'node:assert/strict';
import {importedGfxRequest,importedTextureDimensions} from '../src/imported-gfx.ts';
import {encodeFlagTga} from '../src/country-flags.ts';
import {validateGfxDraft} from '../src/gfx-draft.ts';
test('new dedicated sprite contains canonical image bytes and exact identity',()=>{const bytes=Array.from(encodeFlagTga({width:2,height:3,rgba:new Uint8ClampedArray(24)}));const request=importedGfxRequest('test',bytes),draft={...request,digest:'a'.repeat(64)};assert.deepEqual(importedTextureDimensions(bytes),{width:2,height:3});assert.equal(request.texture,'gfx/hoi4_editor_import_test.tga');assert.deepEqual(validateGfxDraft(draft),draft);assert.throws(()=>validateGfxDraft({...draft,texture:'gfx/other.tga'}));assert.throws(()=>validateGfxDraft({...draft,expected:'bad'}));assert.throws(()=>importedGfxRequest('../test',bytes));const broken=[...bytes];broken[17]=0;assert.throws(()=>importedGfxRequest('test',broken));});

import {stagedSpriteOptions} from '../src/content-gfx-links.ts';
test('idea imports retain the short picture naming convention',()=>{const bytes=Array.from(encodeFlagTga({width:1,height:1,rgba:new Uint8ClampedArray(4)}));const d={...importedGfxRequest('test',bytes,'idea'),digest:'a'.repeat(64)};assert.equal(d.name,'GFX_idea_editor_import_test');assert.equal(d.texture,'gfx/hoi4_editor_idea_import_test.tga');validateGfxDraft(d);assert.deepEqual(stagedSpriteOptions([d],'idea','old'),[{name:d.name,value:'editor_import_test'}]);assert.throws(()=>validateGfxDraft({...d,texture:'gfx/hoi4_editor_import_test.tga'}));});
