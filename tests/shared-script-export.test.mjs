import test from 'node:test';
import assert from 'node:assert/strict';
import {scanSharedScripts} from '../src/shared-script-catalog.ts';
import {sharedExportRequest} from '../src/shared-script-export.ts';
const source=(raw,domain='scripted_effects',layerId='vanilla')=>({path:'common/'+domain+'/test.txt',layerId,raw});
test('standalone export keeps unchanged source siblings and rejects other layers',()=>{
 const raw='foo = { x = yes }\nbar = {}';
 const r=scanSharedScripts([source(raw)]).records[0];
 assert.equal(sharedExportRequest(raw,r,'foo = { x = no }').expected,'foo = { x = no }\nbar = {}');
 assert.throws(()=>sharedExportRequest(raw,{...r,layerId:'reference'},'foo = {}'));
 assert.throws(()=>sharedExportRequest(raw,r,r.raw));
});
test('ambiguous definitions and on-action export are blocked',()=>{
 const raw='foo = {} foo = {}';
 assert.throws(()=>sharedExportRequest(raw,scanSharedScripts([source(raw)]).records[0],'foo = { x = no }'));
 const hooks='on_actions = { foo = {} }';
 assert.throws(()=>sharedExportRequest(hooks,scanSharedScripts([source(hooks,'on_actions')]).records[0],'foo = { x = no }'));
});
