import test from 'node:test';
import assert from 'node:assert/strict';
import {entityAssetLoader,portraitReferences} from '../src/entity-image-preview.ts';
import {newCountryFlagPreview} from '../src/entity-flag-preview.ts';
import {decodeFlagTga} from '../src/country-flags.ts';
test('portrait references retain exact slot and literal',()=>{assert.deepEqual(portraitReferences(['civilian.large = "gfx/a.dds"','army.small = GFX_A']),[{label:'civilian.large',reference:'"gfx/a.dds"'},{label:'army.small',reference:'GFX_A'}]);});
test('direct assets avoid sprite scans and sprite catalog caches reads',async()=>{let scans=0;const load=entityAssetLoader({images:async()=>({files:[{path:'gfx/a.dds',bytes:1}],warnings:[]}),sprites:async()=>{scans++;return {files:[{path:'interface/a.gfx',bytes:1}],warnings:[]};},readSprite:async()=> 'spriteTypes={spriteType={name=GFX_A texturefile="gfx/a.dds"}}',readImage:async()=>[1]});assert.equal((await load('"gfx/a.dds"')).path,'gfx/a.dds');assert.equal(scans,0);assert.equal((await load('GFX_A')).path,'gfx/a.dds');await load('GFX_A');assert.equal(scans,1);await assert.rejects(load('GFX_missing'));});
test('generated country flag preview matches native dimensions and stripe rows',()=>{const flags=newCountryFlagPreview({color:'#123456'});const image=decodeFlagTga(Uint8Array.from(flags[0]));assert.equal(image.width,82);assert.equal(image.height,52);assert.deepEqual([...image.rgba.slice(0,4)],[18,52,86,255]);assert.deepEqual([...image.rgba.slice(26*82*4,26*82*4+4)],[240,240,240,255]);assert.deepEqual(newCountryFlagPreview({color:'#123456',flagTemplate:{stem:'AAA',original:flags}}),flags);});

import {countryTraitFrames} from '../src/country-trait-images.ts';
test('original country trait frame is explicit and unique',()=>{const frames=countryTraitFrames(['leader_traits={a={sprite=3} b={sprite=1 sprite=2} c={sprite=19} d={sprite=4}}','leader_traits={d={sprite=5}}']);assert.equal(frames.get('a'),3);assert.equal(frames.has('b'),false);assert.equal(frames.has('c'),false);assert.equal(frames.has('d'),false);});
