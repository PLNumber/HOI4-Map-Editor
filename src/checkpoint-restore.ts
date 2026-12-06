import {MAX_PIXEL_EDITS,validateRasterDraft,type PixelChange,type RasterDraft} from './province-raster-edit.ts';
import type {Grid} from './spatial-audit.ts';
import {ENV_LAYERS,MAX_ENV_PIXELS,validateEnvironmentDraft,type EnvironmentLayer,type EnvironmentBase,type EnvironmentDraft,type EnvironmentChange} from './environment-edit.ts';
import {TRANSPORT_PATHS,type TransportPath} from './transport-edit.ts';
import {PLACEMENT_PATHS,type PlacementPath} from './placement-edit.ts';
import {weatherSlots,patchWeather} from './region-weather-edit.ts';
import {directNode} from './script-document.ts';
import {victoryPointSlot,patchVictoryPoint} from './victory-point-edit.ts';
import {provinceBuildingSlots,patchProvinceBuildings,type ProvinceTarget} from './province-building-edit.ts';
import {historySlots,patchStateHistory,type HistoryChange} from './state-history-edit.ts';
import {propertySlots,patchStateProperties,type CategoryDefinition} from './state-category-edit.ts';
import {resourceSlots,patchStateResources,type ResourceDefinition} from './state-resource-edit.ts';
import {stateBuildingSlots,patchStateBuildings,type BuildingDefinition} from './state-building-edit.ts';
import {politicalSlots,patchStatePolitics} from './state-politics-edit.ts';
import {regionNavalTerrain,patchRegionTerrain,regionNameKey} from './region-edit.ts';
import {regionFields,readRegion,patchSeaFields} from './region-topology.ts';
import {checkpointSummary} from './checkpoint-preview.ts';
import {baseSlots,patchBaseStateBatch} from './state-base-edit.ts';
import {directFields} from './state-edit.ts';
import {GAME_LANGUAGES,updateNames,stateNameKey,type NameOverrides,type NameCatalog,type GameLanguage} from './state-localisation.ts';
import {validateProvinceProperties,type ProvinceProperties,type DefinitionProvince,type provincePropertyCatalog} from './province-definition-edit.ts';
import type {EditReplacement} from './edit-transaction.ts';
type StateBaseline={id:number;source:string;raw:string;name:string|null;lossy_utf8:boolean;manpower:string|null;local_supplies:string|null;nameOverrides?:NameOverrides;vpNameOverrides?:Record<string,NameOverrides>};
type StateCatalogs={categories:readonly CategoryDefinition[];resources:readonly ResourceDefinition[];buildings:readonly BuildingDefinition[];tags:readonly string[]};
type RegionBaseline={id:number;source:string;raw:string;name:string|null;lossy_utf8:boolean;members:number[];nameOverrides?:NameOverrides};
type Slot<K extends string>={key:K;value:string|null;issue:string|null};
function differences<K extends string>(old:readonly Slot<K>[],next:readonly Slot<K>[]){
 return old.flatMap(s=>{const target=next.find(n=>n.key===s.key);if(!target)throw Error('Missing restore slot');if(s.issue||target.issue){if(s.issue!==target.issue||s.value!==target.value)throw Error('Unsupported field: '+s.key);return [];}return s.value===target.value?[]:[{key:s.key,value:target.value}];});
}
type RestoreProvince=DefinitionProvince&Partial<ProvinceTarget>&{state?:number|null};
type ProvinceLookup=(id:number)=>RestoreProvince|undefined;
function restoreProvince(lookup:ProvinceLookup,id:number,state:number):ProvinceTarget{
 const p=lookup(id);if(!p||p.id!==id||p.kind!=='land'||p.state!==state||typeof p.coastal!=='string')throw Error('Invalid restore province: '+id);
 return {id:p.id,kind:p.kind,coastal:p.coastal};
}
function historyChanges(raw:string,target:string,id:number):HistoryChange[]{
 const old=new Map(historySlots(raw,id).map(s=>[s.date,s])),next=new Map(historySlots(target,id).map(s=>[s.date,s]));
 return [...new Set([...old.keys(),...next.keys()])].flatMap(date=>{
  const a=old.get(date),b=next.get(date);
  if(a?.value===b?.value&&a?.issue===b?.issue)return [];
  if(a?.issue||b?.issue)throw Error('Unsupported history date: '+date);
  return [{date,value:b?.value??null}];
 });
}
function provinceBlockIds(raw:string,kind:'facilities'|'vp'):number[]{
 const parent=directNode(raw,kind==='facilities'?['state','history','buildings']:['state','history']);
 return (parent?.children??[]).flatMap(n=>{
  const token=kind==='facilities'?n.key:n.key==='victory_points'&&n.children?.[0]?raw.slice(n.children[0].valueStart,n.children[0].valueEnd):null;
  return token&&/^[1-9]\d*$/.test(token)&&Number.isSafeInteger(Number(token))?[Number(token)]:[];
 });
}
function reconstructState(raw:string,target:string,id:number,catalogs:StateCatalogs|undefined,lookup:ProvinceLookup){
 if(raw===target)return;

 const operations:((raw:string,reverse:boolean)=>string)[]=[];
 const base=differences(baseSlots(raw,id),baseSlots(target,id));
 operations.push((s,r)=>patchBaseStateBatch(s,id,r?base.slice().reverse():base));
 if(catalogs){
  const props=differences(propertySlots(raw,id),propertySlots(target,id));
  operations.push((s,r)=>patchStateProperties(s,id,catalogs.categories,r?props.slice().reverse():props));
  // Unsupported unchanged blocks are preserved; final byte equality detects any unhandled edit.
  try{const changes=differences(resourceSlots(raw,id,catalogs.resources),resourceSlots(target,id,catalogs.resources));operations.push((s,r)=>patchStateResources(s,id,catalogs.resources,r?changes.slice().reverse():changes));}catch{/* fail closed by equality below */}
  try{const changes=differences(stateBuildingSlots(raw,id,catalogs.buildings),stateBuildingSlots(target,id,catalogs.buildings));operations.push((s,r)=>patchStateBuildings(s,id,catalogs.buildings,r?changes.slice().reverse():changes));}catch{/* fail closed by equality below */}
  // Restrict candidate provinces to explicitly present direct blocks; unchanged unsupported
  // blocks may be left alone, but any unhandled change fails exact script equality.
  try{
   const facilities=[...new Set([...provinceBlockIds(raw,'facilities'),...provinceBlockIds(target,'facilities')])].flatMap(pid=>{
    const path=['state','history','buildings',String(pid)],a=directNode(raw,path),b=directNode(target,path);
    if((a?raw.slice(a.start,a.end):null)===(b?target.slice(b.start,b.end):null))return [];
    const province=restoreProvince(lookup,pid,id),changes=differences(provinceBuildingSlots(raw,id,province,catalogs.buildings),provinceBuildingSlots(target,id,province,catalogs.buildings));
    return [{province,changes}];
   });
   operations.push((s,r)=>{for(const f of r?facilities.slice().reverse():facilities)s=patchProvinceBuildings(s,id,f.province,catalogs.buildings,r?f.changes.slice().reverse():f.changes);return s;});
  }catch{/* exact replay rejects changes that cannot be validated */}
  try{const next=politicalSlots(target,id);const changes=politicalSlots(raw,id).flatMap(s=>{const t=next.find(n=>n.key===s.key)!;if(s.issue||t.issue){if(s.issue!==t.issue)throw Error('Unsupported politics');return [];}return JSON.stringify(s.values)===JSON.stringify(t.values)?[]:[{key:s.key,values:t.values}];});operations.push((s,r)=>patchStatePolitics(s,id,catalogs.tags,r?changes.slice().reverse():changes));}catch{/* fail closed by equality below */}
 }
 try{
  const changes=[...new Set([...provinceBlockIds(raw,'vp'),...provinceBlockIds(target,'vp')])].flatMap(pid=>{
   const province=restoreProvince(lookup,pid,id),a=victoryPointSlot(raw,id,province),b=victoryPointSlot(target,id,province);
   if(a.value===b.value&&a.issue===b.issue)return [];
   if(a.issue||b.issue)throw Error('Unsupported victory point: '+pid);
   return [{province,value:b.value}];
  });
  operations.push((s,r)=>{for(const change of r?changes.slice().reverse():changes)s=patchVictoryPoint(s,id,change.province,change.value);return s;});
 }catch{/* exact replay rejects changes that cannot be validated */}
 try{const changes=historyChanges(raw,target,id);operations.push((s,r)=>patchStateHistory(s,id,r?changes.slice().reverse():changes));}catch{/* exact replay rejects changes that cannot be validated */}
 // Bounded replay: normal and reverse domain/slot orders, not arbitrary script injection.
 for(const reverseGroups of [false,true])for(const reverseFields of [false,true]){
  try{let candidate=raw;for(const apply of reverseGroups?operations.slice().reverse():operations)candidate=apply(candidate,reverseFields);if(candidate===target)return;}catch{/* alternate order */}
 }
 throw Error('State contains unsupported or non-reproducible changes: '+id);
}
function object(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid checkpoint record');return v as Record<string,unknown>;}
function exact(v:Record<string,unknown>,keys:readonly string[]){if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(v,k)))throw Error('Unexpected checkpoint record fields');}
function idOf(v:unknown):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<=0)throw Error('Invalid checkpoint ID');return v;}
function properties(v:unknown):ProvinceProperties{const o=object(v);exact(o,['terrain','continent']);if(typeof o.terrain!=='string'||typeof o.continent!=='string')throw Error('Invalid province properties');return {terrain:o.terrain,continent:o.continent};}
export function mapRestorePayload(raw:string){
 checkpointSummary(raw);
 const value=object(JSON.parse(raw));
 for(const [key,v] of Object.entries(value))if(key!=='changes'&&key!=='definitionChanges'&&key!=='regionChanges'&&key!=='transportChanges'&&key!=='placementChanges'&&key!=='environmentChanges'&&key!=='pixelChanges'&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Unsupported checkpoint domain: '+key);
 const states=value.changes as unknown[],definitions=value.definitionChanges as unknown[],regions=value.regionChanges as unknown[],transport=value.transportChanges as unknown[],placement=value.placementChanges as unknown[],environment=value.environmentChanges as unknown[],pixels=value.pixelChanges as unknown[];
 if(states.length>5000||definitions.length>50000||regions.length>5000||transport.length>TRANSPORT_PATHS.length||placement.length>PLACEMENT_PATHS.length||environment.length>ENV_LAYERS.length||pixels.length>MAX_PIXEL_EDITS||!states.length&&!definitions.length&&!regions.length&&!transport.length&&!placement.length&&!environment.length&&!pixels.length)throw Error('No supported changes or too many records');
 if(pixels.length&&(transport.length||placement.length))throw Error('Raster restoration cannot coexist with transport or placement changes');
 return {states,definitions,regions,transport,placement,environment,pixels};
}
// Structural preflight only. Native preparation must succeed on the same immutable checkpoint before publication.
export function planFileRestore<P extends string>(records:readonly unknown[],paths:readonly P[],originals:ReadonlyMap<P,string>,allowUnloaded=false):EditReplacement<string>[] {
 const seen=new Set<number>();return records.map(item=>{const row=object(item);exact(row,['path','original','modified']);const id=paths.indexOf(row.path as P)+1;if(id<=0||seen.has(id)||typeof row.original!=='string'||typeof row.modified!=='string'||row.original===row.modified||row.modified.length>16*1024*1024||row.original.length>16*1024*1024||row.modified.includes('\0'))throw Error('Invalid map file checkpoint');const old=originals.get(paths[id-1]);if(old===undefined?!allowUnloaded:old!==row.original)throw Error('Stale or unavailable map file baseline: '+paths[id-1]);seen.add(id);return {id,before:row.original,after:row.modified};});
}
// Validate the checkpoint schema before loading any bitmap. Native validation is still required.
export function rasterRestoreRecords(records:readonly unknown[]):PixelChange[]{
 if(records.length>MAX_PIXEL_EDITS)throw Error('Too many raster pixels');
 const seen=new Set<number>();
 return records.map(item=>{
  const row=object(item);exact(row,['index','original','modified']);
  const index=row.index,original=idOf(row.original),modified=idOf(row.modified);
  if(typeof index!=='number'||!Number.isSafeInteger(index)||index<0||seen.has(index)||original>0xffffffff||modified>0xffffffff||original===modified)throw Error('Invalid raster checkpoint pixel');
  seen.add(index);return {index,original,modified};
 });
}
export function planRasterRestore(records:readonly PixelChange[],grid:Grid|null,before:RasterDraft,land:ReadonlySet<number>,areas:ReadonlyMap<number,number>):EditReplacement<RasterDraft>[]{
 if(!records.length)return [];
 if(!grid||before.size)throw Error('Raster baseline unavailable or session dirty');
 const after=new Map<number,number>();
 for(const p of records){if(after.has(p.index)||grid.ids[p.index]!==p.original)throw Error('Stale or duplicate raster pixel');after.set(p.index,p.modified);}
 validateRasterDraft(grid,after,land,areas);
 return [{id:1,before,after}];
}
export function environmentRestoreRecords(records:readonly unknown[]):EnvironmentChange[]{
 const layers=new Set<EnvironmentLayer>();
 return records.map(item=>{
  const row=object(item);exact(row,['layer','pixels']);const layer=row.layer as EnvironmentLayer;
  if(!ENV_LAYERS.includes(layer)||layers.has(layer)||!Array.isArray(row.pixels)||!row.pixels.length||row.pixels.length>MAX_ENV_PIXELS)throw Error('Invalid environment checkpoint layer');
  layers.add(layer);const seen=new Set<number>();
  const pixels=row.pixels.map(item=>{const p=object(item);exact(p,['index','original','modified']);
   const index=p.index,original=p.original,modified=p.modified;
   if(typeof index!=='number'||!Number.isSafeInteger(index)||index<0||seen.has(index)||typeof original!=='number'||!Number.isInteger(original)||original<0||original>255||typeof modified!=='number'||!Number.isInteger(modified)||modified<0||modified>255||original===modified)throw Error('Invalid environment checkpoint pixel');
   seen.add(index);return {index,original,modified};
  });
  return {layer,pixels};
 });
}
export function planEnvironmentRestore(records:readonly EnvironmentChange[],bases:ReadonlyMap<EnvironmentLayer,EnvironmentBase>,drafts:ReadonlyMap<EnvironmentLayer,EnvironmentDraft>):EditReplacement<EnvironmentDraft>[]{
 return records.map(record=>{
  const base=bases.get(record.layer),before=drafts.get(record.layer);
  if(!base||!before||before.size)throw Error('Environment source unavailable or session dirty');
  const after=new Map<number,number>();
  for(const p of record.pixels){if(base.map.pixels[p.index]!==p.original||after.has(p.index))throw Error('Stale or duplicate environment pixel');after.set(p.index,p.modified);}
  validateEnvironmentDraft(base,record.layer,after);
  return {id:ENV_LAYERS.indexOf(record.layer)+1,before,after};
 });
}
export function planMapRestore<T extends StateBaseline,U extends RegionBaseline>(raw:string,options:{states:ReadonlyMap<number,T>;definitions:ReadonlyMap<number,ProvinceProperties>;province:ProvinceLookup;catalog:ReturnType<typeof provincePropertyCatalog>;nameCatalogs:ReadonlyMap<GameLanguage,NameCatalog>;vpNameCatalogs?:ReadonlyMap<GameLanguage,NameCatalog>;stateCatalogs?:StateCatalogs;regions?:ReadonlyMap<number,U>;regionNameCatalogs?:ReadonlyMap<GameLanguage,NameCatalog>;navalCatalog?:readonly string[];isSeaRegion?:(region:U)=>boolean;transportOriginals?:ReadonlyMap<TransportPath,string>;placementOriginals?:ReadonlyMap<PlacementPath,string>}):{states:EditReplacement<T>[];definitions:EditReplacement<ProvinceProperties>[];regions:EditReplacement<U>[];transport:EditReplacement<string>[];placement:EditReplacement<string>[];environment:EnvironmentChange[];pixels:PixelChange[]}{
 const payload=mapRestorePayload(raw),states:EditReplacement<T>[]=[],definitions:EditReplacement<ProvinceProperties>[]=[],stateIds=new Set<number>(),provinceIds=new Set<number>(),regions:EditReplacement<U>[]=[],regionIds=new Set<number>();
 for(const item of payload.states){
  const row=object(item);exact(row,['source','original','modified','new_file','deleted','state_id','names']);
  const id=idOf(row.state_id),before=options.states.get(id);
  if(stateIds.has(id)||!before||before.lossy_utf8||row.source!==before.source||row.original!==before.raw||row.new_file!==false||row.deleted!==false||typeof row.modified!=='string'||!Array.isArray(row.names))throw Error('Unsupported or stale state checkpoint: '+id);
  stateIds.add(id);
  reconstructState(before.raw,row.modified,id,options.stateCatalogs,options.province);
  const nameOverrides:NameOverrides={},vpNameOverrides:Record<string,NameOverrides>={};
  const nameDraft:NameOverrides={},vpDrafts=new Map<number,NameOverrides>();
  for(const item of row.names){
   const n=object(item),isVp=Object.prototype.hasOwnProperty.call(n,'province_id');
   exact(n,isVp?['language','value','province_id']:['language','value']);
   const lang=n.language as GameLanguage;if(!GAME_LANGUAGES.includes(lang)||typeof n.value!=='string')throw Error('Invalid localisation record: '+id);
   let draft=nameDraft;
   if(isVp){
    const pid=idOf(n.province_id);restoreProvince(options.province,pid,id);
    if(!options.vpNameCatalogs)throw Error('Victory point name catalog unavailable');
    draft=vpDrafts.get(pid)??{};vpDrafts.set(pid,draft);
   }
   if(Object.prototype.hasOwnProperty.call(draft,lang))throw Error('Duplicate localisation: '+id);
   draft[lang]=n.value;
  }
  if(Object.keys(nameDraft).length){
   if(!stateNameKey(id,before.name)||[...options.states.values()].some(s=>s.id!==id&&s.name===before.name))throw Error('Noncanonical state name: '+id);
   Object.assign(nameOverrides,updateNames({},nameDraft,options.nameCatalogs,id));
   if(Object.keys(nameOverrides).length!==Object.keys(nameDraft).length)throw Error('Unchanged or invalid state name: '+id);
  }
  for(const [pid,draft] of vpDrafts){
   const next=updateNames({},draft,options.vpNameCatalogs!,pid);
   if(Object.keys(next).length!==Object.keys(draft).length)throw Error('Unchanged or invalid victory point name: '+pid);
   vpNameOverrides[String(pid)]=next;
  }
  if(row.modified===before.raw&&!Object.keys(nameOverrides).length&&!vpDrafts.size)throw Error('Unchanged state checkpoint: '+id);
  const parsed=directFields(row.modified,id);
  const after={...before,...parsed,raw:row.modified,nameOverrides,vpNameOverrides,manpower:parsed.fields.find(f=>f.key==='manpower')?.value??null,local_supplies:parsed.fields.find(f=>f.key==='local_supplies')?.value??null};
  // Match the live editor's projections only for changed direct fields.
  if(options.stateCatalogs){
   const old=propertySlots(before.raw,id),next=propertySlots(row.modified,id);
   const changed=(key:string)=>old.find(s=>s.key===key)?.value!==next.find(s=>s.key===key)?.value;
   if(changed('state_category'))Object.assign(after,{category:parsed.fields.find(f=>f.key==='state_category')?.value??null});
   if(changed('impassable'))Object.assign(after,{impassable:parsed.fields.find(f=>f.key==='impassable')?.value??null});
   try{const oldOwner=politicalSlots(before.raw,id).find(s=>s.key==='owner'),newOwner=politicalSlots(row.modified,id).find(s=>s.key==='owner');if(JSON.stringify(oldOwner?.values)!==JSON.stringify(newOwner?.values))Object.assign(after,{base_owner:parsed.history.find(f=>f.key==='owner')?.value??null});}catch{/* unchanged unsupported history */}
  }
  states.push({id,before,after});
 }
 for(const item of payload.definitions){
  const row=object(item);exact(row,['id','original','modified']);const id=idOf(row.id),before=options.definitions.get(id),p=options.province(id),original=properties(row.original),modified=properties(row.modified);
  if(provinceIds.has(id)||!before||!p||p.terrain!==before.terrain||p.continent!==before.continent||original.terrain!==before.terrain||original.continent!==before.continent||modified.terrain===before.terrain&&modified.continent===before.continent)throw Error('Stale or duplicate province checkpoint: '+id);
  provinceIds.add(id);definitions.push({id,before,after:validateProvinceProperties(p,modified,options.catalog)});
 }
 for(const item of payload.regions){
  const row=object(item);exact(row,['source','original','modified','new_file','deleted','region_id','names']);
  const id=idOf(row.region_id),before=options.regions?.get(id);
  if(regionIds.has(id)||!before||before.lossy_utf8||row.source!==before.source||row.original!==before.raw||row.new_file!==false||row.deleted!==false||typeof row.modified!=='string'||!Array.isArray(row.names))throw Error('Unsupported or stale region checkpoint: '+id);
  regionIds.add(id);const members=readRegion(row.modified,id);
  if(JSON.stringify(members)!==JSON.stringify(before.members))throw Error('Region topology restoration unsupported: '+id);
  if(row.modified!==before.raw){
   const old=regionNavalTerrain(before.raw),next=regionNavalTerrain(row.modified);
   if(old.issue||next.issue||!options.navalCatalog)throw Error('Unsupported naval terrain: '+id);
   const terrain=(s:string)=>old.value===next.value?s:options.isSeaRegion?.(before)?patchSeaFields(s,next.value,options.navalCatalog!,undefined):next.value!==null?patchRegionTerrain(s,id,next.value,options.navalCatalog!):s;
   let edits:ReturnType<typeof weatherSlots>[number]=[];
   try{const a=weatherSlots(before.raw).flat(),b=weatherSlots(row.modified).flat();if(a.length===b.length)edits=b.filter(x=>a.some(y=>y.period===x.period&&y.key===x.key&&y.value!==x.value));}catch{/* unsupported weather retained if untouched */}
   const weather=(s:string)=>edits.length?patchWeather(s,edits):s;
   let matched=false;for(const reverse of [false,true]){try{if((reverse?terrain(weather(before.raw)):weather(terrain(before.raw)))===row.modified){matched=true;break;}}catch{/* alternative ordering */}}
   if(!matched)throw Error('Unsupported region script change: '+id);
  }
  const names:NameOverrides={};
  if(row.names.length){
   if(!options.regionNameCatalogs||!regionNameKey(id,before.name)||[...options.regions!.values()].some(r=>r.id!==id&&r.name===before.name))throw Error('Noncanonical region name: '+id);
   const draft:NameOverrides={};
   for(const item of row.names){const n=object(item);exact(n,['language','value']);const lang=n.language as GameLanguage;if(!GAME_LANGUAGES.includes(lang)||typeof n.value!=='string'||Object.prototype.hasOwnProperty.call(draft,lang))throw Error('Invalid region name');draft[lang]=n.value;}
   Object.assign(names,updateNames({},draft,options.regionNameCatalogs,id));
   if(Object.keys(names).length!==row.names.length)throw Error('Unchanged or invalid region name: '+id);
  }
  if(row.modified===before.raw&&!Object.keys(names).length)throw Error('Unchanged region checkpoint: '+id);
  regions.push({id,before,after:{...before,raw:row.modified,nameOverrides:names,...(row.modified===before.raw?{}:{fields:regionFields(row.modified)})}});
 }
 const transport=planFileRestore(payload.transport,TRANSPORT_PATHS,options.transportOriginals??new Map());
 const placement=planFileRestore(payload.placement,PLACEMENT_PATHS,options.placementOriginals??new Map(),true);
 return {states,definitions,regions,transport,placement,environment:environmentRestoreRecords(payload.environment),pixels:rasterRestoreRecords(payload.pixels)};
}
