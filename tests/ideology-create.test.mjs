import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceIdeologyIds,validateIdeologyDrafts} from '../src/ideology-create.ts';
const source=sourceIdeologyIds(['ideologies={old_group={types={old_type={}} color={1 2 3}}}']);
const draft={id:'new_group',name:'New group',description:'Description',color:'#123456',typeId:'new_type',typeName:'New type'};
test('effective group/type registry includes source and new definitions',()=>{const reg=validateIdeologyDrafts(source,[draft]);assert.deepEqual(reg.ids('ideology'),['new_group','old_group']);assert.equal(reg.resolve('ideology_type','new_type').origin,'draft');assert.equal(validateIdeologyDrafts(source,[]).resolve('ideology','new_group'),undefined);});
test('reject group/type collision and unsafe localisation',()=>{for(const patch of [{id:'old_group'},{typeId:'old_type'},{typeId:'new_group'},{id:'../bad'},{description:'bad"quote'},{color:'#abc'}])assert.throws(()=>validateIdeologyDrafts(source,[{...draft,...patch}]));assert.throws(()=>validateIdeologyDrafts(source,[draft,draft]));});
