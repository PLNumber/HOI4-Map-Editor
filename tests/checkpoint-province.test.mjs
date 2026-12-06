import test from 'node:test';
import assert from 'node:assert/strict';
import {provinceIdentityCheckpoint,provinceIdentityMembership} from '../src/checkpoint-province.ts';
import {appendProvinceMember,splitDraft} from '../src/province-create.ts';
import {removeProvinceMember,mergeDraft} from '../src/province-merge.ts';
const state={id:1,source:'history/states/1.txt',raw:'state = { id = 1 provinces = { 1 2 } }',members:[1,2],lossy_utf8:false};
const region={id:1,source:'map/strategicregions/1.txt',raw:'strategic_region = { id = 1 provinces = { 1 2 } }',members:[1,2],lossy_utf8:false};
function payload(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
function row(e,kind,modified){return {source:e.source,original:e.raw,modified,new_file:false,deleted:false,[kind+'_id']:e.id,names:[]};}
test('isolated split plan restores only exact membership additions',()=>{
 const d=payload(),p={id:3,rgb:'#010203',terrain:'plains',continent:'1',source:1,state:1,region:1,rect:{x:1,y:1,width:2,height:2}};
 d.newProvince=p;d.changes=[row(state,'state',appendProvinceMember(state.raw,'state',1,state.members,1,3).raw)];d.regionChanges=[row(region,'region',appendProvinceMember(region.raw,'strategic_region',1,region.members,1,3).raw)];
 const raw=JSON.stringify(d),plan=provinceIdentityCheckpoint(raw);assert.equal(plan.kind,'split');assert.deepEqual(provinceIdentityMembership(raw,plan,state,region).state.members,[1,2,3]);
 const grid={width:5,height:5,ids:new Uint32Array(25).fill(1)};assert.equal(splitDraft(grid,p,25,new Set([1,2])).size,4);
 d.changes[0].modified+=' ';assert.throws(()=>provinceIdentityMembership(JSON.stringify(d),plan,state,region));d.environmentChanges=[{}];assert.throws(()=>provinceIdentityCheckpoint(JSON.stringify(d)));
});
test('isolated merge validates exact removals and stale plan shape',()=>{
 const d=payload(),p={source:2,target:1,state:1,region:1,pixels:1};d.mergedProvince=p;
 d.changes=[row(state,'state',removeProvinceMember(state.raw,'state',1,state.members,2,1).raw)];d.regionChanges=[row(region,'region',removeProvinceMember(region.raw,'strategic_region',1,region.members,2,1).raw)];
 const raw=JSON.stringify(d),plan=provinceIdentityCheckpoint(raw);assert.equal(plan.kind,'merge');assert.deepEqual(provinceIdentityMembership(raw,plan,state,region).region.members,[1]);
 const grid={width:5,height:5,ids:new Uint32Array(25).fill(1)};grid.ids[12]=2;assert.deepEqual([...mergeDraft(grid,p,new Set([1,2]))],[[12,1]]);
 d.mergedProvince.pixels=50001;assert.throws(()=>provinceIdentityCheckpoint(JSON.stringify(d)));
});
