import test from 'node:test';
import assert from 'node:assert/strict';
import {originalCharacterFields,stageOriginalCharacter,patchOriginalCharacter,validateOriginalCharacterDrafts} from '../src/character-original-edit.ts';
const raw='\uFEFFcharacters={\r\n AAA_old={name=AAA_old # keep\r\n gender=male corps_commander={skill=2 attack_skill=3 traits={old} hidden={skill=5}} unknown={a=b}}\r\n BBB_old={name=BBB_old}\r\n}';
const path='common/characters/AAA.txt';
test('original character edits preserve unknown roles and exact surrounding source',()=>{
 assert.deepEqual(originalCharacterFields(raw,'AAA_old').map(x=>x.field),['name','gender','corps_commander.skill','corps_commander.attack_skill']);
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
