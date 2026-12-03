import test from 'node:test';
import assert from 'node:assert/strict';
import {readRegion,regionMembers,newRegion,regionTopology,patchSeaFields} from '../src/region-topology.ts';
import {patchWeather,weatherSlots} from '../src/region-weather-edit.ts';
const a={id:1,members:[10,11,12],raw:'strategic_region={id=1 name="STRATEGICREGION_1" provinces={10 11 12 # keep\n} weather={period={between={0.0 30.0} temperature={-5 # temp\n 7} rain_light=0.5}}}'};
const b={id:2,members:[20],raw:'strategic_region={id=2 name="STRATEGICREGION_2" provinces={20}}'};
const p=id=>({id,kind:'land',region:id===20?2:1,state:id===20?2:id===12?3:1}),sm=id=>id===1?[10,11]:id===2?[20]:[12];
test('move full state, preserve comments and reject partial state',()=>{
 const aa={...a,...regionMembers(a,[12])},bb={...b,...regionMembers(b,[20,10,11])};
 assert.deepEqual([...regionTopology([{id:1,before:a,after:aa},{id:2,before:b,after:bb}],p,sm)],[[10,2],[11,2]]);
 assert.ok(aa.raw.includes('# keep'));
 assert.throws(()=>regionTopology([{id:1,before:a,after:{...a,...regionMembers(a,[11,12])}},{id:2,before:b,after:{...b,...regionMembers(b,[20,10])}}],p,sm));
});
test('create and split region using inherited weather',()=>{
 const n={id:3,...newRegion(a,3,[10,11],false)},aa={...a,...regionMembers(a,[12])};
 assert.deepEqual(readRegion(n.raw,3),[10,11]);assert.ok(n.raw.includes('rain_light=0.5'));
 assert.equal(regionTopology([{id:1,before:a,after:aa},{id:3,before:undefined,after:n}],p,sm).size,2);
});
test('merge and delete region conserves ids',()=>{
 assert.deepEqual([...regionTopology([{id:2,before:b,after:undefined},{id:1,before:a,after:{...a,...regionMembers(a,[10,11,12,20])}}],p,sm)],[[20,1]]);
});
test('weather spans preserve date, comments and unknown data',()=>{
 assert.equal(weatherSlots(a.raw)[0].length,3);
 const next=patchWeather(a.raw,[{period:0,key:'temperature',value:'-8 9'},{period:0,key:'rain_light',value:'0.7'}]);
 assert.ok(next.includes('-8 # temp\n 9'));assert.ok(next.includes('rain_light=0.7'));assert.ok(next.includes('between={0.0 30.0}'));
 assert.throws(()=>patchWeather(a.raw,[{period:0,key:'rain_light',value:'2'}]));
 assert.throws(()=>patchWeather(a.raw,[{period:0,key:'temperature',value:'9 -8'}]));
});
test('naval terrain add/remove and modifier validation',()=>{
 const next=patchSeaFields(b.raw,'water_shallow_sea',['water_shallow_sea'],'{ custom=0.1 }');
 assert.ok(next.includes('naval_terrain = water_shallow_sea'));assert.ok(next.includes('static_modifiers = { custom=0.1 }'));
 assert.ok(!patchSeaFields(next,null,[],undefined).includes('naval_terrain'));
 assert.throws(()=>patchSeaFields(b.raw,'unknown',[],undefined));
 assert.throws(()=>patchSeaFields(b.raw,null,[],'{} other=1'));
});
test('water moves individually and mixed land/water target is rejected',()=>{
 const x={id:1,members:[1,2],raw:'strategic_region={id=1 provinces={1 2}}'},y={id:2,members:[3],raw:'strategic_region={id=2 provinces={3}}'};
 const water=id=>({id,kind:'sea',region:id===3?2:1,state:null});
 const entries=[{id:1,before:x,after:{...x,...regionMembers(x,[2])}},{id:2,before:y,after:{...y,...regionMembers(y,[3,1])}}];
 assert.deepEqual([...regionTopology(entries,water,()=>[])],[[1,2]]);
 assert.throws(()=>regionTopology(entries,id=>({...water(id),kind:id===3?'land':'sea'}),()=>[]));
});
test('reverse split restores membership and rejects stale projection',()=>{
 const n={id:3,...newRegion(a,3,[10,11],false)},aa={...a,...regionMembers(a,[12])};
 const reverse=[{id:1,before:aa,after:a},{id:3,before:n,after:undefined}];
 const current=id=>({...p(id),region:id===10||id===11?3:p(id).region});
 assert.deepEqual([...regionTopology(reverse,current,sm)],[[10,1],[11,1]]);
 assert.throws(()=>regionTopology(reverse,p,sm));
});
