import test from 'node:test';
import assert from 'node:assert/strict';
import {scanSharedScripts} from '../src/shared-script-catalog.ts';
import {sharedReferenceCandidates,previewSharedRecord} from '../src/shared-script-references.ts';
const source=(domain,raw,layerId='base')=>({layerId,path:'common/'+domain+'/test.txt',raw});
test('known call keys retain competing candidates and never resolve game scope',()=>{
 const {records}=scanSharedScripts([source('scripted_effects','my_effect = {}'),source('scripted_effects','my_effect = {}','mod'),source('scripted_triggers','my_trigger = {}'),source('dynamic_modifiers','my_modifier = {}')]);
 const refs=sharedReferenceCandidates('ROOT = { my_effect = yes limit = { my_trigger = yes } add_dynamic_modifier = { modifier = my_modifier } remove_dynamic_modifier = { modifier = absent } }',records);
 assert.deepEqual(refs.map(r=>[r.domain,r.id,r.candidates.length]),[['scripted_effects','my_effect',2],['scripted_triggers','my_trigger',1],['dynamic_modifiers','my_modifier',1],['dynamic_modifiers','absent',0]]);
});
test('comment/string and unrelated modifier keys do not manufacture candidates',()=>{
 const {records}=scanSharedScripts([source('scripted_effects','my_effect = {}')]);
 assert.deepEqual(sharedReferenceCandidates('# my_effect = yes\nlog = "my_effect = yes" modifier = my_effect',records),[]);
});
test('preview preserves other on-action hooks and exact surrounding bytes',()=>{
 const raw='# before\r\non_actions = { on_startup = { effect = {} } on_startup = { effect = { x = yes } } }\r\n# after';
 const r=scanSharedScripts([source('on_actions',raw)]).records[1];
 const next=previewSharedRecord(raw,r,'on_startup = { effect = { x = no } }');
 assert.equal(next,raw.replace('x = yes','x = no'));
 assert.throws(()=>previewSharedRecord(raw,r,'renamed = {}'));
 assert.throws(()=>previewSharedRecord(raw,r,'on_startup = {} injected = {}'));
 assert.throws(()=>previewSharedRecord(raw.replace('x = yes','x = 2'),r,'on_startup = {}'));
});

test('observed debug argument default stays one scalar while ?= remains an operator',()=>{
 const raw='debug_effect = { value = args^0?0.1 test ?= yes other?=no }';
 const scan=scanSharedScripts([source('scripted_effects',raw)]);
 assert.equal(scan.complete,true);
 const fields=scan.records[0].fields;
 assert.equal(fields.length,3);
 assert.equal(raw.slice(fields[0].valueStart,fields[0].valueEnd),'args^0?0.1');
 assert.equal(fields[1].operator,'?=');assert.equal(fields[2].operator,'?=');
});
