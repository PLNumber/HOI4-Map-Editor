import test from 'node:test';
import assert from 'node:assert/strict';
import {stageContentChange,validateContentDrafts} from '../src/content-draft.ts';
const raw='\uFEFFl_english:\r\n a:0 "Old" # keep\r\n a_desc:0 "Description"\r\n',path='localisation/english/test_focus_l_english.yml',change={kind:'focus',container:'english',id:'a',field:'name',value:'New'};
test('typed localisation drafts compose and restore independently',()=>{let d=stageContentChange([],path,raw,change);assert.equal(d[0].modified,raw.replace('"Old"','"New"'));d=stageContentChange(d,path,raw,{...change,field:'description',value:'New description'});assert.equal(d[0].modified,raw.replace('"Old"','"New"').replace('"Description"','"New description"'));assert.throws(()=>stageContentChange(d,path,raw,{...change,id:'a_desc',value:'Other'}));d=stageContentChange(d,path,raw,change,true);assert.equal(d[0].modified,raw.replace('"Description"','"New description"'));assert.throws(()=>validateContentDrafts([{...d[0],modified:d[0].modified+' injected'}]));});

test('new localisation keys append without changing existing source bytes and restore independently',()=>{
 const c={...change,id:'new_focus',value:'새로운 국가중점'};
 let d=stageContentChange([],path,raw,c);
 assert.equal(d[0].modified,raw+' new_focus:0 "새로운 국가중점"\r\n');
 d=stageContentChange(d,path,raw,{...c,field:'description',value:'설명'});
 assert.ok(d[0].modified.endsWith(' new_focus_desc:0 "설명"\r\n'));
 d=stageContentChange(d,path,raw,c,true);
 assert.equal(d[0].modified,raw+' new_focus_desc:0 "설명"\r\n');
 assert.throws(()=>stageContentChange([],path,raw,{...c,value:'$SCRIPT$'}));
});
