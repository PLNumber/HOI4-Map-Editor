import test from 'node:test';
import assert from 'node:assert/strict';
import {advisorRulesText,validateAdvisorRules} from '../src/character-advisor-rules.ts';
import {stageCharacterDraft,characterDraftSource} from '../src/character-create.ts';
const rules={allowed:true,visible:['has_country_flag editor_unlocked'],available:['not_global_flag editor_blocked','always yes'],aiFactor:'1.500'};
test('advisor conditions are emitted in correct distinct blocks and cloned',()=>{
 const role={slot:'political_advisor',traits:[],rules};
 const d={id:'AAA_person',name:'Test Person',advisors:[role]};
 const rows=stageCharacterDraft([],[],d.id,d);
 assert.notEqual(rows[0].advisors[0].rules.visible,rules.visible);
 const raw=characterDraftSource(rows).raw;
 assert.match(raw,/allowed = \{ always = yes \}/);assert.match(raw,/visible = \{\n    has_country_flag = editor_unlocked/);
 assert.match(raw,/available = \{\n    NOT = \{ has_global_flag = editor_blocked \}/);assert.match(raw,/ai_will_do = \{ factor = 1.500 \}/);
});
test('condition grammar rejects script injection, duplicates and unsupported fields',()=>{
 for(const bad of [{...rules,visible:['has_country_flag x }']},{...rules,available:['always yes','always yes']},{...rules,aiFactor:'1e4'},{...rules,aiFactor:'-1'},{...rules,visible:['has_completed_focus FOO']},{...rules,unknown:true}])assert.throws(()=>validateAdvisorRules(bad));
 assert.equal(advisorRulesText(undefined),'');
});
