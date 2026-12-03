import test from 'node:test';
import assert from 'node:assert/strict';
import {stateBuildingCatalog,stateBuildingSlots,patchStateBuildings} from '../src/state-building-edit.ts';
const def=(key,body)=>({key,path:'common/buildings/synthetic.txt',raw:key+'={'+body+'}'});
const defs=[def('factory','level_cap={state_max=800 shares_slots=yes}'),def('infrastructure','level_cap={state_max=10}'),def('port','level_cap={province_max=10 state_max=20}'),def('special','type=province level_cap={state_max=1}'),def('unknown_cap','level_cap={state_max=@cap}'),def('dup','level_cap={state_max=4}'),def('dup','level_cap={state_max=5}')];
const raw='\ufeffstate={\r\n id=1\r\n history={ buildings={ factory=3 # keep\r\n 10={port=2} unknown=4 } 1910.1.1={buildings={factory=6}} }\r\n provinces={10}\r\n}\r\n';
test('derive unique explicit state caps; province_max takes priority',()=>{
 assert.deepEqual(stateBuildingCatalog(defs),[{key:'factory',max:800,shared:true},{key:'infrastructure',max:10,shared:false}]);
});
test('replace existing scalar while preserving dated/province/unknown values and CRLF',()=>{
 assert.equal(patchStateBuildings(raw,1,defs,[{key:'factory',value:'799'}]),raw.replace('factory=3','factory=799'));
});
test('create missing parents, distinguish absence and zero, remove explicitly',()=>{
 const base='state={id=1 provinces={10}}';
 const next=patchStateBuildings(base,1,defs,[{key:'factory',value:'0'},{key:'infrastructure',value:'10'}]);
 assert.equal(stateBuildingSlots(next,1,defs)[0].value,'0');
 const removed=patchStateBuildings(next,1,defs,[{key:'factory',value:null}]);
 assert.equal(stateBuildingSlots(removed,1,defs)[0].value,null);
 assert.ok(removed.includes('provinces={10}'));
});
test('reject over-cap, negative, fractional, injected and wrong-scope values',()=>{
 for(const value of ['801','-1','1.5','1 # injected',''])assert.throws(()=>patchStateBuildings(raw,1,defs,[{key:'factory',value}]));
 for(const key of ['port','special','dup','unknown_cap','unknown'])assert.throws(()=>patchStateBuildings(raw,1,defs,[{key,value:'1'}]));
 assert.throws(()=>patchStateBuildings(raw,2,defs,[{key:'factory',value:'1'}]));
});
test('reject repeated or structured values and ambiguous parents',()=>{
 for(const val of ['factory=1 factory=2','factory={level=1}']){
  const source=raw.replace('factory=3',val);
  assert.ok(stateBuildingSlots(source,1,defs)[0].issue);
  assert.throws(()=>patchStateBuildings(source,1,defs,[{key:'factory',value:'2'}]));
 }
 assert.throws(()=>stateBuildingSlots(raw.replace('buildings={ factory','buildings=tag { factory'),1,defs));
});
test('batch rejects duplicate or invalid second edit; removal protects comments',()=>{
 assert.throws(()=>patchStateBuildings(raw,1,defs,[{key:'factory',value:'5'},{key:'infrastructure',value:'11'}]));
 assert.throws(()=>patchStateBuildings(raw,1,defs,[{key:'factory',value:'5'},{key:'factory',value:'6'}]));
 assert.equal(stateBuildingSlots(raw,1,defs)[0].value,'3');
 assert.ok(patchStateBuildings(raw,1,defs,[{key:'factory',value:null}]).includes('# keep'));
 assert.throws(()=>patchStateBuildings(raw.replace('factory=3','factory # embedded\r\n =3'),1,defs,[{key:'factory',value:null}]),/comment/);
});
