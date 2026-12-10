import test from 'node:test';
import assert from 'node:assert/strict';
import {focusRelationSlots,previewFocusRelation} from '../src/focus-relations.ts';
const raw='\uFEFF# keep\r\nfocus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a # OR\r\n focus=b} prerequisite={focus=c} mutually_exclusive={focus=e}} focus={id=e} focus={id=f}}';
test('replace one exact reference without changing grouped semantics or surrounding source',()=>{assert.equal(focusRelationSlots(raw,'t','d').slots.length,4);const next=previewFocusRelation(raw,'t','d','prerequisite',0,1,'f');assert.equal(next,raw.replace('focus=b}','focus=f}'));assert.equal(previewFocusRelation(raw,'t','d','mutually_exclusive',0,0,'f'),raw.replace('focus=e}','focus=f}'));});
test('reject self, duplicate, direct contradiction, external and cyclic prerequisites',()=>{for(const id of ['d','a','e','missing'])assert.throws(()=>previewFocusRelation(raw,'t','d','prerequisite',0,1,id));assert.throws(()=>previewFocusRelation(raw.replace('focus={id=f}','focus={id=f prerequisite={focus=d}}'),'t','d','prerequisite',0,1,'f'));assert.throws(()=>focusRelationSlots(raw.replace('focus=e}','focus=external}'),'t','d'));});

import {stageContentChange} from '../src/content-draft.ts';
test('typed relation staging and restoration preserves AND/OR groups',()=>{const path='common/national_focus/t.txt',c={kind:'focus',container:'t',id:'d',field:'relation.prerequisite.0.1',value:'f'};const d=stageContentChange([],path,raw,c);assert.equal(d[0].modified,raw.replace('focus=b}','focus=f}'));assert.deepEqual(stageContentChange(d,path,raw,c,true),[]);assert.throws(()=>stageContentChange([],path,raw,{...c,field:'relation.prerequisite.00.1'}));assert.throws(()=>stageContentChange([],path,raw,{...c,value:'d'}));});

import {structuralFocusRelation} from '../src/focus-relations.ts';
test('structural relations add independent groups and delete a unique member without rewriting comments',()=>{const next=structuralFocusRelation(raw,'t','d','prerequisite','f','add');assert.ok(next.includes('prerequisite = { focus = f }'));assert.equal(structuralFocusRelation(raw,'t','d','prerequisite','b','remove'),raw.replace('focus=b}','}'));assert.throws(()=>structuralFocusRelation(raw,'t','d','prerequisite','a','add'));const path='common/national_focus/t.txt',c={kind:'focus',container:'t',id:'d',field:'relation_structure.prerequisite.f',value:'add'};const d=stageContentChange([],path,raw,c);assert.equal(d[0].modified,next);assert.deepEqual(stageContentChange(d,path,raw,c,true),[]);assert.throws(()=>stageContentChange(d,path,raw,{...c,field:'relation.prerequisite.0.1',value:'f'}));});

test('add OR alternative extends a unique existing block without turning AND into OR',()=>{
 const raw='focus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a} prerequisite={focus=b}}}';
 const next=structuralFocusRelation(raw,'t','d','prerequisite','c','add_or:a');
 assert.equal(next,raw.replace('prerequisite={focus=a}','prerequisite={focus=a focus = c }'));
 assert.throws(()=>structuralFocusRelation(raw,'t','d','prerequisite','b','add_or:a'));
 assert.throws(()=>structuralFocusRelation(raw,'t','d','prerequisite','c','add_or:missing'));
 assert.throws(()=>structuralFocusRelation(raw,'t','d','mutually_exclusive','c','add_or:a'));
 assert.throws(()=>structuralFocusRelation(raw.replace('prerequisite={focus=b}','prerequisite={focus=a}'),'t','d','prerequisite','c','add_or:a'));
});

test('literal direct shared imports can be selected and replayed locally; native source preflight is required',()=>{
 const tree='focus_tree={id=t shared_focus=s focus={id=a} focus={id=b prerequisite={focus=s}}}';
 assert.deepEqual(focusRelationSlots(tree,'t','a').targets,['b','s']);
 assert.ok(structuralFocusRelation(tree,'t','a','prerequisite','s','add').includes('prerequisite = { focus = s }'));
 assert.throws(()=>structuralFocusRelation(tree,'t','a','prerequisite','missing','add'));
 assert.deepEqual(focusRelationSlots(tree.replace('shared_focus=s','joint_focus=s'),'t','a').targets,['b','s']);
 assert.throws(()=>focusRelationSlots(tree.replace('shared_focus=s','shared_focus=s shared_focus=S'),'t','a'));
 assert.throws(()=>focusRelationSlots(tree.replace('focus=s}','focus=descendant}'),'t','a'));
});

test('staging OR alternative accepts a long valid anchor identity',()=>{
 const anchor='TAG_'+ 'a'.repeat(80),raw='focus_tree={id=t focus={id='+anchor+'} focus={id=b} focus={id=c prerequisite={focus='+anchor+'}}}';
 const change={kind:'focus',container:'t',id:'c',field:'relation_structure.prerequisite.b',value:'add_or:'+anchor};
 const next=stageContentChange([],'common/national_focus/t.txt',raw,change);
 assert.equal(next[0].modified,raw.replace('prerequisite={focus='+anchor+'}','prerequisite={focus='+anchor+' focus = b }'));
});

test('external descendant candidates are source-scoped in UI and provisional in offline replay',()=>{
 const tree='focus_tree={id=t shared_focus=s joint_focus=j focus={id=a prerequisite={focus=d}} focus={id=b}}';
 assert.throws(()=>focusRelationSlots(tree,'t','a'));
 assert.deepEqual(focusRelationSlots(tree,'t','a',['d']).targets,['b','s','j','d']);
 assert.throws(()=>structuralFocusRelation(tree,'t','b','prerequisite','unknown','add',['d']));
 const c={kind:'focus',container:'t',id:'b',field:'relation_structure.prerequisite.d',value:'add'};
 assert.ok(stageContentChange([],'common/national_focus/t.txt',tree,c)[0].modified.includes('prerequisite = { focus = d }'));
 assert.throws(()=>stageContentChange([],'common/national_focus/t.txt','focus_tree={id=t focus={id=b}}',c));
});
