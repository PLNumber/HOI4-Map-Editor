import test from 'node:test';
import assert from 'node:assert/strict';
import {planTopologyCheckpoint} from '../src/checkpoint-topology.ts';
import {transferProvince,splitState,mergeStates} from '../src/state-transfer.ts';
import {regionMembers,newRegion} from '../src/region-topology.ts';
const entity=(id,raw,members,kind='state')=>({id,raw,members,name:(kind==='state'?'STATE_':'STRATEGICREGION_')+id,source:(kind==='state'?'history/states/':'map/strategicregions/')+id+'-Synthetic.txt',lossy_utf8:false,base_owner:'SYN',category:'urban',manpower:'20',local_supplies:null,impassable:null,fields:[],history:[]});
const a=entity(1,'state = { id = 1 name = STATE_1 manpower = 20 provinces = { 1 2 } history = { owner = SYN victory_points = { 2 5 } } }',[1,2]);
const b=entity(2,'state = { id = 2 name = STATE_2 manpower = 20 provinces = { 3 } history = { owner = SYN } }',[3]);
const provinces=new Map([[1,{id:1,kind:'land',state:1,region:1}],[2,{id:2,kind:'land',state:1,region:1}],[3,{id:3,kind:'land',state:2,region:1}],[4,{id:4,kind:'sea',state:null,region:2}],[5,{id:5,kind:'sea',state:null,region:2}],[6,{id:6,kind:'sea',state:null,region:3}]]);
const r=entity(2,'strategic_region = { id = 2 provinces = { 4 5 } naval_terrain = ocean }',[4,5],'region'),z=entity(3,'strategic_region = { id = 3 provinces = { 6 } naval_terrain = ocean }',[6],'region');
const o={states:new Map([[1,a],[2,b]]),regions:new Map([[2,r],[3,z]]),province:id=>provinces.get(id),stateNames:new Map([['english',new Map()]]),regionNames:new Map([['english',new Map()]]),categories:[{key:'urban',path:'common/state_category/a.txt',raw:'urban = { local_building_slots = 6 }'}],tags:['SYN'],capitalReady:true,capitalStates:new Set()};
function payload(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
function row(e,modified,kind='state',deleted=false){return {source:e.source,original:e.raw,modified,new_file:false,deleted,[kind+'_id']:e.id,names:[]};}
function fresh(id,modified,kind='state'){return {source:(kind==='state'?'history/states/':'map/strategicregions/')+id+'-Editor.txt',original:'',modified,new_file:true,deleted:false,[kind+'_id']:id,names:[{language:'english',value:'New'}]};}
test('state transfer and split are byte-exact; unrelated changes cannot be injected',()=>{
 const moved=transferProvince(a,b,2),data=payload();data.changes=[row(a,moved.source.raw),row(b,moved.target.raw)];let plan=planTopologyCheckpoint(JSON.stringify(data),o);assert.deepEqual(plan.states[0].after.members,[1]);assert.deepEqual(plan.states[1].after.members,[3,2]);assert.equal(a.members.length,2);
 data.changes[1].modified=moved.target.raw.replace('manpower = 20','manpower = 30');assert.throws(()=>planTopologyCheckpoint(JSON.stringify(data),o));
 const split=splitState(a,[2],{id:3,owner:'SYN',category:'urban',manpower:'10'});data.changes=[row(a,split.source.raw),fresh(3,split.target.raw)];plan=planTopologyCheckpoint(JSON.stringify(data),o);assert.equal(plan.states[1].before,undefined);assert.equal(plan.states[1].after.nameOverrides.english,'New');
 data.changes[1].state_id=4;assert.throws(()=>planTopologyCheckpoint(JSON.stringify(data),o));
});
test('state merge preserves target and refuses capital deletion',()=>{
 const data=payload(),m=mergeStates(b,a);data.changes=[row(b,'','state',true),row(a,m.raw)];
 assert.equal(planTopologyCheckpoint(JSON.stringify(data),o).states[0].after,undefined);
 assert.throws(()=>planTopologyCheckpoint(JSON.stringify(data),{...o,capitalStates:new Set([2])}));
});
test('strategic region transfer, split and highest merge are reconstructed',()=>{
 const data=payload(),from=regionMembers(r,[4]),to=regionMembers(z,[6,5]);data.regionChanges=[row(r,from.raw,'region'),row(z,to.raw,'region')];
 assert.deepEqual(planTopologyCheckpoint(JSON.stringify(data),o).regions[1].after.members,[6,5]);
 const split=newRegion(r,4,[5],true);data.regionChanges=[row(r,from.raw,'region'),fresh(4,split.raw,'region')];assert.equal(planTopologyCheckpoint(JSON.stringify(data),o).regions[1].after.id,4);
 const m=regionMembers(r,[4,5,6]);data.regionChanges=[row(z,'','region',true),row(r,m.raw,'region')];assert.equal(planTopologyCheckpoint(JSON.stringify(data),o).regions[0].after,undefined);
 data.placementChanges=[{path:'map/cities.txt',original:'a',modified:'b'}];assert.throws(()=>planTopologyCheckpoint(JSON.stringify(data),o));
});
