import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScript,directNode,editDirect} from '../src/script-document.ts';
import {resolveFiles,ProjectFiles} from '../src/project-files.ts';
const state='\uFEFFstate = {\r\n # comment\r\n id = 9\r\n name = "CUSTOM_KEY"\r\n provinces = { 1 2 }\r\n history = { owner = ABC add_core_of = ABC add_core_of = DEF 1910.1.1 = { owner = DEF } buildings = { 2 = { landmark = { allowed = { has_dlc = "Example" } level = 1 } } } }\r\n}\r\n';
test('ordered repeats, lists, date and tagged blocks',()=>{
 const r=parseScript(state)[0];assert.equal(r.key,'state');
 assert.equal(directNode(state,['state','provinces']).children.length,2);
 assert.equal(directNode(state,['state','history']).children.filter(n=>n.key==='add_core_of').length,2);
 assert.throws(()=>directNode(state,['state','history','add_core_of']),/Ambiguous/);
 assert.equal(parseScript('color = rgb { 1 2 3 }')[0].children.length,3);
 assert.equal(parseScript('limit = { value >= 3 }')[0].children[0].operator,'>=');
});
test('replace direct values without touching unrelated source',()=>{
 const next=editDirect(state,['state','name'],'"NEW_KEY"');
 assert.equal(next,state.replace('"CUSTOM_KEY"','"NEW_KEY"'));
 assert.equal(editDirect(next,['state','name'],'"CUSTOM_KEY"'),state);
});
test('insert missing block and custom resource, remove only requested assignment',()=>{
 const a=editDirect(state,['state','resources'],'{}');
 const b=editDirect(a,['state','resources','custom_grain'],'12.5');
 const n=directNode(b,['state','resources','custom_grain']);assert.equal(b.slice(n.valueStart,n.valueEnd),'12.5');
 assert.ok(b.includes('has_dlc = "Example"'));assert.ok(!/[^\r]\n/.test(b));
 const c=editDirect(b,['state','resources','custom_grain'],null);assert.equal(directNode(c,['state','resources','custom_grain']),undefined);
});
test('reject unsupported, ambiguous and injection attempts',()=>{
 for(const raw of ['a = {','a = "bad','a = }','a = !'])assert.throws(()=>parseScript(raw));
 assert.throws(()=>editDirect(state,['state','name'],'"x" manpower = 1'));
 assert.throws(()=>editDirect(state,['state','history','add_core_of'],'XYZ'));
 assert.throws(()=>editDirect(state,['state','missing','field'],'1'));
});
const layers=[{id:'base',files:new Map([['map/a.txt','A'],['history/states/1.txt','old'],['history/states/2.txt','other']])},{id:'mod',replacePaths:['history/states'],files:new Map([['history/states/1.txt','parent']])}];
test('explicit source order, folder masking and path safety',()=>{
 const r=resolveFiles(layers);assert.equal(r.get('history/states/1.txt').source,'mod');assert.equal(r.has('history/states/2.txt'),false);assert.equal(r.get('map/a.txt').text,'A');
 assert.throws(()=>resolveFiles([{id:'x',files:new Map([['a.txt','x'],['A.txt','y']])}]),/Case/);
 assert.throws(()=>resolveFiles([{id:'x',files:new Map([['../x','x']])}]),/Invalid/);
});
test('atomic create/update transaction, stale check, undo/redo, source unchanged',()=>{
 const p=new ProjectFiles(layers);
 assert.throws(()=>p.apply([{path:'history/states/1.txt',before:'parent',after:'changed'},{path:'new.txt',before:'wrong',after:'new'}]),/Stale/);
 assert.equal(p.changes().length,0);
 p.apply([{path:'history/states/1.txt',before:'parent',after:'changed'},{path:'history/states/3.txt',before:null,after:'new'}]);
 assert.equal(p.changes().length,2);assert.equal(p.get('history/states/3.txt').text,'new');assert.equal(layers[1].files.get('history/states/1.txt'),'parent');
 assert.equal(p.undo(),true);assert.equal(p.changes().length,0);assert.equal(p.redo(),true);assert.equal(p.changes().length,2);
 p.apply([{path:'history/states/1.txt',before:'changed',after:'parent'}]);assert.equal(p.changes().length,1);assert.equal(p.changes()[0].before,null);
});
