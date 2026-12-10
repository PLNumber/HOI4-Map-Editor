import test from 'node:test';
import assert from 'node:assert/strict';
import {scanSharedScripts} from '../src/shared-script-catalog.ts';
import {indexPhysicalSources} from '../src/physical-source-index.ts';
const source=(domain,raw,layerId='base',name='test')=>({layerId,path:'common/'+domain+'/'+name+'.txt',raw});
test('physical sources preserve competing files without resolving precedence',()=>{
 const index=indexPhysicalSources([{id:'base',kind:'vanilla',files:[{path:'common/a.txt',bytes:2}]},{id:'mod',kind:'reference',files:[{path:'common/A.txt',bytes:4},{path:'custom/unknown.bin',bytes:9}]}]);
 assert.equal(index.complete,true);assert.equal(index.records.length,3);
 assert.deepEqual(index.candidates('common/a.txt').map(x=>x.layerId),['base','mod']);
});
test('physical path issues are explicit and duplicate entries retained',()=>{
 const index=indexPhysicalSources([{id:'base',kind:'vanilla',files:[{path:'a.txt',bytes:1},{path:'A.txt',bytes:2},{path:'../bad',bytes:3}]}]);
 assert.equal(index.complete,false);assert.equal(index.records.length,2);assert.equal(index.diagnostics.length,2);
});
test('script records preserve scopes, variables, repeated keys and raw spans',()=>{
 const raw='# header\r\n@rate = 2\r\nmy_effect = { ROOT = { if = { limit = { x > 0 } set_variable = { count = @rate } } } }';
 const scan=scanSharedScripts([source('scripted_effects',raw),source('scripted_triggers','my_trigger = { OR = { always = yes always = no } }'),source('dynamic_modifiers','my_modifier = { icon = GFX_test political_power_gain = ROOT.test_var }')]);
 assert.equal(scan.complete,true);assert.equal(scan.records.length,3);
 const record=scan.candidates('scripted_effects','my_effect')[0];assert.equal(record.raw,raw.slice(record.start,record.end));
 assert.equal(scan.candidates('scripted_effects','MY_EFFECT').length,0);
});
test('on-action hooks preserve all occurrences and effects, including repeated wrappers',()=>{
 const scan=scanSharedScripts([source('on_actions','on_actions = { on_startup = { effect = { a = yes } effect = { b = yes } } } on_actions = { on_startup = { effect = { c = yes } } }'),source('on_actions','on_actions = { on_startup = { effect = { d = yes } } }','mod')]);
 assert.equal(scan.complete,true);const hooks=scan.candidates('on_actions','on_startup');assert.equal(hooks.length,3);assert.equal(hooks[0].fields.length,2);
});
test('malformed sources cannot be called complete; valid file remains visible',()=>{
 const scan=scanSharedScripts([source('scripted_effects','broken = {','base','bad'),source('scripted_effects','good = { always = yes }'),source('on_actions','unexpected = { hook = {} }')]);
 assert.equal(scan.complete,false);assert.equal(scan.records.length,1);assert.equal(scan.diagnostics.length,2);
});
