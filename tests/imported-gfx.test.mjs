import test from 'node:test';
import assert from 'node:assert/strict';
import {importedGfxRequest,importedTextureDimensions} from '../src/imported-gfx.ts';
import {encodeFlagTga} from '../src/country-flags.ts';
import {validateGfxDraft} from '../src/gfx-draft.ts';
test('new dedicated sprite contains canonical image bytes and exact identity',()=>{const bytes=Array.from(encodeFlagTga({width:2,height:3,rgba:new Uint8ClampedArray(24)}));const request=importedGfxRequest('test',bytes),draft={...request,digest:'a'.repeat(64)};assert.deepEqual(importedTextureDimensions(bytes),{width:2,height:3});assert.equal(request.texture,'gfx/hoi4_editor_import_test.tga');assert.deepEqual(validateGfxDraft(draft),draft);assert.throws(()=>validateGfxDraft({...draft,texture:'gfx/other.tga'}));assert.throws(()=>validateGfxDraft({...draft,expected:'bad'}));assert.throws(()=>importedGfxRequest('../test',bytes));const broken=[...bytes];broken[17]=0;assert.throws(()=>importedGfxRequest('test',broken));});
