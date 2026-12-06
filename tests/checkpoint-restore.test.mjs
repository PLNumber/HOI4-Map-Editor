import test from 'node:test';
import assert from 'node:assert/strict';
import {planMapRestore} from '../src/checkpoint-restore.ts';
import {patchBaseStateBatch} from '../src/state-base-edit.ts';
function payload(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
const raw='state = { id = 1 name = STATE_1 manpower = 20 provinces = { 1 } history = { owner = SYN } }';
const state={id:1,source:'history/states/1-Synthetic.txt',raw,name:'STATE_1',lossy_utf8:false,manpower:'20',local_supplies:null};
const props={terrain:'plains',continent:'1'};
const options={states:new Map([[1,state]]),definitions:new Map([[1,props]]),province:id=>id===1?{...props,id,kind:'land'}:undefined,catalog:{terrains:['plains','forest'],continents:['1','2']},nameCatalogs:new Map([['english',new Map([[1,'Old']])]])};
function fixture(){const data=payload();data.changes=[{source:state.source,original:raw,modified:patchBaseStateBatch(raw,1,[{key:'manpower',value:'40'},{key:'local_supplies',value:'2'}]),new_file:false,deleted:false,state_id:1,names:[{language:'english',value:'New'}]}];data.definitionChanges=[{id:1,original:props,modified:{terrain:'forest',continent:'1'}}];return data;}
test('map restoration reconstructs supported state and province changes without mutating baseline',()=>{const result=planMapRestore(JSON.stringify(fixture()),options);assert.equal(result.states[0].after.manpower,'40');assert.equal(result.states[0].after.local_supplies,'2');assert.deepEqual(result.states[0].after.nameOverrides,{english:'New'});assert.equal(result.definitions[0].after.terrain,'forest');assert.equal(state.raw,raw);assert.equal(props.terrain,'plains');});
test('map restoration rejects unsupported, stale and duplicate data before publication',()=>{for(const mutate of [d=>d.characterDrafts.push({}),d=>d.changes[0].modified=d.changes[0].modified.replace('owner = SYN','owner = OTHER'),d=>d.changes[0].original+=' ',d=>d.changes[0].deleted=true,d=>d.changes[0].names[0].province_id=1,d=>d.definitionChanges.push(d.definitionChanges[0]),d=>d.definitionChanges[0].modified.terrain='unknown']){const data=fixture();mutate(data);assert.throws(()=>planMapRestore(JSON.stringify(data),options));}assert.equal(state.raw,raw);assert.equal(props.terrain,'plains');});

test('restore state category, resources, state buildings and politics through original editors',async()=>{
 const {patchStateProperties}=await import('../src/state-category-edit.ts');
 const {patchStateResources}=await import('../src/state-resource-edit.ts');
 const {patchStateBuildings}=await import('../src/state-building-edit.ts');
 const {patchStatePolitics}=await import('../src/state-politics-edit.ts');
 const catalogs={categories:[{key:'urban',path:'common/state_category/synthetic.txt',raw:'urban = { local_building_slots = 6 }'}],resources:[{key:'steel',path:'common/resources/synthetic.txt'}],buildings:[{key:'factory',path:'common/buildings/synthetic.txt',raw:'factory = { level_cap = { state_max = 5 } }'}],tags:['SYN','NEW']};
 let modified=patchStateProperties(raw,1,catalogs.categories,[{key:'state_category',value:'urban'},{key:'impassable',value:'yes'}]);
 modified=patchStateResources(modified,1,catalogs.resources,[{key:'steel',value:'10'}]);
 modified=patchStateBuildings(modified,1,catalogs.buildings,[{key:'factory',value:'3'}]);
 modified=patchStatePolitics(modified,1,catalogs.tags,[{key:'owner',values:['NEW']}]);
 const data=payload();data.changes=[{source:state.source,original:raw,modified,new_file:false,deleted:false,state_id:1,names:[]}];
 const o={...options,stateCatalogs:catalogs};const result=planMapRestore(JSON.stringify(data),o);
 assert.equal(result.states[0].after.raw,modified);assert.equal(result.states[0].after.category,'urban');assert.equal(result.states[0].after.impassable,'yes');assert.equal(result.states[0].after.base_owner,'NEW');
 data.changes[0].modified=modified.replace('factory = 3','factory = 9');assert.throws(()=>planMapRestore(JSON.stringify(data),o));
});
test('region restoration permits canonical names and naval terrain, not topology or weather',async()=>{
 const {patchSeaFields}=await import('../src/region-topology.ts');
 const raw='strategic_region = { id = 1 name = "STRATEGICREGION_1" provinces = { 2 } naval_terrain = ocean }';
 const region={id:1,source:'map/strategicregions/1-Synthetic.txt',raw,name:'STRATEGICREGION_1',lossy_utf8:false,members:[2]};
 const data=payload();const modified=patchSeaFields(raw,'deep_ocean',['ocean','deep_ocean'],undefined);
 data.regionChanges=[{source:region.source,original:raw,modified,new_file:false,deleted:false,region_id:1,names:[{language:'english',value:'New Sea'}]}];
 const o={...options,regions:new Map([[1,region]]),regionNameCatalogs:new Map([['english',new Map([[1,'Old Sea']])]]),navalCatalog:['ocean','deep_ocean'],isSeaRegion:()=>true};
 const result=planMapRestore(JSON.stringify(data),o);assert.equal(result.regions[0].after.raw,modified);assert.equal(result.regions[0].after.nameOverrides.english,'New Sea');
 data.regionChanges[0].modified=modified.replace('provinces = { 2 }','provinces = { 3 }');assert.throws(()=>planMapRestore(JSON.stringify(data),o));
});

test('restore province facilities, victory points, VP names and dated history',async()=>{
 const {patchProvinceBuildings}=await import('../src/province-building-edit.ts');
 const {patchVictoryPoint}=await import('../src/victory-point-edit.ts');
 const {patchStateHistory}=await import('../src/state-history-edit.ts');
 const province={...props,id:1,kind:'land',coastal:'yes',state:1};
 const buildings=[{key:'naval_base',path:'common/buildings/synthetic.txt',raw:'naval_base = { type = province level_cap = { province_max = 10 state_max = 10 } only_coastal = yes }'}];
 const stateCatalogs={categories:[],resources:[],buildings,tags:['SYN']};
 let modified=patchProvinceBuildings(raw,1,province,buildings,[{key:'naval_base',value:'3'}]);
 modified=patchVictoryPoint(modified,1,province,'5');
 modified=patchStateHistory(modified,1,[{date:'1939.1.1',value:'{ owner = SYN }'}]);
 const data=payload();data.changes=[{source:state.source,original:raw,modified,new_file:false,deleted:false,state_id:1,names:[{language:'english',province_id:1,value:'Harbor'}]}];
 const o={...options,stateCatalogs,province:id=>id===1?province:undefined,vpNameCatalogs:new Map([['english',new Map([[1,'Old Harbor']])]])};
 const result=planMapRestore(JSON.stringify(data),o);
 assert.equal(result.states[0].after.raw,modified);assert.deepEqual(result.states[0].after.vpNameOverrides,{'1':{english:'Harbor'}});
 assert.throws(()=>planMapRestore(JSON.stringify(data),{...o,province:id=>id===1?{...province,coastal:'no'}:undefined}));
 data.changes[0].names[0].province_id=2;assert.throws(()=>planMapRestore(JSON.stringify(data),o));
 data.changes[0].names[0].province_id=1;data.changes[0].modified=modified.replace('naval_base = 3','naval_base = 99');assert.throws(()=>planMapRestore(JSON.stringify(data),o));
});

test('file restore preflight preserves exact baselines and rejects duplicates and unknown paths',async()=>{
 const {planFileRestore}=await import('../src/checkpoint-restore.ts');
 const paths=['map/railways.txt','map/supply_nodes.txt'],original='1 2 1 2\n',modified='2 2 1 2\n',record={path:paths[0],original,modified};
 const baseline=new Map([[paths[0],original]]);
 assert.deepEqual(planFileRestore([record],paths,baseline),[{id:1,before:original,after:modified}]);
 assert.throws(()=>planFileRestore([record,record],paths,baseline));
 assert.throws(()=>planFileRestore([{...record,path:'../bad'}],paths,baseline,true));
 assert.throws(()=>planFileRestore([record],paths,new Map()));
 assert.deepEqual(planFileRestore([record],paths,new Map(),true),[{id:1,before:original,after:modified}]);
});
test('restore existing weather slots without accepting unsupported region text',async()=>{
 const {patchWeather}=await import('../src/region-weather-edit.ts');
 const raw='strategic_region = { id = 1 name = "STRATEGICREGION_1" provinces = { 2 } weather = { period = { temperature = { 0 10 } } } }';
 const region={id:1,source:'map/strategicregions/1-Synthetic.txt',raw,name:'STRATEGICREGION_1',lossy_utf8:false,members:[2]};
 const data=payload();const modified=patchWeather(raw,[{period:0,key:'temperature',value:'-2 12'}]);
 data.regionChanges=[{source:region.source,original:raw,modified,new_file:false,deleted:false,region_id:1,names:[]}];
 const o={...options,regions:new Map([[1,region]]),navalCatalog:[]};
 assert.equal(planMapRestore(JSON.stringify(data),o).regions[0].after.raw,modified);
 data.regionChanges[0].modified=modified.replace('temperature = { -2 12 }','temperature = { -2 300 }');
 assert.throws(()=>planMapRestore(JSON.stringify(data),o));
});

test('environment restoration validates exact pixels, palette and protected river indices',async()=>{
 const {environmentRestoreRecords,planEnvironmentRestore}=await import('../src/checkpoint-restore.ts');
 const base={map:{width:3,height:1,pixels:Uint8Array.from([0,254,255]),palette:[]},allowed:new Set([0,1,255])};
 const before=new Map(),bases=new Map([['rivers',base]]),drafts=new Map([['rivers',before]]);
 const row={layer:'rivers',pixels:[{index:0,original:0,modified:1}]};
 const records=environmentRestoreRecords([row]);const plan=planEnvironmentRestore(records,bases,drafts);
 assert.equal(plan[0].id,3);assert.equal(plan[0].before,before);assert.deepEqual([...plan[0].after],[[0,1]]);assert.equal(before.size,0);
 assert.throws(()=>environmentRestoreRecords([row,row]));
 assert.throws(()=>environmentRestoreRecords([{...row,pixels:[row.pixels[0],row.pixels[0]]}]));
 assert.throws(()=>planEnvironmentRestore(environmentRestoreRecords([{...row,pixels:[{index:1,original:254,modified:1}]}]),bases,drafts));
 assert.throws(()=>planEnvironmentRestore(environmentRestoreRecords([{...row,pixels:[{index:0,original:1,modified:255}]}]),bases,drafts));
 assert.throws(()=>planEnvironmentRestore(environmentRestoreRecords([{...row,pixels:[{index:0,original:0,modified:2}]}]),bases,drafts));
 const data=payload();data.environmentChanges=[row];assert.deepEqual(planMapRestore(JSON.stringify(data),options).environment,[row]);
});

test('inland raster restore validates original pixels, preserved province IDs and prohibited combinations',async()=>{
 const {rasterRestoreRecords,planRasterRestore}=await import('../src/checkpoint-restore.ts');
 const grid={width:5,height:4,ids:Uint32Array.from(Array.from({length:20},(_,i)=>i%5<2?1:2))};
 const land=new Set([1,2]),areas=new Map([[1,8],[2,12]]),before=new Map();
 const row={index:7,original:2,modified:1},records=rasterRestoreRecords([row]);
 assert.deepEqual([...planRasterRestore(records,grid,before,land,areas)[0].after],[[7,1]]);
 assert.equal(before.size,0);
 assert.throws(()=>rasterRestoreRecords([row,row]));
 assert.throws(()=>planRasterRestore([{...row,original:1}],grid,before,land,areas));
 assert.throws(()=>planRasterRestore([{...row,index:2}],grid,before,land,areas));
 assert.throws(()=>planRasterRestore([{...row,modified:3}],grid,before,land,areas));
 const data=payload();data.pixelChanges=[row];assert.deepEqual(planMapRestore(JSON.stringify(data),options).pixels,[row]);
 data.transportChanges=[{path:'map/railways.txt',original:'a',modified:'b'}];assert.throws(()=>planMapRestore(JSON.stringify(data),options));
});
