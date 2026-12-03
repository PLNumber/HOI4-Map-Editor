import test from 'node:test';
import assert from 'node:assert/strict';
import {stateCategories,propertySlots,patchStateProperties} from '../src/state-category-edit.ts';
const def=(key,body)=>({key,path:'common/state_category/test.txt',raw:key+'={'+body+'}'});
const defs=[def('town','local_building_slots=4'),def('custom_city','local_building_slots=30'),def('symbolic','local_building_slots=@cap'),def('duplicate','local_building_slots=1'),def('duplicate','local_building_slots=2')];
const raw='\ufeffstate={\r\n id=1\r\n state_category=town # keep\r\n buildings_max_level_factor=1.000\r\n history={ buildings={factory=2} 1910.1.1={state_category=town} }\r\n provinces={10}\r\n}\r\n';
const patch=(changes,source=raw)=>patchStateProperties(source,1,defs,changes);
test('unique dynamic categories with declared or unresolved slots',()=>{
 assert.deepEqual(stateCategories(defs),[{key:'custom_city',slots:30},{key:'symbolic',slots:null},{key:'town',slots:4}]);
});
test('category replacement preserves comments, dated history and CRLF',()=>{
 assert.equal(patch([{key:'state_category',value:'custom_city'}]),raw.replace('state_category=town #','state_category=custom_city #'));
});
test('insert missing properties and remove optional factor; zero stays explicit',()=>{
 const next=patch([{key:'state_category',value:'town'},{key:'buildings_max_level_factor',value:'0'}],'state={id=1 provinces={10}}');
 assert.equal(propertySlots(next,1)[1].value,'0');assert.equal(propertySlots(patch([{key:'buildings_max_level_factor',value:null}],next),1)[1].value,null);
 assert.throws(()=>patch([{key:'state_category',value:null}]));
});
test('invalid, duplicate, unsupported categories and wrong state ID rejected',()=>{
 for(const value of ['duplicate','unknown','town # injection',''])assert.throws(()=>patch([{key:'state_category',value}]));
 assert.throws(()=>patchStateProperties(raw,2,defs,[{key:'state_category',value:'town'}]));
 assert.throws(()=>patch([{key:'state_category',value:'town'}],raw.replace('state_category=town #','state_category=town state_category=town #')));
});
test('factor validation and atomic batch rejection',()=>{
 for(const value of ['-1','1e3','2147483648','1 # injected',''])assert.throws(()=>patch([{key:'buildings_max_level_factor',value}]));
 assert.throws(()=>patch([{key:'state_category',value:'custom_city'},{key:'buildings_max_level_factor',value:'-1'}]));
 assert.throws(()=>patch([{key:'state_category',value:'town'},{key:'state_category',value:'custom_city'}]));
 assert.equal(propertySlots(raw,1)[0].value,'town');assert.equal(patch([]),raw);
});
test('unsupported values and embedded comments remain protected',()=>{
 assert.ok(propertySlots(raw.replace('1.000','@value'),1)[1].issue);
 assert.throws(()=>patch([{key:'buildings_max_level_factor',value:'2'}],raw.replace('1.000','@value')));
 assert.throws(()=>patch([{key:'buildings_max_level_factor',value:null}],raw.replace('buildings_max_level_factor=','buildings_max_level_factor # embedded\r\n =')),/comment/);
});
