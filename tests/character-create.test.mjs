import test from 'node:test';
import assert from 'node:assert/strict';
import {characterDraftSource,characterDraftLocalisation,stageCharacterDraft,validateCharacterDrafts} from '../src/character-create.ts';
import {parseCharacterSource} from '../src/character-catalog.ts';
const d={id:'AAA_new',name:'New Person'};
test('independent character definition and English localisation round-trip',()=>{const src=characterDraftSource([d]);const rows=parseCharacterSource(src);assert.equal(rows[0].id,d.id);assert.equal(rows[0].name,'EDITOR_CHARACTER_AAA_new');assert.equal(rows[0].origin,'draft');assert.equal(rows[0].roles.country_leader,0);assert.equal(characterDraftLocalisation([d]),'\uFEFFl_english:\n EDITOR_CHARACTER_AAA_new:0 "New Person"\n');});
test('name edits, removal, invalid and case-insensitive collision',()=>{const a=stageCharacterDraft(['AAA_old'],[],d.id,d);assert.equal(stageCharacterDraft(['AAA_old'],a,d.id,{...d,name:'Renamed'})[0].name,'Renamed');assert.deepEqual(stageCharacterDraft([],a,d.id,null),[]);assert.throws(()=>validateCharacterDrafts(['aaa_NEW'],a));assert.throws(()=>validateCharacterDrafts([], [{...d,name:'Bad "quote"'}]));assert.throws(()=>stageCharacterDraft([],a,d.id,{...d,id:'BBB_new'}));});
