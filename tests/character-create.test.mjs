import test from 'node:test';
import assert from 'node:assert/strict';
import {characterDraftSource,characterDraftLocalisation,stageCharacterDraft,validateCharacterDrafts} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const d={id:'AAA_new',name:'New Person'};
test('independent character definition and English localisation round-trip',()=>{const src=characterDraftSource([d]);const rows=parseCharacterSource(src);assert.equal(rows[0].id,d.id);assert.equal(rows[0].name,'EDITOR_CHARACTER_AAA_new');assert.equal(rows[0].origin,'draft');assert.equal(rows[0].roles.country_leader,0);assert.equal(characterDraftLocalisation([d]),'\uFEFFl_english:\n EDITOR_CHARACTER_AAA_new:0 "New Person"\n');});
test('name edits, removal, invalid and case-insensitive collision',()=>{const a=stageCharacterDraft(['AAA_old'],[],d.id,d);assert.equal(stageCharacterDraft(['AAA_old'],a,d.id,{...d,name:'Renamed'})[0].name,'Renamed');assert.deepEqual(stageCharacterDraft([],a,d.id,null),[]);assert.throws(()=>validateCharacterDrafts(['aaa_NEW'],a));assert.throws(()=>validateCharacterDrafts([], [{...d,name:'Bad "quote"'}]));assert.throws(()=>stageCharacterDraft([],a,d.id,{...d,id:'BBB_new'}));});

import {characterRuntimeEvent,validateCharacterRuntime,validateRuntimeInitialAssignments} from '../src/character-runtime.ts';
test('runtime transfer and dynamic recipient generate triggered-only country events',()=>{
 const a={kind:'transfer',from:'AAA',target:'BBB'};
 const t=characterRuntimeEvent('AAA_new',a);assert.ok(t.includes('id = editor_char_aaa_new.1'));assert.ok(t.includes('is_triggered_only = yes'));assert.ok(t.includes('set_nationality = { target_country = BBB character = AAA_new }'));
 const b={kind:'recipient',from:'AAA',target:''};assert.ok(characterRuntimeEvent('AAA_new',b).includes('target_country = ROOT'));
 assert.throws(()=>validateCharacterRuntime('AAA_new',{...a,target:'D01'}));
 assert.throws(()=>validateCharacterRuntime('AAA_new',a,['AAA']));
 assert.throws(()=>validateCharacterRuntime('AAA_new',{...a,target:'AAA'}));
});
test('civil war uses breakaway scope and explicit bounded size',()=>{
 const r={kind:'civil_war',from:'AAA',target:'neutrality',size:5};
 assert.ok(characterRuntimeEvent('AAA_new',r).includes('size = 0.05 keep_all_characters = yes PREV = { AAA_new = { set_nationality = PREV.PREV } }'));
 assert.throws(()=>validateCharacterRuntime('AAA_new',{...r,size:100}));
 assert.throws(()=>validateCharacterRuntime('AAA_new',r,['AAA'],['democratic']));
 const next=stageCharacterDraft([],[],'AAA_new',{...d,runtime:r});r.size=20;assert.equal(next[0].runtime.size,5);
});
test('runtime requires a unique matching initial country',()=>{
 const draft={id:'AAA_new',runtime:{kind:'recipient',from:'AAA',target:''}};
 const refs=[{tag:'AAA',changes:[{kind:'recruit_character',key:draft.id,enabled:true}]}];
 assert.doesNotThrow(()=>validateRuntimeInitialAssignments([draft],refs));
 assert.throws(()=>validateRuntimeInitialAssignments([draft],[]));
 assert.throws(()=>validateRuntimeInitialAssignments([draft],[{...refs[0],tag:'BBB'}]));
});

import {referenceDraft,referenceCatalog,validateIndependentRecruitments} from '../src/country-initial-refs.ts';
test('all character roles, traits, initial assignment and runtime event compose',()=>{
 const all={...d,leaders:[{ideology:'test_neutral',traits:['test_country_trait']}],military:{role:'corps_commander',skill:3,attack_skill:2,defense_skill:2,planning_skill:2,logistics_skill:2,traits:['test_unit_trait']},advisors:[{slot:'political_advisor',cost:100,canBeFired:true,traits:['test_country_trait']}],runtime:{kind:'transfer',from:'AAA',target:'BBB'}};
 const types=[{id:'test_neutral',group:'neutrality'}],traits=['test_country_trait'],units=[{id:'test_unit_trait',types:['land'],origin:'draft',path:'common/unit_leader/test.txt',kind:'personality_trait'}];
 const drafts=stageCharacterDraft([],[],all.id,all,types,traits,units);
 const src=characterDraftSource(drafts),row=parseCharacterSource(src)[0];
 assert.equal(row.roles.country_leader,1);assert.equal(row.roles.corps_commander,1);assert.equal(row.roles.advisor,1);
 assert.ok(row.raw.includes('traits = { test_unit_trait }'));assert.ok(characterDraftLocalisation(drafts).includes('EDITOR_ADV_AAA_new_political_advisor'));
 const raw='capital=1\nset_politics={ruling_party=neutrality}',path='history/countries/AAA - Editor.txt';
 const ref=referenceDraft('AAA',path,raw,raw,undefined,{kind:'recruit_character',key:all.id,enabled:true},referenceCatalog([src.raw],'recruit_character'));
 validateIndependentRecruitments(drafts,[ref]);validateRuntimeInitialAssignments(drafts,[ref]);
 assert.ok(ref.modified.indexOf('recruit_character')<ref.modified.indexOf('set_politics'));assert.ok(characterRuntimeEvent(all.id,all.runtime).includes('target_country = BBB'));
 assert.throws(()=>validateCharacterDrafts([],drafts,types,[],units));assert.throws(()=>validateCharacterDrafts([],drafts,types,traits,[]));assert.throws(()=>validateIndependentRecruitments([],[ref],drafts));
 assert.throws(()=>validateRuntimeInitialAssignments(drafts,[{...ref,changes:[...ref.changes,...ref.changes]}]));
});

import {encodeFlagTga} from '../src/country-flags.ts';
import {characterPortraitText,validateCharacterPortraits} from '../src/character-portraits.ts';
test('custom portrait slots export deterministic paths and deep-copy image bytes',()=>{
 const bytes=Array.from(encodeFlagTga({width:65,height:67,rgba:new Uint8Array(65*67*4)})),p={category:'army',size:'small',bytes};
 const drafts=stageCharacterDraft([],[],d.id,{...d,portraits:[p]});
 assert.ok(characterDraftSource(drafts).raw.includes('gfx/leaders/editor_characters/aaa_new_army_small.tga'));
 assert.ok(characterPortraitText(d.id,[p]).includes('army = {'));
 assert.throws(()=>validateCharacterPortraits(d.id,[p,p]));assert.throws(()=>validateCharacterPortraits(d.id,[{...p,size:'large'}]));
 bytes[2]=10;assert.equal(drafts[0].portraits[0].bytes[2],2);
});
