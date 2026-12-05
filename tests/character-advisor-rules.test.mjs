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

test('OR groups and lifecycle effects preserve explicit scope and order',()=>{
 const d={visible:['any: has_country_flag unlock | not_global_flag blocked'],available:['always yes'],onAdd:['set_country_flag hired','set_character_flag hired','set_global_flag hired'],onRemove:['clr_country_flag hired']};
 const raw=advisorRulesText(d);assert.match(raw,/OR = \{ has_country_flag = unlock NOT = \{ has_global_flag = blocked \} \}/);
 assert.match(raw,/on_add = \{\n    owner = \{ set_country_flag = hired \}\n    set_character_flag = hired\n    set_global_flag = hired/);
 assert.match(raw,/on_remove = \{\n    owner = \{ clr_country_flag = hired \}/);
 for(const bad of [{...d,visible:['any: always yes']},{...d,visible:['any: always yes | always yes']},{...d,onAdd:['set_country_flag bad }']},{...d,onRemove:['add_ideas X']}])assert.throws(()=>validateAdvisorRules(bad));
 const role={slot:'political_advisor',traits:[],rules:d};const draft={id:'AAA_person',name:'Test Person',advisors:[role]};const rows=stageCharacterDraft([],[],draft.id,draft);assert.notEqual(rows[0].advisors[0].rules.onAdd,d.onAdd);
});
