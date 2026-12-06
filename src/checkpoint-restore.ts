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
 for(const [key,v] of Object.entries(value))if(key!=='changes'&&key!=='definitionChanges'&&key!=='regionChanges'&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Unsupported checkpoint domain: '+key);
 const states=value.changes as unknown[],definitions=value.definitionChanges as unknown[],regions=value.regionChanges as unknown[];
 if(states.length>5000||definitions.length>50000||regions.length>5000||!states.length&&!definitions.length&&!regions.length)throw Error('No supported changes or too many records');
 return {states,definitions,regions};
}
export function planMapRestore<T extends StateBaseline,U extends RegionBaseline>(raw:string,options:{states:ReadonlyMap<number,T>;definitions:ReadonlyMap<number,ProvinceProperties>;province:ProvinceLookup;catalog:ReturnType<typeof provincePropertyCatalog>;nameCatalogs:ReadonlyMap<GameLanguage,NameCatalog>;vpNameCatalogs?:ReadonlyMap<GameLanguage,NameCatalog>;stateCatalogs?:StateCatalogs;regions?:ReadonlyMap<number,U>;regionNameCatalogs?:ReadonlyMap<GameLanguage,NameCatalog>;navalCatalog?:readonly string[];isSeaRegion?:(region:U)=>boolean}):{states:EditReplacement<T>[];definitions:EditReplacement<ProvinceProperties>[];regions:EditReplacement<U>[]}{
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
   const candidate=options.isSeaRegion?.(before)?patchSeaFields(before.raw,next.value,options.navalCatalog,undefined):next.value!==null?patchRegionTerrain(before.raw,id,next.value,options.navalCatalog):before.raw;
   if(candidate!==row.modified)throw Error('Unsupported region script change: '+id);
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
 return {states,definitions,regions};
}
