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

test('allowlisted modifier insertion and removal share existing modifier journal identity',()=>{
 const path='common/ideas/test.txt',raw='ideas={country={s={picture=old modifier={stability_factor=0.1 # keep\n unknown=2}}}}',change={kind:'idea',container:'country',id:'s',field:'modifier.research_speed_factor',value:'0.2'};
 let d=stageContentChange([],path,raw,change);
 assert.ok(d[0].modified.includes('unknown=2 research_speed_factor = 0.2 '));
 d=stageContentChange(d,path,raw,{...change,value:'remove'});
 assert.deepEqual(d,[]);
 const remove={...change,field:'modifier.stability_factor',value:'remove'};
 d=stageContentChange([],path,raw,remove);
 assert.equal(d[0].modified,raw.replace('stability_factor=0.1',''));
 assert.deepEqual(stageContentChange(d,path,raw,remove,true),[]);
 assert.throws(()=>stageContentChange([],path,raw.replace('stability_factor=0.1','stability_factor # inline\n=0.1'),remove));
 assert.throws(()=>stageContentChange([],path,raw,{...change,field:'script.modifier.stability_factor'}));
});
test('existing unique logical group can be edited without flattening other conditions',()=>{
 const raw='focus_tree={id=t focus={id=a available={OR={has_war=no is_ai=yes} custom=yes}}}';
 assert.equal(patchContentScript(raw,'focus','t','a','script.available.OR.has_war','yes'),raw.replace('has_war=no','has_war=yes'));
 assert.throws(()=>patchContentScript(raw,'focus','t','a','script.available.NOT.has_war','yes'));
 assert.throws(()=>patchContentScript(raw.replace('custom=yes','OR={always=yes}'),'focus','t','a','script.available.OR.has_war','yes'));
});
