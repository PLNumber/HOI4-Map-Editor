import {mapRestorePayload} from './checkpoint-restore.ts';
import {readMembers,transferProvince,splitState,mergeStates,requireHighestState,topologyChanges} from './state-transfer.ts';
import {readRegion,regionMembers,newRegion,regionTopology,regionFields} from './region-topology.ts';
import {directFields} from './state-edit.ts';
import {stateCategories,type CategoryDefinition} from './state-category-edit.ts';
import {validStateName,type GameLanguage,type NameCatalog,type NameOverrides} from './state-localisation.ts';
import type {EditReplacement} from './edit-transaction.ts';
type Entity={id:number;name:string|null;members:number[];raw:string;source:string;lossy_utf8:boolean;base_owner:string|null;manpower:string|null;category:string|null;impassable:string|null;local_supplies:string|null;fields:{key:string;value:string}[];history:{key:string;value:string}[];nameOverrides?:NameOverrides;vpNameOverrides?:Record<string,NameOverrides>};
type Province={id:number;kind:string;state:number|null;region:number};
type Row={id:number;source:string;original:string;modified:string;newFile:boolean;deleted:boolean;names:unknown[]};
function object(value:unknown):Record<string,unknown>{if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid topology checkpoint record');return value as Record<string,unknown>;}
function same(a:readonly number[],b:readonly number[]){return a.length===b.length&&a.every((v,i)=>v===b[i]);}
function decode(item:unknown,kind:'state'|'region'):Row{
 const o=object(item),key=kind+'_id',keys=['source','original','modified','new_file','deleted',key,'names'];
 if(Object.keys(o).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))throw Error('Unexpected topology checkpoint fields');
 const id=o[key];if(typeof id!=='number'||!Number.isSafeInteger(id)||id<1||id>2147483647||typeof o.source!=='string'||typeof o.original!=='string'||typeof o.modified!=='string'||typeof o.new_file!=='boolean'||typeof o.deleted!=='boolean'||o.new_file&&o.deleted||!Array.isArray(o.names))throw Error('Invalid topology checkpoint');
 return {id,source:o.source,original:o.original,modified:o.modified,newFile:o.new_file,deleted:o.deleted,names:o.names};
}
function changed(rows:readonly Row[],originals:ReadonlyMap<number,Entity>,read:(raw:string,id:number)=>number[]){
 return rows.some(row=>{
  if(row.newFile||row.deleted)return true;
  const before=originals.get(row.id);if(!before)return true;
  try{return !same(read(row.modified,row.id),before.members);}catch{return false;}
 });
}
function checkRows<T extends Entity>(rows:readonly Row[],originals:ReadonlyMap<number,T>,kind:'state'|'region'){
 if(rows.length!==2||rows[0].id===rows[1].id)throw Error('Restore currently supports one topology operation involving two entities');
 const add=rows.filter(r=>r.newFile),remove=rows.filter(r=>r.deleted);
 if(add.length+remove.length>1)throw Error('Unsupported combined lifecycle');
 for(const row of rows){
  const before=originals.get(row.id);
  if(row.newFile){const folder=kind==='state'?'history/states/':'map/strategicregions/';if(before||row.original!==''||row.source!==folder+row.id+'-Editor.txt'||[...originals.values()].some(e=>e.source.toLowerCase()===row.source.toLowerCase())||row.id!==Math.max(0,...originals.keys())+1)throw Error('Invalid new entity identity');}
  else if(!before||before.lossy_utf8||row.source!==before.source||row.original!==before.raw||row.names.length||row.deleted&&row.modified!=='')throw Error('Stale topology source or unsupported combined name edits');
 }
 if(remove.length)requireHighestState(remove[0].id,[...originals.keys()]);
 return {add:add[0],remove:remove[0]};
}
function newName(row:Row,catalogs:ReadonlyMap<GameLanguage,NameCatalog>):NameOverrides{
 if(!catalogs.has('english')||[...catalogs.values()].some(c=>c.has(row.id))||row.names.length!==1)throw Error('Missing or conflicting new entity name');
 const n=object(row.names[0]);if(Object.keys(n).length!==2||n.language!=='english'||typeof n.value!=='string'||!validStateName(n.value))throw Error('Invalid new entity English name');
 return {english:n.value};
}
function onlyRegion(ids:readonly number[],province:(id:number)=>Province|undefined){
 const regions=new Set(ids.map(id=>{const p=province(id);if(!p||p.kind!=='land'||!Number.isSafeInteger(p.region)||p.region<=0)throw Error('Invalid land membership');return p.region;}));
 if(regions.size!==1)throw Error('A state cannot cross strategic regions');
}
function stateProjection<T extends Entity>(before:T,raw:string,members:number[]):T{return {...before,...directFields(raw,before.id),raw,members};}
function regionProjection<T extends Entity>(before:T,raw:string,members:number[]):T{return {...before,raw,members,fields:regionFields(raw)};}
function requireExact(row:Row,raw:string){if(row.modified!==raw)throw Error('Topology change cannot be reproduced exactly: '+row.id);}
type Options<T extends Entity>={states:ReadonlyMap<number,T>;regions:ReadonlyMap<number,T>;province:(id:number)=>Province|undefined;stateNames:ReadonlyMap<GameLanguage,NameCatalog>;regionNames:ReadonlyMap<GameLanguage,NameCatalog>;categories:readonly CategoryDefinition[];tags:readonly string[];capitalReady:boolean;capitalStates:ReadonlySet<number>};
export function planTopologyCheckpoint<T extends Entity>(raw:string,o:Options<T>){
 const payload=mapRestorePayload(raw),stateRows=payload.states.map(r=>decode(r,'state')),regionRows=payload.regions.map(r=>decode(r,'region'));
 const stateChanged=changed(stateRows,o.states,readMembers),regionChanged=changed(regionRows,o.regions,readRegion);
 if(!stateChanged&&!regionChanged)return undefined;
 if(stateChanged&&regionRows.length||regionChanged&&stateRows.length||payload.definitions.length||payload.transport.length||payload.placement.length||payload.environment.length||payload.pixels.length)throw Error('Restore topology separately from other edit domains');
 const states:EditReplacement<T|undefined>[]=[],regions:EditReplacement<T|undefined>[]=[];
 if(stateChanged){
  const {add,remove}=checkRows(stateRows,o.states,'state');
  if(add){
   const row=stateRows.find(r=>r!==add)!,source=o.states.get(row.id)!,ids=readMembers(add.modified,add.id),parsed=directFields(add.modified,add.id);
   const owner=parsed.history.find(f=>f.key==='owner')?.value??'',category=parsed.fields.find(f=>f.key==='state_category')?.value??'',manpower=parsed.fields.find(f=>f.key==='manpower')?.value??'';
   if(!o.tags.includes(owner)||!stateCategories(o.categories).some(c=>c.key===category))throw Error('New state catalog unavailable');
   onlyRegion(ids,o.province);const moved=splitState(source,ids,{id:add.id,owner,category,manpower});requireExact(row,moved.source.raw);requireExact(add,moved.target.raw);
   states.push({id:source.id,before:source,after:stateProjection(source,moved.source.raw,moved.source.members)},{id:add.id,before:undefined,after:{...source,...parsed,...moved.target,id:add.id,source:add.source,name:'STATE_'+add.id,base_owner:owner,category,manpower,impassable:null,local_supplies:null,lossy_utf8:false,nameOverrides:newName(add,o.stateNames),vpNameOverrides:{}}});
  }else if(remove){
   if(!o.capitalReady||o.capitalStates.has(remove.id))throw Error('Capital references unavailable or source is a capital');
   const source=o.states.get(remove.id)!,row=stateRows.find(r=>r!==remove)!,target=o.states.get(row.id)!;
   onlyRegion([...source.members,...target.members],o.province);const moved=mergeStates(source,target);requireExact(row,moved.raw);
   states.push({id:source.id,before:source,after:undefined},{id:target.id,before:target,after:stateProjection(target,moved.raw,moved.members)});
  }else{
   const [a,b]=stateRows;const x=o.states.get(a.id)!,y=o.states.get(b.id)!;
   const am=readMembers(a.modified,a.id),bm=readMembers(b.modified,b.id);
   const sourceRow=am.length<x.members.length?a:b,targetRow=sourceRow===a?b:a,source=o.states.get(sourceRow.id)!,target=o.states.get(targetRow.id)!;
   const ids=readMembers(targetRow.modified,targetRow.id).filter(id=>!target.members.includes(id));
   if(!ids.length||ids.some(id=>!source.members.includes(id)))throw Error('Unsupported state transfer');
   onlyRegion([...target.members,...ids],o.province);
   let from={id:source.id,raw:source.raw,members:source.members},to={id:target.id,raw:target.raw,members:target.members};
   for(const pid of ids){const result=transferProvince(from,to,pid);from={id:source.id,...result.source};to={id:target.id,...result.target};}
   requireExact(sourceRow,from.raw);requireExact(targetRow,to.raw);
   states.push({id:source.id,before:source,after:stateProjection(source,from.raw,from.members)},{id:target.id,before:target,after:stateProjection(target,to.raw,to.members)});
  }
  topologyChanges(states,o.province);
 }else{
  const {add,remove}=checkRows(regionRows,o.regions,'region');
  const sourceRow=remove??regionRows.find(r=>!r.newFile&&readRegion(r.modified,r.id).length<o.regions.get(r.id)!.members.length);
  if(!sourceRow)throw Error('Unsupported region transfer');const source=o.regions.get(sourceRow.id)!;
  const targetRow=regionRows.find(r=>r!==sourceRow)!,target=o.regions.get(targetRow.id),ids=readRegion(targetRow.modified,targetRow.id).filter(id=>!target?.members.includes(id));
  if(!ids.length||ids.some(id=>!source.members.includes(id)))throw Error('Invalid region transfer');
  const kinds=new Set(source.members.map(id=>{const p=o.province(id);if(!p)throw Error('Unknown region province');return p.kind==='land'?'land':'water';}));if(kinds.size!==1)throw Error('Mixed source region');
  const sea=kinds.has('water');
  if(remove){if(!same(ids,source.members))throw Error('Incomplete region merge');regions.push({id:source.id,before:source,after:undefined});}
  else{if(ids.length>=source.members.length)throw Error('Cannot empty source region');const patch=regionMembers(source,source.members.filter(id=>!ids.includes(id)));requireExact(sourceRow,patch.raw);regions.push({id:source.id,before:source,after:regionProjection(source,patch.raw,patch.members)});}
  if(add){const patch=newRegion(source,add.id,ids,sea);requireExact(add,patch.raw);regions.push({id:add.id,before:undefined,after:{...source,...patch,id:add.id,source:add.source,name:'STRATEGICREGION_'+add.id,fields:regionFields(patch.raw),history:[],nameOverrides:newName(add,o.regionNames)}});}
  else{if(!target||!target.members.length||target.members.some(id=>{const p=o.province(id);return !p||(p.kind!=='land')!==sea;}))throw Error('Invalid target region');const patch=regionMembers(target,[...target.members,...ids]);requireExact(targetRow,patch.raw);regions.push({id:target.id,before:target,after:regionProjection(target,patch.raw,patch.members)});}
  regionTopology(regions,o.province,id=>o.states.get(id)?.members??[]);
 }
 return {states,regions,definitions:[],transport:[],placement:[],environment:[],pixels:[]};
}
