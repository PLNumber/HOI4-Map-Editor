import test from 'node:test';
import assert from 'node:assert/strict';
import {checkpointSummary} from '../src/checkpoint-preview.ts';
function fixture(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
test('checkpoint preview counts payload records without displaying raw scripts',()=>{const data=fixture();data.changes=[{raw:'private script'}];data.countryFlags=[{}];data.originalCharacterDrafts=[{},{}];data.advisorCategory={};assert.deepEqual(checkpointSummary(JSON.stringify(data)),[{domain:'Map',count:1},{domain:'Countries',count:1},{domain:'Ideologies',count:0},{domain:'Characters',count:2},{domain:'Traits',count:1}]);delete data.countryFlags;assert.throws(()=>checkpointSummary(JSON.stringify(data)));assert.throws(()=>checkpointSummary('[]'));});

test('checkpoint preview counts shared script drafts independently of other domains',()=>{
 const data=fixture();data.sharedScriptEdits=[{kind:'create',request:{domain:'scripted_triggers',id:'test_new',raw:'test_new = { always = yes }'}}];
 assert.deepEqual(checkpointSummary(JSON.stringify(data)).at(-1),{domain:'Shared scripts',count:1});
 data.sharedScriptEdits[0].request.raw='wrong = {}';assert.throws(()=>checkpointSummary(JSON.stringify(data)));
});
