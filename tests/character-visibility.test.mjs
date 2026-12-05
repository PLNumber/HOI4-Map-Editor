import test from 'node:test';
import assert from 'node:assert/strict';
import {focusDefinitionIds} from '../src/focus-catalog.ts';
import {characterDraftSource,stageCharacterDraft} from '../src/character-create.ts';
import {visibilityText} from '../src/character-advisor-rules.ts';
test('focus definitions exclude scalar references and ambiguous identities',()=>{
 const raw='focus_tree={id=tree focus={id=AAA_one prerequisite={focus=AAA_other}} shared_focus=AAA_shared} shared_focus={id=AAA_shared} joint_focus={id=AAA_joint} focus_tree={focus={id=AAA_DUP} focus={id=aaa_dup}}';
 assert.deepEqual(focusDefinitionIds([raw]),['AAA_joint','AAA_one','AAA_shared']);
});
test('military visibility is country scope; scientist visibility uses owner',()=>{
 const d={id:'AAA_person',name:'Test',military:{role:'corps_commander',skill:1,attack_skill:1,defense_skill:1,planning_skill:1,logistics_skill:1,visible:['has_completed_focus AAA_one']},scientist:{skills:[],traits:[],visible:['not_completed_focus AAA_joint']}};
 const next=stageCharacterDraft([],[],d.id,d,undefined,undefined,undefined,undefined,undefined,['AAA_one','AAA_joint']);
 assert.notEqual(next[0].military.visible,d.military.visible);assert.match(characterDraftSource(next).raw,/visible = \{\n    owner = \{\n     NOT = \{ has_completed_focus = AAA_joint \}/);
 assert.throws(()=>stageCharacterDraft([],[],d.id,d,undefined,undefined,undefined,undefined,undefined,['AAA_one']));
 assert.match(visibilityText(['has_completed_focus AAA_one']),/visible = \{\n    has_completed_focus = AAA_one/);
});
