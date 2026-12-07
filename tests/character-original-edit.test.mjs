import test from 'node:test';
import assert from 'node:assert/strict';
import {originalCharacterFields,stageOriginalCharacter,patchOriginalCharacter,validateOriginalCharacterDrafts} from '../src/character-original-edit.ts';
const raw='\uFEFFcharacters={\r\n AAA_old={name=AAA_old # keep\r\n gender=male corps_commander={skill=2 attack_skill=3 traits={old} hidden={skill=5}} unknown={a=b}}\r\n BBB_old={name=BBB_old}\r\n}';
const path='common/characters/AAA.txt';
test('original character edits preserve unknown roles and exact surrounding source',()=>{
 assert.deepEqual(originalCharacterFields(raw,'AAA_old').filter(x=>!x.field.startsWith('role.')).map(x=>x.field),['name','gender','corps_commander.skill','corps_commander.attack_skill','corps_commander.traits']);
 let d=stageOriginalCharacter([],path,raw,{id:'AAA_old',field:'name',value:'New Name'},'AAA_old','name');
 d=stageOriginalCharacter(d,path,raw,{id:'AAA_old',field:'corps_commander.skill',value:'7'},'AAA_old','corps_commander.skill');
 assert.equal(d[0].modified,raw.replace('name=AAA_old','name=EDITOR_EXISTING_CHARACTER_AAA_old').replace('skill=2','skill=7'));validateOriginalCharacterDrafts(d);
 d=stageOriginalCharacter(d,path,raw,null,'AAA_old','name');assert.equal(d[0].modified,raw.replace('skill=2','skill=7'));
 assert.deepEqual(stageOriginalCharacter(d,path,raw,null,'AAA_old','corps_commander.skill'),[]);
});
test('unsupported repeated, absent, invalid fields and stale source rejected',()=>{
 assert.throws(()=>patchOriginalCharacter(raw,[{id:'AAA_old',field:'navy_leader.skill',value:'4'}]));
 assert.throws(()=>patchOriginalCharacter(raw,[{id:'AAA_old',field:'corps_commander.skill',value:'11'}]));
 assert.throws(()=>patchOriginalCharacter(raw.replace('skill=2','skill=2 skill=3'),[{id:'AAA_old',field:'corps_commander.skill',value:'7'}]));
 assert.throws(()=>patchOriginalCharacter(raw,[{id:'AAA_old',field:'name',value:'Bad "quote"'}]));
 const d=stageOriginalCharacter([],path,raw,{id:'AAA_old',field:'gender',value:'female'},'AAA_old','gender');
 assert.throws(()=>stageOriginalCharacter(d,path,raw+' ',null,'AAA_old','gender'));
});

import {encodeFlagTga} from '../src/country-flags.ts';
test('original portrait replacement preserves other shared references and restores exact source',()=>{
 const raw='characters={AAA_old={portraits={army={small=GFX_shared # keep\n large="gfx/leaders/shared.dds"}}} BBB_old={portraits={army={small=GFX_shared}}}}';
 const bytes=Array.from(encodeFlagTga({width:65,height:67,rgba:new Uint8Array(65*67*4)})),field='portraits.army.small';
 const next=stageOriginalCharacter([],path,raw,{id:'AAA_old',field,value:'',bytes},'AAA_old',field);
 assert.equal(next[0].modified,raw.replace('small=GFX_shared','small="gfx/leaders/editor_characters/aaa_old_army_small.tga"'));
 bytes[2]=10;validateOriginalCharacterDrafts(next);assert.deepEqual(stageOriginalCharacter(next,path,raw,null,'AAA_old',field),[]);
});

test('original unique role trait lists replace and clear without modifying other role content',()=>{
 const change={id:'AAA_old',field:'corps_commander.traits',value:'new_trait other_trait'};
 const result=patchOriginalCharacter(raw,[change]);assert.equal(result,raw.replace('traits={old}','traits={ new_trait other_trait }'));
 assert.equal(patchOriginalCharacter(raw,[{...change,value:''}]),raw.replace('traits={old}','traits={ }'));
 assert.throws(()=>patchOriginalCharacter(raw.replace('traits={old}','traits={old # keep\n}'),[change]));
 assert.throws(()=>patchOriginalCharacter(raw.replace('traits={old}','traits={old} traits={old}'),[change]));
 assert.throws(()=>patchOriginalCharacter(raw,[{...change,value:'one ONE'}]));
 assert.throws(()=>patchOriginalCharacter(raw,[{...change,value:'one }'}]));
});

test('repeat advisor and leader traits selected by stable native identity',()=>{
 const source='characters={AAA_old={advisor={idea_token=one traits={a}} advisor={idea_token=two traits={b}} country_leader={ideology=first traits={c}} country_leader={ideology=second traits={d}}}}';
 assert.ok(originalCharacterFields(source,'AAA_old').some(f=>f.field==='advisor@two.traits'));
 const change={id:'AAA_old',field:'advisor@two.traits',value:'new'};
 assert.equal(patchOriginalCharacter(source,[change]),source.replace('traits={b}','traits={ new }'));
 assert.throws(()=>patchOriginalCharacter(source.replace('idea_token=one','idea_token=TWO'),[change]));
});
test('bounded role lifecycle insertion, removal and conflicts',()=>{
 const source='characters={AAA_old={name=AAA_old}}';
 const add={id:'AAA_old',field:'role.corps_commander',value:'add 3 2 2 1 1'};
 assert.match(patchOriginalCharacter(source,[add]),/corps_commander = \{ skill = 3 attack_skill = 2 defense_skill = 2 planning_skill = 1 logistics_skill = 1 \}/);
 const removal={id:'AAA_old',field:'role.corps_commander',value:'remove'};
 assert.equal(patchOriginalCharacter('characters={AAA_old={corps_commander={skill=2} name=AAA_old}}',[removal]),'characters={AAA_old={ name=AAA_old}}');
 assert.throws(()=>patchOriginalCharacter(raw,[removal])); // nested unsupported fields
 assert.throws(()=>patchOriginalCharacter(source,[add,{...add,field:'role.navy_leader'}]));
 assert.throws(()=>patchOriginalCharacter(source,[add,{id:'AAA_old',field:'corps_commander.skill',value:'4'}]));
});

test('original political role lifecycle preserves other fields',()=>{
 const source='characters={AAA_old={name=AAA_old}}';
 const leader={id:'AAA_old',field:'role.country_leader',value:'add democratic_subtype'};
 const advisor={id:'AAA_old',field:'role.advisor',value:'add political_advisor none Test Advisor'};
 const modified=patchOriginalCharacter(source,[leader,advisor]);assert.match(modified,/country_leader = \{ ideology = democratic_subtype \}/);assert.match(modified,/idea_token = EDITOR_ORIGINAL_ADV_AAA_old_political_advisor/);
 assert.equal(patchOriginalCharacter('characters={AAA_old={country_leader={ideology=test} name=AAA_old}}',[{...leader,value:'remove'}]),'characters={AAA_old={ name=AAA_old}}');
 assert.throws(()=>patchOriginalCharacter('characters={AAA_old={country_leader={ideology=test visible={always=yes}}}}',[{...leader,value:'remove'}]));
 assert.throws(()=>patchOriginalCharacter(source,[{...advisor,value:'add political_advisor none Bad "Name"'}]));
});

import {stageOriginalPortraitBatch} from '../src/character-original-edit.ts';
test('original portrait batch is atomic and preserves existing shared source references',()=>{const source='characters={AAA_old={portraits={army={small=GFX_shared large=GFX_big}}} BBB_old={portraits={army={small=GFX_shared}}}}';const changes=[[65,67,'small'],[156,210,'large']].map(([width,height,size])=>({id:'AAA_old',field:'portraits.army.'+size,value:'',bytes:Array.from(encodeFlagTga({width,height,rgba:new Uint8Array(width*height*4)}))}));const before=[];const next=stageOriginalPortraitBatch(before,path,source,'AAA_old',changes);assert.equal(next[0].changes.length,2);assert.match(next[0].modified,/BBB_old=\{portraits=\{army=\{small=GFX_shared/);assert.throws(()=>stageOriginalPortraitBatch(before,path,source,'AAA_old',[changes[0],changes[0]]));assert.throws(()=>stageOriginalPortraitBatch(before,path,source,'AAA_old',[changes[0],{...changes[1],bytes:[1]}]));assert.deepEqual(before,[]);});
