import test from 'node:test';
import assert from 'node:assert/strict';
import {scanSharedScripts} from '../src/shared-script-catalog.ts';
import {previewSharedRemoval} from '../src/shared-script-removal.ts';
const record=(raw,domain='scripted_effects')=>scanSharedScripts([{layerId:'vanilla',path:'common/'+domain+'/test.txt',raw}]).records[0];
test('removal preview preserves comments and neighbouring definitions byte for byte',()=>{
 const raw='# comment\r\nfoo = { x = yes }\r\nbar = {}\r\n';
 assert.equal(previewSharedRemoval(raw,record(raw)),'# comment\r\n\r\nbar = {}\r\n');
});
test('removal preview rejects ambiguous case variants, stale spans and on-action hooks',()=>{
 const raw='foo = {} FOO = {}';
 assert.throws(()=>previewSharedRemoval(raw,record(raw)));
 assert.throws(()=>previewSharedRemoval('foo = { x = yes }',record('foo = {}')));
 const hook='on_actions = { on_startup = {} }';
 assert.throws(()=>previewSharedRemoval(hook,record(hook,'on_actions')));
});
