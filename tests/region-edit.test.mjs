import test from 'node:test';
import assert from 'node:assert/strict';
import {regionNavalTerrain,patchRegionTerrain,regionNameKey} from '../src/region-edit.ts';
import {parseStateNames,regionNameLanguage,updateNames} from '../src/state-localisation.ts';
const raw='\ufeffstrategic_region={\r\n id=16 name="STRATEGICREGION_16"\r\n provinces={1 2}\r\n naval_terrain=water_shallow_sea # keep\r\n weather={period={naval_terrain=custom}}\r\n}\r\n';
const observed=['water_shallow_sea','water_deep_ocean'];
test('patch direct scalar preserving all other source bytes',()=>{
 assert.equal(patchRegionTerrain(raw,16,observed[1],observed),raw.replace('naval_terrain=water_shallow_sea','naval_terrain=water_deep_ocean'));
 assert.equal(patchRegionTerrain(raw,16,observed[0],observed),raw);
});
test('reject absent, duplicate, unknown and stale identity',()=>{
 assert.throws(()=>patchRegionTerrain(raw.replace('naval_terrain=water_shallow_sea',''),16,observed[1],observed));
 assert.ok(regionNavalTerrain(raw.replace('naval_terrain=water_shallow_sea','naval_terrain=a naval_terrain=b')).issue);
 assert.throws(()=>patchRegionTerrain(raw,17,observed[1],observed));assert.throws(()=>patchRegionTerrain(raw,16,'x',observed));
});
test('canonical region names and language-specific catalog',()=>{
 assert.equal(regionNameLanguage('localisation/english/strategic_region_names_l_english.yml'),'english');
 assert.ok(regionNameKey(16,'STRATEGICREGION_16'));assert.equal(regionNameKey(16,'STATE_16'),false);
 const cat=parseStateNames('\ufeffl_english:\n STRATEGICREGION_16:1 "North Sea"\n STATE_16:0 "Other"\n','english','STRATEGICREGION');
 assert.deepEqual([...cat],[[16,'North Sea']]);assert.deepEqual(updateNames({}, {english:'New Sea'},new Map([['english',cat]]),16),{english:'New Sea'});
});
test('duplicate region names remain read-only',()=>{
 const cat=parseStateNames('l_english:\n STRATEGICREGION_16:0 "A"\n STRATEGICREGION_16:1 "B"','english','STRATEGICREGION');
 assert.equal(cat.get(16),null);assert.throws(()=>updateNames({}, {english:'C'},new Map([['english',cat]]),16));
});
