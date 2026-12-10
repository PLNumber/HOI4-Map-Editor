import test from 'node:test';
import assert from 'node:assert/strict';
import {patchContentScript,contentScriptValue,patchContentGroup,contentLogicPaths,patchConditionalGroup,patchConditionalEffect,conditionalEffectValue} from '../src/content-script-edit.ts';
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

test('logical group lifecycle and nested paths preserve unrelated source',()=>{
 const path='common/national_focus/test.txt',raw='focus_tree={id=t focus={id=a available={custom=yes}}}',base={kind:'focus',container:'t',id:'a'};
 const outer={...base,field:'script_group.available.OR',value:'has_war=yes'};
 let d=stageContentChange([],path,raw,outer);
 const inner={...base,field:'script_group.available.OR.NOT',value:'is_ai=yes'};
 d=stageContentChange(d,path,raw,inner);
 assert.ok(d[0].modified.includes('NOT = { is_ai = yes }'));
 assert.ok(contentLogicPaths(d[0].modified,'focus','t','a','available').includes('OR.NOT.AND'));
 d=stageContentChange(d,path,raw,{...base,field:'script.available.OR.NOT.is_ai',value:'no'});
 assert.ok(d[0].modified.includes('is_ai = no'));
 assert.throws(()=>stageContentChange(d,path,raw,outer,true));
 assert.throws(()=>patchContentGroup(raw.replace('custom=yes','OR={custom=yes}'),'focus','t','a',outer.field,'remove'));
 assert.throws(()=>patchContentGroup(raw.replace('custom=yes','OR={has_war=yes # keep\n}'),'focus','t','a',outer.field,'remove'));
 assert.equal(patchContentGroup(raw.replace('custom=yes','OR={has_war=yes}'),'focus','t','a',outer.field,'remove'),raw.replace('custom=yes',''));
});

test('conditional effects create, edit and restore with bounded unique nesting',()=>{
 const raw='focus_tree={id=t focus={id=a completion_reward={custom_effect=yes}}}',path='common/national_focus/test.txt',base={kind:'focus',container:'t',id:'a'};
 const outer={...base,field:'script_if_group.completion_reward.1',value:'has_war=yes;add_political_power=50'};
 let d=stageContentChange([],path,raw,outer);
 assert.ok(d[0].modified.includes('if = { limit = { has_war = yes } add_political_power = 50 }'));
 const inner={...base,field:'script_if_group.completion_reward.2',value:'is_ai=no;add_stability=0.1'};
 d=stageContentChange(d,path,raw,inner);
 const field='script_if.completion_reward.2.effect.add_stability';
 d=stageContentChange(d,path,raw,{...base,field,value:'0.2'});
 assert.equal(conditionalEffectValue(d[0].modified,'focus','t','a',field),'0.2');
 assert.throws(()=>stageContentChange(d,path,raw,outer,true));
 assert.throws(()=>patchConditionalGroup(raw.replace('custom_effect=yes','if={limit={always=yes} unknown=yes}'),'focus','t','a',outer.field,'remove'));
 assert.throws(()=>patchConditionalGroup(raw.replace('custom_effect=yes','if={limit={always=yes} add_political_power=1} else={add_political_power=2}'),'focus','t','a',outer.field,'remove'));
 assert.throws(()=>patchConditionalEffect(d[0].modified,'focus','t','a',field,'2'));
});
