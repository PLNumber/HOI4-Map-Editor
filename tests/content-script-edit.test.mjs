import test from 'node:test';
import assert from 'node:assert/strict';
import {patchContentScript,contentScriptValue} from '../src/content-script-edit.ts';
import {stageContentChange} from '../src/content-draft.ts';
const raw='\uFEFF# keep\r\nfocus_tree={id=t focus={id=a available={has_war=no # keep\n custom_trigger=yes} completion_reward={add_political_power=10}}}';
test('direct script edits preserve unrelated conditions, effects and comments',()=>{
 assert.equal(patchContentScript(raw,'focus','t','a','script.available.has_war','yes'),raw.replace('has_war=no','has_war=yes'));
 assert.equal(patchContentScript(raw,'focus','t','a','script.completion_reward.add_stability','-0.1'),raw.replace('add_political_power=10}','add_political_power=10 add_stability = -0.1 }'));
 assert.equal(contentScriptValue(raw,'focus','t','a','script.available.always'),undefined);
 assert.throws(()=>patchContentScript(raw,'focus','t','a','script.completion_reward.add_stability','2'));
 assert.throws(()=>patchContentScript(raw.replace('has_war=no','has_war=no has_war=yes'),'focus','t','a','script.available.has_war','yes'));
 assert.throws(()=>patchContentScript(raw.replace('has_war=no','has_war=@dynamic'),'focus','t','a','script.available.has_war','yes'));
 assert.throws(()=>patchContentScript(raw,'focus','t','a','script.available.unknown','yes'));
});
test('new idea effect and journal restoration preserve base',()=>{
 const path='common/ideas/test.txt',raw='ideas={country={s={picture=old}}}',change={kind:'idea',container:'country',id:'s',field:'script.on_add.add_manpower',value:'500'};
 let d=stageContentChange([],path,raw,change);
 assert.equal(d[0].modified,raw.replace('picture=old','picture=old on_add = { add_manpower = 500 } '));
 assert.deepEqual(stageContentChange(d,path,raw,change,true),[]);
 assert.throws(()=>stageContentChange([],path,raw,{...change,value:'5.5'}));
});
