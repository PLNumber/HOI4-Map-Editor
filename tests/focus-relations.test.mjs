import test from 'node:test';
import assert from 'node:assert/strict';
import {focusRelationSlots,previewFocusRelation} from '../src/focus-relations.ts';
const raw='\uFEFF# keep\r\nfocus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a # OR\r\n focus=b} prerequisite={focus=c} mutually_exclusive={focus=e}} focus={id=e} focus={id=f}}';
test('replace one exact reference without changing grouped semantics or surrounding source',()=>{assert.equal(focusRelationSlots(raw,'t','d').slots.length,4);const next=previewFocusRelation(raw,'t','d','prerequisite',0,1,'f');assert.equal(next,raw.replace('focus=b}','focus=f}'));assert.equal(previewFocusRelation(raw,'t','d','mutually_exclusive',0,0,'f'),raw.replace('focus=e}','focus=f}'));});
test('reject self, duplicate, direct contradiction, external and cyclic prerequisites',()=>{for(const id of ['d','a','e','missing'])assert.throws(()=>previewFocusRelation(raw,'t','d','prerequisite',0,1,id));assert.throws(()=>previewFocusRelation(raw.replace('focus={id=f}','focus={id=f prerequisite={focus=d}}'),'t','d','prerequisite',0,1,'f'));assert.throws(()=>focusRelationSlots(raw.replace('focus=e}','focus=external}'),'t','d'));});

import {stageContentChange} from '../src/content-draft.ts';
test('typed relation staging and restoration preserves AND/OR groups',()=>{const path='common/national_focus/t.txt',c={kind:'focus',container:'t',id:'d',field:'relation.prerequisite.0.1',value:'f'};const d=stageContentChange([],path,raw,c);assert.equal(d[0].modified,raw.replace('focus=b}','focus=f}'));assert.deepEqual(stageContentChange(d,path,raw,c,true),[]);assert.throws(()=>stageContentChange([],path,raw,{...c,field:'relation.prerequisite.00.1'}));assert.throws(()=>stageContentChange([],path,raw,{...c,value:'d'}));});
