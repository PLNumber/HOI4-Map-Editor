import test from 'node:test';
import assert from 'node:assert/strict';
import {newSharedRequest,newSharedPath} from '../src/shared-script-create.ts';
import {scanSharedScripts} from '../src/shared-script-catalog.ts';
const records=scanSharedScripts([{layerId:'vanilla',path:'common/scripted_effects/a.txt',raw:'existing = {}'}]).records;
test('new definition writes only a separate native path',()=>{
 const r=newSharedRequest('scripted_effects','custom_test','custom_test = { x = yes }',records,true);
 assert.equal(newSharedPath(r),'common/scripted_effects/hoi4_editor_custom_test.txt');
});
test('new definition rejects incomplete catalog, collisions, injected siblings and unsupported hooks',()=>{
 for(const args of [['scripted_triggers','EXISTING','EXISTING = {}',records,true],['on_actions','new_id','new_id = {}',records,true],['scripted_effects','new_id','new_id = {} other = {}',records,true],['scripted_effects','new_id','new_id = {}',records,false],['scripted_effects','../bad','../bad = {}',records,true]])assert.throws(()=>newSharedRequest(...args));
});
