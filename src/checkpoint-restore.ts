import {checkpointSummary} from './checkpoint-preview.ts';
import {baseSlots,patchBaseStateBatch,type BaseChange} from './state-base-edit.ts';
import {directFields} from './state-edit.ts';
import {GAME_LANGUAGES,updateNames,stateNameKey,type NameOverrides,type NameCatalog,type GameLanguage} from './state-localisation.ts';
import {validateProvinceProperties,type ProvinceProperties,type DefinitionProvince,type provincePropertyCatalog} from './province-definition-edit.ts';
import type {EditReplacement} from './edit-transaction.ts';
type StateBaseline={id:number;source:string;raw:string;name:string|null;lossy_utf8:boolean;manpower:string|null;local_supplies:string|null;nameOverrides?:NameOverrides;vpNameOverrides?:Record<string,NameOverrides>};
function object(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid checkpoint record');return v as Record<string,unknown>;}
function exact(v:Record<string,unknown>,keys:readonly string[]){if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(v,k)))throw Error('Unexpected checkpoint record fields');}
function idOf(v:unknown):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<=0)throw Error('Invalid checkpoint ID');return v;}
function properties(v:unknown):ProvinceProperties{const o=object(v);exact(o,['terrain','continent']);if(typeof o.terrain!=='string'||typeof o.continent!=='string')throw Error('Invalid province properties');return {terrain:o.terrain,continent:o.continent};}
export function mapRestorePayload(raw:string){
 checkpointSummary(raw);
 const value=object(JSON.parse(raw));
 for(const [key,v] of Object.entries(value))if(key!=='changes'&&key!=='definitionChanges'&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Unsupported checkpoint domain: '+key);
 const states=value.changes as unknown[],definitions=value.definitionChanges as unknown[];
 if(states.length>5000||definitions.length>50000||!states.length&&!definitions.length)throw Error('No supported changes or too many records');
 return {states,definitions};
}
export function planMapRestore<T extends StateBaseline>(raw:string,options:{states:ReadonlyMap<number,T>;definitions:ReadonlyMap<number,ProvinceProperties>;province:(id:number)=>DefinitionProvince|undefined;catalog:ReturnType<typeof provincePropertyCatalog>;nameCatalogs:ReadonlyMap<GameLanguage,NameCatalog>}):{states:EditReplacement<T>[];definitions:EditReplacement<ProvinceProperties>[]}{
 const payload=mapRestorePayload(raw),states:EditReplacement<T>[]=[],definitions:EditReplacement<ProvinceProperties>[]=[],stateIds=new Set<number>(),provinceIds=new Set<number>();
 for(const item of payload.states){
  const row=object(item);exact(row,['source','original','modified','new_file','deleted','state_id','names']);
  const id=idOf(row.state_id),before=options.states.get(id);
  if(stateIds.has(id)||!before||before.lossy_utf8||row.source!==before.source||row.original!==before.raw||row.new_file!==false||row.deleted!==false||typeof row.modified!=='string'||!Array.isArray(row.names))throw Error('Unsupported or stale state checkpoint: '+id);
  stateIds.add(id);
  const old=baseSlots(before.raw,id),next=baseSlots(row.modified,id),changes:BaseChange[]=[];
  for(const s of old){const target=next.find(n=>n.key===s.key)!;if(s.issue||target.issue){if(s.issue!==target.issue||s.value!==target.value)throw Error('Unsupported numeric field: '+id+' '+s.key);continue;}if(s.value!==target.value)changes.push({key:s.key,value:target.value});}
  // Reconstruct with the existing lossless editor, including both possible insertion orders.
  // If historical edit sequences left different whitespace, fail closed instead of copying raw text.
  const candidates=[changes,changes.slice().reverse()];let matched=false;
  for(const sequence of candidates){try{if(patchBaseStateBatch(before.raw,id,sequence)===row.modified){matched=true;break;}}catch{/* another candidate may still match */}}
  if(!matched)throw Error('State contains changes outside supported restore fields: '+id);
  const nameOverrides:NameOverrides={};
  if(row.names.length){
   if(!stateNameKey(id,before.name)||[...options.states.values()].some(s=>s.id!==id&&s.name===before.name))throw Error('Noncanonical state name: '+id);
   const draft:NameOverrides={};
   for(const item of row.names){const n=object(item);exact(n,['language','value']);const lang=n.language as GameLanguage;if(!GAME_LANGUAGES.includes(lang)||typeof n.value!=='string'||Object.prototype.hasOwnProperty.call(draft,lang))throw Error('Unsupported state name or victory point name: '+id);draft[lang]=n.value;}
   Object.assign(nameOverrides,updateNames({},draft,options.nameCatalogs,id));
   if(Object.keys(nameOverrides).length!==row.names.length)throw Error('Unchanged or invalid state name: '+id);
  }
  if(row.modified===before.raw&&!Object.keys(nameOverrides).length)throw Error('Unchanged state checkpoint: '+id);
  const parsed=directFields(row.modified,id);
  const after={...before,...parsed,raw:row.modified,nameOverrides,vpNameOverrides:{},manpower:parsed.fields.find(f=>f.key==='manpower')?.value??null,local_supplies:parsed.fields.find(f=>f.key==='local_supplies')?.value??null};
  states.push({id,before,after});
 }
 for(const item of payload.definitions){
  const row=object(item);exact(row,['id','original','modified']);const id=idOf(row.id),before=options.definitions.get(id),p=options.province(id),original=properties(row.original),modified=properties(row.modified);
  if(provinceIds.has(id)||!before||!p||p.terrain!==before.terrain||p.continent!==before.continent||original.terrain!==before.terrain||original.continent!==before.continent||modified.terrain===before.terrain&&modified.continent===before.continent)throw Error('Stale or duplicate province checkpoint: '+id);
  provinceIds.add(id);definitions.push({id,before,after:validateProvinceProperties(p,modified,options.catalog)});
 }
 return {states,definitions};
}
