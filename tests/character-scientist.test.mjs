import test from 'node:test';
import assert from 'node:assert/strict';
import {scientistDefinitionIds,scientistText,validateScientist} from '../src/character-scientist.ts';
import {stageCharacterDraft,characterDraftSource} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const catalog={specializations:scientistDefinitionIds(['specialization_air={} specialization_custom={}']),traits:scientistDefinitionIds(['scientist_trait_test={} duplicate={} DUPLICATE={}'])};
const role={skills:[{specialization:'specialization_custom',level:3},{specialization:'specialization_air',level:2}],traits:['scientist_trait_test']};
test('source defined scientist skills, multiple specializations and unique traits',()=>{
 assert.deepEqual(catalog.traits,['scientist_trait_test']);assert.doesNotThrow(()=>validateScientist(role,catalog));assert.match(scientistText(role),/specialization_custom = 3/);
 for(const bad of [{...role,skills:[{specialization:'unknown',level:2}]},{...role,skills:[{specialization:'specialization_air',level:0}]},{...role,traits:['duplicate']},{...role,traits:['scientist_trait_test','scientist_trait_test']}])assert.throws(()=>validateScientist(bad,catalog));
});
test('scientist coexists with independent character, roundtrip and cloned draft',()=>{
 const d={id:'AAA_test',name:'Test Scientist',scientist:role};const rows=stageCharacterDraft([],[],d.id,d,undefined,undefined,undefined,undefined,catalog);assert.notEqual(rows[0].scientist.skills,role.skills);assert.equal(parseCharacterSource(characterDraftSource(rows))[0].roles.scientist,1);
});
