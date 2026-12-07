import test from 'node:test';
import assert from 'node:assert/strict';
import {imageMetadata,flagVariantSets,entityAssetLinks} from '../src/asset-variants.ts';
import {AssetCatalog} from '../src/asset-catalog.ts';
test('DDS metadata retains dimensions and mip chain without decoding oversized pixels',()=>{
 const b=new Uint8Array(148),v=new DataView(b.buffer);
 for(const [i,n] of [[0,0x20534444],[4,124],[12,256],[16,8192],[28,8],[76,32],[80,4],[84,0x30315844],[128,91]])v.setUint32(i,n,true);
 assert.deepEqual(imageMetadata('gfx/test.dds',b),{width:8192,height:256,format:'DDS DXGI 91',mipLevels:8});
 assert.throws(()=>imageMetadata('gfx/test.dds',b.subarray(0,128)));
});
test('flag variants preserve ideology stems, missing sizes and duplicate candidates',()=>{
 const paths=['gfx/flags/AAA.tga','gfx/flags/medium/AAA.tga','gfx/flags/small/AAA.tga','gfx/flags/small/AAA_democratic.tga','gfx/flags/SMALL/aaa.TGA','gfx/flags/other/AAA.tga'];
 const sets=flagVariantSets(paths.map(path=>({path,bytes:1})));
 assert.equal(sets.length,2);const base=sets.find(x=>x.stem==='AAA');
 assert.deepEqual(base.slots.map(x=>x.paths.length),[1,1,2]);
 assert.deepEqual(sets.find(x=>x.stem==='AAA_democratic').slots.map(x=>x.paths.length),[0,0,1]);
});
test('explicit slot graph resolves aliases, not filename guesses; duplicate slots are ambiguous',()=>{
 const files=['gfx/a.dds','gfx/a_2.dds'].map(path=>({path,bytes:1}));
 const c=new AssetCatalog(files,[{name:'GFX_A',texture:'gfx/a.dds',source:'interface/a.gfx',frames:1}]);
 const links=entityAssetLinks([{label:'civilian.large',reference:'GFX_A'},{label:'army.large',reference:'gfx/a.dds'},{label:'army.small',reference:'gfx/a_2.dds'},{label:'navy.small',reference:'GFX_missing'},{label:'duplicate',reference:'gfx/a.dds'},{label:'duplicate',reference:'gfx/a_2.dds'},{label:'draft',reference:'gfx/a.dds',bytes:[1]}],x=>c.resolve(x));
 assert.deepEqual(links.map(x=>x.state),['resolved','resolved','resolved','missing','ambiguous','ambiguous','draft']);
 assert.deepEqual(links[0].sharedSlots,[1]);assert.deepEqual(links[1].sharedSlots,[0]);assert.deepEqual(links[2].sharedSlots,[]);
});

import {countryFlagVariants,flagVariantStatus,slotDiagnosticCounts} from '../src/asset-variants.ts';
test('country flag discovery preserves exact tag and reports incomplete and duplicate sizes',()=>{const files=['gfx/flags/AAA.tga','gfx/flags/small/AAA.tga','gfx/flags/small/aaa.TGA','gfx/flags/medium/AAA_other.tga','gfx/flags/AAB.tga'].map(path=>({path,bytes:1}));const sets=countryFlagVariants(files,'AAA');assert.equal(sets.length,2);assert.deepEqual(flagVariantStatus(sets.find(s=>s.stem==='AAA')),['present','missing','ambiguous']);assert.deepEqual(flagVariantStatus(sets.find(s=>s.stem==='AAA_other')),['missing','present','missing']);});
test('slot diagnostic counts separate failure types from shared references',()=>{const c=new AssetCatalog([{path:'gfx/a.dds',bytes:1}]);const links=entityAssetLinks([{label:'a',reference:'gfx/a.dds'},{label:'b',reference:'gfx/a.dds'},{label:'c',reference:'GFX_missing'},{label:'d',reference:'bad'},{label:'e',reference:'gfx/b.dds',bytes:[1]}],r=>c.resolve(r));assert.deepEqual(slotDiagnosticCounts(links),{resolved:2,draft:1,missing:1,ambiguous:0,unsupported:1,shared:2});});

import {flagMatrixRows} from '../src/asset-variants.ts';
test('flag matrix includes exact registered ideologies and preserves unknown variants and missing sizes',()=>{const sets=flagVariantSets(['gfx/flags/AAA.tga','gfx/flags/small/AAA_democratic.tga','gfx/flags/AAA_custom_neutrality.tga','gfx/flags/BBB.tga'].map(path=>({path,bytes:1})));const rows=flagMatrixRows('AAA',sets,['democratic','communism','custom_ideology']);assert.deepEqual(rows.map(r=>[r.stem,r.kind,r.set?.slots.map(s=>s.paths.length)]),[['AAA','base',[1,0,0]],['AAA_communism','ideology',undefined],['AAA_custom_ideology','ideology',undefined],['AAA_democratic','ideology',[0,0,1]],['AAA_custom_neutrality','variant',[1,0,0]]]);});
