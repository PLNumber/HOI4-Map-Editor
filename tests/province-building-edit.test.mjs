import test from 'node:test';
import assert from 'node:assert/strict';
import {provinceBuildingCatalog,provinceBuildingSlots,patchProvinceBuildings} from '../src/province-building-edit.ts';
const def=(key,body)=>({key,path:'common/buildings/test.txt',raw:key+'={'+body+'}'});
const defs=[def('bunker','level_cap={province_max=10}'),def('naval_base','only_costal=yes level_cap={province_max=10}'),def('custom','level_cap={province_max=3 state_max=4}'),def('factory','level_cap={state_max=20}'),def('grouped','level_cap={province_max=1 state_max=2 group_by=group}'),def('landmark','dlc_allowed={has_dlc=X} level_cap={province_max=1}'),def('supply_node','level_cap={province_max=1}'),def('duplicate','level_cap={province_max=1}'),def('duplicate','level_cap={province_max=2}')];
const raw='\ufeffstate={\r\n id=1\r\n provinces={10 11}\r\n history={ buildings={ factory=3 10={bunker=2 # keep\r\n custom=1} 11={custom=2 unknown=9} } 1910.1.1={buildings={10={bunker=4}}} }\r\n}\r\n';
const p={id:10,kind:'land',coastal:'yes'};
const patch=(changes,source=raw,target=p)=>patchProvinceBuildings(source,1,target,defs,changes);
test('catalog distinguishes scope, coastal flags, aggregate limits and unsupported definitions',()=>{
 assert.deepEqual(provinceBuildingCatalog(defs),[{key:'bunker',max:10,stateMax:null,coastalOnly:false},{key:'custom',max:3,stateMax:4,coastalOnly:false},{key:'naval_base',max:10,stateMax:null,coastalOnly:true}]);
});
test('replace scalar exactly, preserve other provinces, dates, BOM and CRLF',()=>{
 assert.equal(patch([{key:'bunker',value:'5'}]),raw.replace('bunker=2','bunker=5'));
});
test('insert missing nested parents and distinguish zero from absence',()=>{
 const next=patch([{key:'bunker',value:'0'}],'state={id=1 provinces={10}}');
 assert.equal(provinceBuildingSlots(next,1,p,defs)[0].value,'0');
 assert.equal(provinceBuildingSlots(patch([{key:'bunker',value:null}],next),1,p,defs)[0].value,null);
});
test('reject foreign, sea and lake provinces and invalid state membership',()=>{
 for(const target of [{...p,id:99},{...p,kind:'sea'},{...p,kind:'lake'}])assert.throws(()=>patch([{key:'bunker',value:'1'}],raw,target));
 assert.throws(()=>patch([{key:'bunker',value:'1'}],raw.replace('10 11','10 10')));
});
test('coastal restriction, individual and aggregate caps, unsupported kinds',()=>{
 assert.throws(()=>patch([{key:'naval_base',value:'1'}],raw,{...p,coastal:'false'}),/Coastal/);
 assert.ok(patch([{key:'naval_base',value:'10'}]).includes('naval_base = 10'));
 assert.throws(()=>patch([{key:'custom',value:'3'}]),/aggregate/);
 assert.ok(patch([{key:'custom',value:'2'}]).includes('custom=2'));
 for(const value of ['11','-1','1.5','1 # injection',''])assert.throws(()=>patch([{key:'bunker',value}]));
 for(const key of ['factory','grouped','landmark','supply_node','duplicate'])assert.throws(()=>patch([{key,value:'1'}]));
});
test('ambiguous or structured values and removal of embedded comments are blocked',()=>{
 for(const value of ['bunker=2 bunker=3','bunker={level=2}'])assert.throws(()=>patch([{key:'bunker',value:'1'}],raw.replace('bunker=2',value)));
 assert.throws(()=>patch([{key:'custom',value:'2'}],raw.replace('11={custom=2','11={custom=@value')),/Unsupported/);
 assert.throws(()=>patch([{key:'bunker',value:null}],raw.replace('bunker=2','bunker # embedded\r\n =2')),/comment/);
 assert.ok(patch([{key:'bunker',value:null}]).includes('# keep'));
});
test('batch rejects invalid later edits and duplicate changes without a partial result',()=>{
 assert.throws(()=>patch([{key:'bunker',value:'3'},{key:'custom',value:'3'}]));
 assert.throws(()=>patch([{key:'bunker',value:'3'},{key:'bunker',value:'4'}]));
 assert.equal(provinceBuildingSlots(raw,1,p,defs)[0].value,'2');assert.equal(patch([]),raw);
});
