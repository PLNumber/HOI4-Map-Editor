import test from 'node:test';
import assert from 'node:assert/strict';
import {validateSharedDrafts,upsertSharedDraft,removeSharedDraft,sharedDraftFromPayload,sharedDraftPath} from '../src/shared-script-draft.ts';
const make=(id='new_id',domain='scripted_effects')=>({kind:'create',request:{domain,id,raw:id+' = {}'}});
const original='old_id = { x = yes }\nkeep = {}';
const replace={kind:'replace',request:{path:'common/scripted_effects/base.txt',id:'old_id',original,replacement:'old_id = { x = no }',expected:original.replace('yes','no')}};
test('mixed draft contract preserves baseline and optional field compatibility',()=>{
 const rows=validateSharedDrafts([replace,make()]);assert.equal(rows.length,2);
 assert.deepEqual(sharedDraftFromPayload(JSON.stringify({sharedScriptEdits:rows})),rows);
 assert.equal(sharedDraftFromPayload('{}'),undefined);
 assert.throws(()=>sharedDraftFromPayload('{"sharedScriptEdits":[]}'));
 assert.throws(()=>validateSharedDrafts([{...replace,request:{...replace.request,expected:'wrong'}}]));
});
test('upsert and remove change only owned drafts, reject conflicting path or ID',()=>{
 const first=[replace,make()];const changed={kind:'create',request:{...make().request,raw:'new_id = { x = yes }'}};
 const next=upsertSharedDraft(first,changed);assert.equal(next[1].request.raw,changed.request.raw);
 assert.equal(first[1].request.raw,'new_id = {}');
 assert.deepEqual(removeSharedDraft(next,sharedDraftPath(changed)),[replace]);
 assert.throws(()=>validateSharedDrafts([make(),make('NEW_ID','scripted_triggers')]));
 assert.throws(()=>validateSharedDrafts([replace,replace]));
 assert.throws(()=>upsertSharedDraft([replace],{...replace,request:{...replace.request,original:original+' # changed',expected:replace.request.expected+' # changed'}}));
});

import {SessionJournal} from '../src/edit-transaction.ts';
import {replaySharedDrafts} from '../src/shared-script-draft.ts';
test('actual shared draft adapter retains journal identity for creation, removal, undo and redo',()=>{
 const journal=new SessionJournal();let state=[];const baseline=state;
 const apply=entries=>{state=replaySharedDrafts(state,entries);};
 const draft={kind:'create',request:{domain:'scripted_effects',id:'qaintegrationprobe',raw:'qaintegrationprobe = {}'}};
 const next=upsertSharedDraft(state,draft);
 assert.equal(journal.commit([{id:1,before:state,after:next}],apply),true);
 assert.equal(state,next);assert.equal(journal.undo(),true);assert.equal(state,baseline);
 assert.equal(journal.redo(),true);assert.equal(state,next);
 const removed=removeSharedDraft(state,sharedDraftPath(draft));
 assert.equal(journal.commit([{id:1,before:state,after:removed}],apply),true);
 assert.equal(state,removed);assert.equal(journal.undo(),true);assert.equal(state,next);assert.equal(journal.redo(),true);assert.equal(state,removed);
 assert.throws(()=>replaySharedDrafts(state,[{id:1,before:[],after:next}]),/Stale transaction/);
});
