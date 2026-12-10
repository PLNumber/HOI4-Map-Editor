import test from 'node:test';
import assert from 'node:assert/strict';
import {compositeCheckpoint} from '../src/checkpoint-composite.ts';
import {SessionJournal} from '../src/edit-transaction.ts';
function payload(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
test('composite partitions all supported domains without dropping or duplicating shared references',()=>{const p=payload();p.ideologyDrafts=[{id:'i'}];p.countryTraitDrafts=[{id:'t'}];p.changes=[{new_file:false,deleted:false}];p.countryPolitics=[{tag:'AAA'}];p.characterDrafts=[{id:'c'}];p.countryReferences=[{tag:'AAA'}];const slices=compositeCheckpoint(JSON.stringify(p));assert.deepEqual(slices.map(s=>s.kind),['ideology','traits','map','country','characters']);for(const [k,v] of Object.entries(p))if(Array.isArray(v)&&v.length)assert.equal(slices.filter(s=>JSON.parse(s.raw)[k].length).length,1);});
test('isolated creation remains on existing path; independent state rows are partitioned exactly',()=>{const p=payload();p.newCountry=[{request:{tag:'NEW',capital:1,stateSource:'history/states/1.txt',stateOriginal:'state={id=1}',owner:'AAA'}}];p.changes=[{state_id:1,new_file:false,deleted:false}];assert.equal(compositeCheckpoint(JSON.stringify(p)),undefined);p.ideologyDrafts=[{}];p.changes.push({state_id:2,new_file:false,deleted:false});const slices=compositeCheckpoint(JSON.stringify(p));assert.deepEqual(slices.map(s=>s.kind),['new-country','ideology','map']);assert.deepEqual(JSON.parse(slices[0].raw).changes.map(r=>r.state_id),[1]);assert.deepEqual(JSON.parse(slices[2].raw).changes.map(r=>r.state_id),[2]);});
test('map topology and raster may accompany non-map domains but incompatible operations fail closed',()=>{const p=payload();p.countryNames=[{}];p.pixelChanges=[{}];assert.deepEqual(compositeCheckpoint(JSON.stringify(p)).map(s=>s.kind),['map','country']);p.transportChanges=[{}];assert.throws(()=>compositeCheckpoint(JSON.stringify(p)));p.transportChanges=[];p.pixelChanges=[];p.newProvince={};p.changes=[{}];p.regionChanges=[{}];assert.deepEqual(compositeCheckpoint(JSON.stringify(p)).map(s=>s.kind),['map','country']);p.countryChanges=[{}];assert.throws(()=>compositeCheckpoint(JSON.stringify(p)));});
test('group undo/redo and failed commit roll back in dependency order',()=>{const journal=new SessionJournal(),state=new Map();const edit=(id,value)=>journal.commit([{id,before:state.get(id),after:value}],rows=>{for(const r of rows){assert.equal(state.get(r.id),r.before);if(r.after===undefined)state.delete(r.id);else state.set(r.id,r.after);}});journal.group(()=>{edit(1,'ideology');edit(2,'character');});assert.equal(state.size,2);assert.equal(journal.undo(),true);assert.equal(state.size,0);assert.equal(journal.canUndo,false);assert.equal(journal.redo(),true);assert.equal(state.size,2);assert.throws(()=>journal.group(()=>{edit(3,'trait');throw Error('reject');}));assert.equal(state.has(3),false);assert.equal(journal.undo(),true);assert.equal(state.size,0);});

test('GFX extension splits from legacy domains without changing old payload shape',()=>{const p=payload();const d={name:'GFX_example',texture:'gfx/a.dds',expected:'spriteTypes={}',digest:'a'.repeat(64)};p.gfxEdits=[d];let slices=compositeCheckpoint(JSON.stringify(p));assert.deepEqual(slices.map(s=>s.kind),['gfx']);p.countryNames=[{}];slices=compositeCheckpoint(JSON.stringify(p));assert.deepEqual(slices.map(s=>s.kind),['base','gfx']);assert.equal('gfxEdits' in JSON.parse(slices[0].raw),false);assert.deepEqual(JSON.parse(slices[1].raw).gfxEdits,[d]);p.gfxEdits=[];assert.throws(()=>compositeCheckpoint(JSON.stringify(p)));});

test('multiple GFX edits remain in one restore slice; case-fold duplicates fail',()=>{const p=payload(),a={name:'GFX_first',texture:'gfx/a.dds',expected:'spriteTypes={}',digest:'a'.repeat(64)},b={...a,name:'GFX_second'};p.gfxEdits=[a,b];assert.deepEqual(JSON.parse(compositeCheckpoint(JSON.stringify(p))[0].raw).gfxEdits,[a,b]);p.gfxEdits=[a,{...b,name:'GFX_FIRST'}];assert.throws(()=>compositeCheckpoint(JSON.stringify(p)),/Duplicate/);});

import {stageContentChange} from '../src/content-draft.ts';
import {checkpointSummary} from '../src/checkpoint-preview.ts';
import {verifyCheckpointRoundTrip} from '../src/checkpoint-integrity.ts';
test('content drafts partition with other optional domains and preserve checkpoint round trip',()=>{const p=payload(),raw='focus_tree={id=t focus={id=a cost=5}}';p.contentEdits=stageContentChange([],'common/national_focus/a.txt',raw,{kind:'focus',container:'t',id:'a',field:'cost',value:'7'});assert.deepEqual(compositeCheckpoint(JSON.stringify(p)).map(s=>s.kind),['content']);p.countryNames=[{}];p.gfxEdits=[{name:'GFX_example',texture:'gfx/example.dds',expected:'spriteTypes={}',digest:'a'.repeat(64)}];const slices=compositeCheckpoint(JSON.stringify(p));assert.deepEqual(slices.map(s=>s.kind),['base','gfx','content']);for(const slice of slices)checkpointSummary(slice.raw);assert.equal(checkpointSummary(JSON.stringify(p)).find(r=>r.domain==='Focuses and ideas').count,1);verifyCheckpointRoundTrip(JSON.stringify(p),JSON.stringify(p));const {contentEdits,...rest}=p;assert.throws(()=>verifyCheckpointRoundTrip(JSON.stringify(p),JSON.stringify(rest)));});

test('transition and relation drafts survive composite checkpoint serialization and reject altered output',()=>{
 const p=payload(),raw='focus_tree={id=t focus={id=a completion_reward={load_focus_tree=old}} focus={id=b}}',path='common/national_focus/t.txt';
 p.contentEdits=stageContentChange([] ,path,raw,{kind:'focus',container:'t',id:'a',field:'transition.completion_reward',value:'new,no'});
 p.contentEdits=stageContentChange(p.contentEdits,path,raw,{kind:'focus',container:'t',id:'b',field:'relation_structure.prerequisite.a',value:'add'});
 const slices=compositeCheckpoint(JSON.stringify(p));assert.equal(slices[0].kind,'content');assert.deepEqual(JSON.parse(slices[0].raw).contentEdits,p.contentEdits);verifyCheckpointRoundTrip(JSON.stringify(p),JSON.stringify(p));
 const forged=structuredClone(p);forged.contentEdits[0].modified+=' injected=yes';assert.throws(()=>compositeCheckpoint(JSON.stringify(forged)));
});

test('integration: content, GFX, shared script and legacy drafts partition without loss',()=>{
 const p=payload(),raw='focus_tree={id=t focus={id=a cost=5}}';
 p.contentEdits=stageContentChange([],'common/national_focus/a.txt',raw,{kind:'focus',container:'t',id:'a',field:'cost',value:'7'});
 p.gfxEdits=[{name:'GFX_example',texture:'gfx/example.dds',expected:'spriteTypes={}',digest:'a'.repeat(64)}];
 p.sharedScriptEdits=[{kind:'create',request:{domain:'scripted_triggers',id:'test_new',raw:'test_new = { always = yes }'}}];
 p.countryNames=[{}];const slices=compositeCheckpoint(JSON.stringify(p));
 assert.deepEqual(slices.map(s=>s.kind),['base','gfx','content','shared-scripts']);
 for(const s of slices)checkpointSummary(s.raw);
 for(const key of ['contentEdits','gfxEdits','sharedScriptEdits']){const owned=slices.map(s=>JSON.parse(s.raw)).filter(s=>Object.hasOwn(s,key));assert.equal(owned.length,1);assert.deepEqual(owned[0][key],p[key]);}
 verifyCheckpointRoundTrip(JSON.stringify(p),JSON.stringify(p));
 const {sharedScriptEdits,...rest}=p;assert.throws(()=>verifyCheckpointRoundTrip(JSON.stringify(p),JSON.stringify(rest)));
 assert.equal(checkpointSummary(JSON.stringify(p)).find(r=>r.domain==='Shared scripts').count,1);
});

import {sharedDraftFromPayload,replaySharedDrafts} from '../src/shared-script-draft.ts';
import {contentDraftFromPayload,validateContentDrafts} from '../src/content-draft.ts';
import {gfxDraftFromPayload,validateGfxDrafts} from '../src/gfx-draft.ts';
import {prepareReplacements} from '../src/edit-transaction.ts';

test('mixed checkpoint restores shared drafts in one journal group and survives undo, redo and failed replay',()=>{
 const empty=payload(),p=payload(),raw='focus_tree={id=t focus={id=a cost=5}}';
 p.contentEdits=stageContentChange([],'common/national_focus/a.txt',raw,{kind:'focus',container:'t',id:'a',field:'cost',value:'7'});
 p.gfxEdits=[{name:'GFX_example',texture:'gfx/example.dds',expected:'spriteTypes={}',digest:'a'.repeat(64)}];
 p.sharedScriptEdits=[{kind:'create',request:{domain:'scripted_effects',id:'test_new',raw:'test_new = {}'}}];
 const expected=JSON.stringify(p),slices=compositeCheckpoint(expected),journal=new SessionJournal();
 let scripts=[],content=[],gfx=[];
 const snapshot=()=>JSON.stringify({...empty,...(scripts.length?{sharedScriptEdits:scripts}:{}),...(content.length?{contentEdits:content}:{}),...(gfx.length?{gfxEdits:gfx}:{})});
 const applyScripts=entries=>{scripts=replaySharedDrafts(scripts,entries);};
 const applyContent=entries=>{const next=prepareReplacements(entries,id=>id===1?content:undefined,e=>e.after)[0];validateContentDrafts(next);content=next;};
 const applyGfx=entries=>{const next=prepareReplacements(entries,id=>id===1?gfx:undefined,e=>e.after)[0];validateGfxDrafts(next);gfx=next;};
 const restore=()=>{for(const s of slices){
  if(s.kind==='shared-scripts')journal.commit([{id:1,before:scripts,after:sharedDraftFromPayload(s.raw)}],applyScripts);
  else if(s.kind==='content')journal.commit([{id:1,before:content,after:contentDraftFromPayload(s.raw)}],applyContent);
  else if(s.kind==='gfx')journal.commit([{id:1,before:gfx,after:gfxDraftFromPayload(s.raw)}],applyGfx);
  else throw Error('Unexpected slice');
 }};
 assert.throws(()=>journal.group(()=>{restore();throw Error('forced restore failure');}),/forced restore failure/);
 verifyCheckpointRoundTrip(JSON.stringify(empty),snapshot());assert.equal(journal.isInvalid,false);assert.equal(journal.canUndo,false);
 assert.equal(journal.group(()=>{restore();verifyCheckpointRoundTrip(expected,snapshot());}),true);
 assert.equal(journal.undo(),true);verifyCheckpointRoundTrip(JSON.stringify(empty),snapshot());assert.equal(journal.canUndo,false);
 assert.equal(journal.redo(),true);verifyCheckpointRoundTrip(expected,snapshot());
});
