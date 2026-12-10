import test from 'node:test';
import assert from 'node:assert/strict';
import {focusTransition,patchFocusTransition,scanFocusTransitions} from '../src/focus-transition.ts';
import {stageContentChange,contentDraftFromPayload} from '../src/content-draft.ts';
const raw='focus_tree={id=t focus={id=a completion_reward={load_focus_tree=old add_political_power=5}}}';
test('scalar and block transition values round-trip preserving adjacent effects',()=>{
 assert.deepEqual(focusTransition(raw,'t','a','completion_reward'),{tree:'old',mode:'scalar'});
 const next=patchFocusTransition(raw,'t','a','completion_reward','new,no');
 assert.equal(next,raw.replace('load_focus_tree=old','load_focus_tree={ tree = new keep_completed = no }'));
 assert.deepEqual(focusTransition(next,'t','a','completion_reward'),{tree:'new',mode:'no'});
 const c={kind:'focus',container:'t',id:'a',field:'transition.completion_reward',value:'new,no'};
 const drafts=stageContentChange([],'common/national_focus/a.txt',raw,c);
 assert.deepEqual(contentDraftFromPayload(JSON.stringify({contentEdits:drafts})),drafts);
 assert.deepEqual(stageContentChange(drafts,'common/national_focus/a.txt',raw,c,true),[]);
});
test('unsupported, duplicate and comment-bearing transitions stay read-only',()=>{
 for(const value of ['@dynamic','{ tree = old unknown = yes }','{ tree = old # keep\n keep_completed = yes }','old load_focus_tree=other'])assert.throws(()=>patchFocusTransition(raw.replace('load_focus_tree=old','load_focus_tree='+value),'t','a','completion_reward','new,no'));
 assert.throws(()=>patchFocusTransition(raw,'t','a','completion_reward','new,maybe'));
 assert.throws(()=>patchFocusTransition(raw,'t','a','available','new,yes'));
});
test('lexical source references distinguish nested scope and layout refresh',()=>{
 const rows=scanFocusTransitions('country_event={option={hidden_effect={load_focus_tree={tree=abc keep_completed=no}} mark_focus_tree_layout_dirty=yes complete_national_focus=foo}}');
 assert.equal(rows.length,3);assert.equal(rows[0].target,'abc');assert.equal(rows[0].mode,'no');assert.deepEqual(rows[0].path,['country_event','option','hidden_effect']);assert.equal(rows[1].key,'mark_focus_tree_layout_dirty');
});
