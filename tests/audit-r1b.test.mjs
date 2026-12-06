import test from 'node:test';
import assert from 'node:assert/strict';
import {countryLeaderTraitIds,validateAdvisorDrafts} from '../src/character-advisor.ts';
import {validateCountryTraitRefs,validateCountryTraits} from '../src/country-trait-create.ts';
import {parseUnitTraitSource,parseUnitTraitCatalogFile} from '../src/unit-trait-create.ts';
test('audit: source trait hyphens are accepted without expanding new trait IDs',()=>{
 const ids=countryLeaderTraitIds(['leader_traits = { SYN_test-trait = {} }']);
 assert.deepEqual(ids,['SYN_test-trait']);
 validateCountryTraitRefs(ids,ids);
 validateAdvisorDrafts([{slot:'political_advisor',traits:ids}],ids);
 assert.throws(()=>validateCountryTraitRefs(['unknown-trait'],ids));
 assert.throws(()=>validateCountryTraits([],[{id:'new-trait',name:'Test',description:'Test',modifiers:[]}]));
 assert.deepEqual(countryLeaderTraitIds(['leader_traits={ a-b={} A-B={} }']),[]);
});
test('audit: known ability tables are distinct from unit traits',()=>{
 const path='common/unit_leader/00_attack_skills.txt';
 const raw='attack_skill = { level = 1 }';
 assert.deepEqual(parseUnitTraitCatalogFile(path,raw),[]);
 assert.throws(()=>parseUnitTraitSource(path,raw));
 assert.throws(()=>parseUnitTraitCatalogFile('common/unit_leader/unknown.txt',raw));
 assert.throws(()=>parseUnitTraitCatalogFile(path,'attack_skill = {'));
 assert.throws(()=>parseUnitTraitCatalogFile(path,'leader_traits = no'));
 assert.equal(parseUnitTraitCatalogFile(path,'leader_traits = { synthetic = { type = land } }')[0].id,'synthetic');
});
