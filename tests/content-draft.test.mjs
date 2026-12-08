import test from 'node:test';
import assert from 'node:assert/strict';
import {stageContentChange,validateContentDrafts,contentDraftFromPayload,patchFocusCost} from '../src/content-draft.ts';
const f='common/national_focus/a.txt',i='common/ideas/b.txt',a='\uFEFF# keep\r\nfocus_tree={id=t focus={id=a cost=5 x=@x} focus={id=b cost=3}}',b='ideas={country={spirit={cost=10 modifier={stability_factor=-0.1}}}}';
const focus={kind:'focus',container:'t',id:'a',field:'cost',value:'7.5'},idea={kind:'idea',container:'country',id:'spirit',field:'modifier.stability_factor',value:'0.2'};
test('typed drafts compose and restore fields independently across domains',()=>{
 let d=stageContentChange([],f,a,focus);d=stageContentChange(d,i,b,idea);assert.equal(d.length,2);assert.equal(d[0].modified,a.replace('cost=5','cost=7.5'));assert.equal(d[1].modified,b.replace('-0.1','0.2'));
 d=stageContentChange(d,f,a,{...focus,value:'8'});assert.equal(d.find(x=>x.path===f).changes.length,1);assert.equal(d.find(x=>x.path===f).modified,a.replace('cost=5','cost=8'));
 d=stageContentChange(d,f,a,focus,true);assert.equal(d.length,1);assert.deepEqual(contentDraftFromPayload(JSON.stringify({contentEdits:d})),d);
});
test('rejects forged output, unsafe paths, stale baselines, duplicate and dynamic fields',()=>{
 const d=stageContentChange([],f,a,focus);
 assert.throws(()=>validateContentDrafts([{...d[0],modified:a+' injected=yes'}]));assert.throws(()=>stageContentChange(d,f,a+' # stale',focus));assert.throws(()=>stageContentChange([], 'common/national_focus/../a.txt',a,focus));assert.throws(()=>patchFocusCost(a.replace('cost=5','cost=@x'),'t','a','7'));assert.throws(()=>patchFocusCost(a.replace('id=b','id=A'),'t','a','7'));assert.throws(()=>patchFocusCost(a,'t','a','0'));
});

test('coordinate pair staging moves relative descendants without intermediate collision and restores independently',()=>{const raw='focus_tree={id=t focus={id=a x=0 y=0 cost=5} focus={id=b x=1 y=1 relative_position_id=a} focus={id=c x=3 y=1}}',position={...focus,field:'position',value:'1,0'};let d=stageContentChange([],f,raw,position);assert.equal(d[0].modified,raw.replace('x=0 y=0','x=1 y=0'));d=stageContentChange(d,f,raw,focus);assert.equal(d[0].changes.length,2);d=stageContentChange(d,f,raw,position,true);assert.equal(d[0].modified,raw.replace('cost=5','cost=7.5'));assert.throws(()=>stageContentChange([],f,raw,{...position,value:'2,0'}));assert.throws(()=>stageContentChange([],f,raw.replace('relative_position_id=a','relative_position_id=b'),position));});

test('literal icon and idea picture references preserve source representation',()=>{const raw='focus_tree={id=t focus={id=a cost=5 icon=GFX_old}}';assert.equal(stageContentChange([],f,raw,{...focus,field:'icon',value:'GFX_new'})[0].modified,raw.replace('GFX_old','GFX_new'));assert.throws(()=>stageContentChange([],f,raw,{...focus,field:'icon',value:'gfx/unsafe.dds'}));const ideaRaw='ideas={country={spirit={picture=old cost=5}}}';assert.equal(stageContentChange([],i,ideaRaw,{...idea,field:'picture',value:'new'})[0].modified,ideaRaw.replace('old','new'));assert.throws(()=>stageContentChange([],i,ideaRaw,{...idea,field:'picture',value:'GFX_new'}));});

test('structural insertions replay, compose with later field edits and reject staged ID collisions',()=>{
 const raw='focus_tree={id=t focus={id=a x=0 y=0 icon=GFX_old cost=5}}';
 const create={...focus,id:'new',field:'focus_create',value:'2,2,6,GFX_new'};
 let d=stageContentChange([],f,raw,create);
 d=stageContentChange(d,f,raw,{...focus,id:'new',value:'8'});
 assert.ok(d[0].modified.includes('id = new icon = GFX_new x = 2 y = 2 cost = 8'));
 assert.deepEqual(contentDraftFromPayload(JSON.stringify({contentEdits:d})),d);
 assert.throws(()=>stageContentChange(d,f,raw,create,true));
 assert.throws(()=>stageContentChange(d,'common/national_focus/other.txt',raw.replace('id=t','id=u'),{...create,container:'u',id:'NEW'}));
 const copy=stageContentChange([],f,raw,{...create,id:'copy',field:'focus_duplicate',value:'a,2,2'});
 assert.ok(copy[0].modified.includes('id=copy x=2 y=2 icon=GFX_old cost=5'));
});

test('national spirit insertions retain picture conventions and compose with later edits',()=>{
 const raw='\uFEFF# keep\r\nideas={country={old={picture=old_pic cost=5 modifier={stability_factor=0.1}}}}\r\n';
 const create={...idea,id:'new',field:'idea_create',value:'new_pic'};
 let d=stageContentChange([],i,raw,create);
 assert.equal(d[0].modified,raw.slice(0,-4)+'\r\n\tnew = { picture = new_pic allowed = { always = yes } cost = 0 removal_cost = 0 modifier = { } }\r\n}}\r\n');
 d=stageContentChange(d,i,raw,{...idea,id:'new',field:'cost',value:'5'});
 assert.ok(d[0].modified.includes('cost = 5 removal_cost = 0'));
 assert.throws(()=>stageContentChange([],i,raw,{...create,id:'OLD'}));
 assert.throws(()=>stageContentChange([],i,raw,{...create,id:'modifier'}));
 assert.throws(()=>stageContentChange([],i,raw,{...create,container:'political_advisor'}));
 const copy=stageContentChange([],i,raw,{...create,field:'idea_duplicate',value:'old'});
 assert.ok(copy[0].modified.includes('new={picture=old_pic cost=5 modifier={stability_factor=0.1}}'));
 assert.throws(()=>stageContentChange([],i,raw.replace('cost=5','cost=5 on_add={add_ideas=old}'),{...create,field:'idea_duplicate',value:'old'}));
});

test('removing a project-only insertion preserves original and blocks dependent drafts',()=>{
 const raw='focus_tree={id=t focus={id=a x=0 y=0 icon=GFX_old cost=5}}';
 const create={...focus,id:'new_focus',field:'focus_create',value:'2,2,6,GFX_new'};
 const inserted=stageContentChange([],f,raw,create);
 assert.deepEqual(stageContentChange(inserted,f,raw,create,true),[]);
 const loc='localisation/english/test_focus_l_english.yml',locRaw='l_english:\n';
 const withLoc=stageContentChange(inserted,loc,locRaw,{...create,container:'english',field:'name',value:'New focus'});
 assert.throws(()=>stageContentChange(withLoc,f,raw,create,true),/dependent/);
 const withRef=stageContentChange(inserted,f,raw,{...focus,id:'a',field:'relation_structure.prerequisite.new_focus',value:'add'});
 assert.throws(()=>stageContentChange(withRef,f,raw,create,true));
 const spirit='ideas={country={old={picture=old_pic cost=5}}}',newSpirit={...idea,id:'new_spirit',field:'idea_create',value:'new_pic'};
 assert.deepEqual(stageContentChange(stageContentChange([],i,spirit,newSpirit),i,spirit,newSpirit,true),[]);
});

test('revising structural parents retains replay order and dependent fields',()=>{
 const raw='focus_tree={id=t focus={id=a x=0 y=0 icon=GFX_old cost=5}}';
 const create={...focus,id:'new',field:'focus_create',value:'2,2,6,GFX_new'};
 let d=stageContentChange([],f,raw,create);
 d=stageContentChange(d,f,raw,{...focus,id:'new',value:'8'});
 d=stageContentChange(d,f,raw,{...create,value:'3,2,6,GFX_new'});
 assert.equal(d[0].changes[0].value,'3,2,6,GFX_new');
 assert.ok(d[0].modified.includes('id = new icon = GFX_new x = 3 y = 2 cost = 8'));
 const group={...focus,id:'new',field:'script_if_group.completion_reward.1',value:'has_war=yes;add_political_power=50'};
 d=stageContentChange(d,f,raw,group);
 d=stageContentChange(d,f,raw,{...group,field:'script_if.completion_reward.1.effect.add_stability',value:'0.1'});
 d=stageContentChange(d,f,raw,{...group,value:'has_war=no;add_political_power=50'});
 assert.ok(d[0].modified.includes('has_war = no'));
 assert.ok(d[0].modified.includes('add_stability = 0.1'));
 assert.deepEqual(contentDraftFromPayload(JSON.stringify({contentEdits:d})),d);
});
