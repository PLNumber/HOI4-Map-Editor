import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorText,advisorToken,validateAdvisorDrafts,countryLeaderTraitIds} from '../src/character-advisor.ts';
import {characterDraftSource,characterDraftLocalisation,stageCharacterDraft} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const traits=countryLeaderTraitIds(['@cost=10 leader_traits={test_trait={political_power_factor=0.1} ambiguous={}}','leader_traits={AMBIGUOUS={} other={}}']);
const a={slot:'high_command',ledger:'army',cost:100,canBeFired:false,traits:['test_trait']};
test('unique original country leader traits and advisor validation',()=>{assert.deepEqual(traits,['other','test_trait']);assert.match(advisorText('AAA_new',[a]),/idea_token = EDITOR_ADV_AAA_new_high_command/);for(const roles of [[{...a,ledger:undefined}],[{...a,traits:['unknown']}],[a,a],[{...a,cost:1.5}],[{...a,slot:'political_advisor'}]])assert.throws(()=>validateAdvisorDrafts(roles,traits));});
test('multiple roles coexist, generated advisor localisation and immutable draft',()=>{const d={id:'AAA_new',name:'New Person',leaders:[{ideology:'liberal'}],advisors:[a,{slot:'political_advisor',traits:[]}]};const rows=stageCharacterDraft([],[],d.id,d,[{id:'liberal',group:'democratic'}],traits);assert.notEqual(rows[0].advisors[0].traits,a.traits);const rec=parseCharacterSource(characterDraftSource(rows))[0];assert.equal(rec.roles.advisor,2);assert.equal(rec.roles.country_leader,1);assert.ok(characterDraftLocalisation(rows).includes(advisorToken(d.id,a.slot)+':0 "New Person"'));});
