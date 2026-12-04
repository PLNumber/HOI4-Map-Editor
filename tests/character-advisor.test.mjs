import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorText,advisorToken,validateAdvisorDrafts,countryLeaderTraitIds} from '../src/character-advisor.ts';
import {characterDraftSource,characterDraftLocalisation,stageCharacterDraft} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const traits=countryLeaderTraitIds(['@cost=10 leader_traits={test_trait={political_power_factor=0.1} ambiguous={}}','leader_traits={AMBIGUOUS={} other={}}']);
const a={slot:'high_command',ledger:'army',cost:100,canBeFired:false,traits:['test_trait']};
test('unique original country leader traits and advisor validation',()=>{assert.deepEqual(traits,['other','test_trait']);assert.match(advisorText('AAA_new',[a]),/idea_token = EDITOR_ADV_AAA_new_high_command/);for(const roles of [[{...a,ledger:undefined}],[{...a,traits:['unknown']}],[a,a],[{...a,cost:1.5}],[{...a,slot:'political_advisor'}]])assert.throws(()=>validateAdvisorDrafts(roles,traits));});
test('multiple roles coexist, generated advisor localisation and immutable draft',()=>{const d={id:'AAA_new',name:'New Person',leaders:[{ideology:'liberal'}],advisors:[a,{slot:'political_advisor',traits:[]}]};const rows=stageCharacterDraft([],[],d.id,d,[{id:'liberal',group:'democratic'}],traits);assert.notEqual(rows[0].advisors[0].traits,a.traits);const rec=parseCharacterSource(characterDraftSource(rows))[0];assert.equal(rec.roles.advisor,2);assert.equal(rec.roles.country_leader,1);assert.ok(characterDraftLocalisation(rows).includes(advisorToken(d.id,a.slot)+':0 "New Person"'));});

import {advisorSlotCatalog} from '../src/character-advisor.ts';
test('custom character slots are source-driven; repeated capacity is not ambiguity',()=>{
 const slots=advisorSlotCatalog(['idea_categories={cabinet={character_slot=foreign_minister character_slot=foreign_minister slot=trade_laws ledger=civilian} staff={character_slot=custom_command ledger=invalid}} slot_ledgers={foreign_minister=civilian}']);
 assert.deepEqual(slots,[{id:'custom_command',category:'staff',capacity:1,requiresLedger:true},{id:'foreign_minister',category:'cabinet',capacity:2,requiresLedger:false}]);
 const custom={slot:'foreign_minister',traits:[]};assert.doesNotThrow(()=>validateAdvisorDrafts([custom],[],slots));assert.match(advisorText('AAA_new',[custom]),/slot = foreign_minister/);
 assert.throws(()=>validateAdvisorDrafts([{...custom,slot:'trade_laws'}],[],slots));assert.throws(()=>validateAdvisorDrafts([{...custom,slot:'custom_command'}],[],slots));assert.doesNotThrow(()=>validateAdvisorDrafts([{...custom,slot:'custom_command',ledger:'army'}],[],slots));
 assert.deepEqual(advisorSlotCatalog(['idea_categories={one={character_slot=custom} two={character_slot=custom}}']),[]);
});
