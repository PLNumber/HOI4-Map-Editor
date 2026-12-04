import test from 'node:test';
import assert from 'node:assert/strict';
import {ideologySpriteName,stageIdeologyIcon,validIconBytes,validateIdeologyIcons} from '../src/ideology-icons.ts';
import {encodeFlagTga,decodeFlagTga} from '../src/country-flags.ts';
import {ContentRegistry} from '../src/content-registry.ts';
const registry=new ContentRegistry([{domain:'ideology',id:'demo',origin:'draft'},{domain:'ideology_type',id:'demo_group',origin:'draft'},{domain:'ideology',id:'old',origin:'source'}]);
const rgba=new Uint8ClampedArray(64*64*4);rgba.set([10,20,30,128]);const bytes=Array.from(encodeFlagTga({width:64,height:64,rgba}));
test('native icon payload and alpha round trip',()=>{assert.ok(validIconBytes(bytes));assert.ok(!validIconBytes(bytes.slice(0,-1)));assert.deepEqual(decodeFlagTga(Uint8Array.from(bytes)).rgba,rgba);});
test('draft identity and sprite namespace checks',()=>{const t={domain:'ideology',id:'demo'};const a=stageIdeologyIcon(registry,[],t,bytes);assert.equal(ideologySpriteName(t),'GFX_ideology_demo_group');assert.throws(()=>stageIdeologyIcon(registry,a,{domain:'ideology_type',id:'demo_group'},bytes));assert.throws(()=>stageIdeologyIcon(registry,[],{domain:'ideology',id:'old'},bytes));assert.throws(()=>validateIdeologyIcons(new ContentRegistry([]),a));assert.deepEqual(stageIdeologyIcon(registry,a,t,null),[]);});
