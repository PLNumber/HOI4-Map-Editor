import test from 'node:test';
import assert from 'node:assert/strict';
import {militaryRoleText,validateMilitaryDraft,militarySkillKeys} from '../src/character-military.ts';
import {characterDraftSource,stageCharacterDraft} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const land={role:'corps_commander',skill:3,attack_skill:4,defense_skill:2,planning_skill:3,logistics_skill:2};
const navy={role:'navy_leader',skill:4,attack_skill:3,defense_skill:2,maneuvering_skill:5,coordination_skill:4};
test('branch-specific military skills and one optional role',()=>{assert.equal(militarySkillKeys('field_marshal').length,5);assert.match(militaryRoleText(land),/planning_skill = 3/);assert.doesNotMatch(militaryRoleText(land),/coordination_skill/);assert.match(militaryRoleText(navy),/coordination_skill = 4/);assert.doesNotMatch(militaryRoleText(navy),/planning_skill/);assert.equal(militaryRoleText(undefined),'');for(const d of [{...navy,planning_skill:1},{...land,skill:0},{...land,skill:11},{...land,skill:1.5},{...land,skill:'3'},{...land,role:'invalid'}])assert.throws(()=>validateMilitaryDraft(d));});
test('military and political roles coexist and staged data is copied',()=>{const d={id:'AAA_new',name:'New Person',leaders:[{ideology:'liberal'}],military:land};const a=stageCharacterDraft([],[],d.id,d,[{id:'liberal',group:'democratic'}]);assert.notEqual(a[0].military,d.military);const row=parseCharacterSource(characterDraftSource(a))[0];assert.equal(row.roles.country_leader,1);assert.equal(row.roles.corps_commander,1);const b=stageCharacterDraft([],a,d.id,{...d,military:navy},[{id:'liberal',group:'democratic'}]);assert.equal(parseCharacterSource(characterDraftSource(b))[0].roles.navy_leader,1);});
