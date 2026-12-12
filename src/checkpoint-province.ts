import {checkpointSummary} from './checkpoint-preview.ts';
import {appendProvinceMember,readSplitPlans,type SplitPlan} from './province-create.ts';
import {removeProvinceMember,type MergePlan} from './province-merge.ts';
type Entity={id:number;raw:string;source:string;members:number[];lossy_utf8:boolean};
export type ProvinceIdentity={kind:'split';plan:SplitPlan}|{kind:'merge';plan:MergePlan};
function object(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid province checkpoint object');return v as Record<string,unknown>;}
function exact(o:Record<string,unknown>,keys:string[]){if(Object.keys(o).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(o,k)))throw Error('Unexpected province checkpoint fields');}
function integer(v:unknown,min=1):number{if(typeof v!=='number'||!Number.isSafeInteger(v)||v<min||v>0xffffffff)throw Error('Invalid province checkpoint integer');return v;}
export function provinceSplitCheckpoint<T extends Entity>(raw:string,states:ReadonlyMap<number,T>,regions:ReadonlyMap<number,T>){
 const value=object(JSON.parse(raw));if(!value.newProvince||!('plans' in object(value.newProvince)))return undefined;
 checkpointSummary(raw);const plans=readSplitPlans(value.newProvince);
 for(const [key,v] of Object.entries(value))if(!['newProvince','changes','regionChanges'].includes(key)&&(Array.isArray(v)?v.length!==0:v!==null))throw Error('Restore province splits separately from other edits');
 const currentStates=new Map(states),currentRegions=new Map(regions),touchedStates=new Set<number>(),touchedRegions=new Set<number>();
 const steps=plans.map(plan=>{
  const beforeState=currentStates.get(plan.state),beforeRegion=currentRegions.get(plan.region);
  if(!beforeState||!beforeRegion||beforeState.lossy_utf8||beforeRegion.lossy_utf8)throw Error('Stale province membership');
  const state=appendProvinceMember(beforeState.raw,'state',plan.state,beforeState.members,plan.source,plan.id),region=appendProvinceMember(beforeRegion.raw,'strategic_region',plan.region,beforeRegion.members,plan.source,plan.id);
  currentStates.set(plan.state,{...beforeState,...state});currentRegions.set(plan.region,{...beforeRegion,...region});touchedStates.add(plan.state);touchedRegions.add(plan.region);
  return {plan,beforeState,beforeRegion,state,region};
 });
 for(const [field,key,original,current,touched] of [['changes','state_id',states,currentStates,touchedStates],['regionChanges','region_id',regions,currentRegions,touchedRegions]] as const){
  const rows=value[field];if(!Array.isArray(rows)||rows.length!==touched.size)throw Error('Split membership row count differs');const seen=new Set<number>();
  for(const item of rows){const row=object(item);exact(row,['source','original','modified','new_file','deleted',key,'names']);const id=integer(row[key]),before=original.get(id),after=current.get(id);
   if(!before||!after||!touched.has(id)||seen.has(id)||row.source!==before.source||row.original!==before.raw||row.modified!==after.raw||row.new_file!==false||row.deleted!==false||!Array.isArray(row.names)||row.names.length)throw Error('Province membership script cannot be reproduced exactly');seen.add(id);
  }
 }
 return steps;
}
export function provinceIdentityCheckpoint(raw:string):ProvinceIdentity|undefined{
 const value=object(JSON.parse(raw));
 if(value.newProvince===null&&value.mergedProvince===null)return undefined;
 checkpointSummary(raw);
 if(value.newProvince!==null&&value.mergedProvince!==null)throw Error('Multiple province identity changes unsupported');
 for(const [key,v] of Object.entries(value))if(!['newProvince','mergedProvince','changes','regionChanges'].includes(key)&&(Array.isArray(v)?v.length!==0:v!==null))throw Error('Restore province identity separately from other edits');
 if(!Array.isArray(value.changes)||value.changes.length!==1||!Array.isArray(value.regionChanges)||value.regionChanges.length!==1)throw Error('Expected exactly one state and region modification');
 if(value.newProvince!==null){
  const p=object(value.newProvince);exact(p,['id','rgb','terrain','continent','source','state','region','rect']);const r=object(p.rect);exact(r,['x','y','width','height']);
  if(typeof p.rgb!=='string'||!/^#[0-9a-f]{6}$/.test(p.rgb)||typeof p.terrain!=='string'||typeof p.continent!=='string')throw Error('Invalid new province definition');
  const plan={id:integer(p.id),rgb:p.rgb,terrain:p.terrain,continent:p.continent,source:integer(p.source),state:integer(p.state),region:integer(p.region),rect:{x:integer(r.x),y:integer(r.y),width:integer(r.width,2),height:integer(r.height,2)}};
  if(plan.id===plan.source||plan.id>20000||plan.rect.width*plan.rect.height>50000)throw Error('Invalid split bounds');
  return {kind:'split',plan};
 }
 const p=object(value.mergedProvince);exact(p,['source','target','state','region','pixels']);
 const plan={source:integer(p.source),target:integer(p.target),state:integer(p.state),region:integer(p.region),pixels:integer(p.pixels)};
 if(plan.source<=plan.target||plan.pixels>50000)throw Error('Invalid merge identity');
 return {kind:'merge',plan};
}
export function provinceIdentityMembership(raw:string,identity:ProvinceIdentity,state:Entity,region:Entity){
 const p=identity.plan;if(state.lossy_utf8||region.lossy_utf8||state.id!==p.state||region.id!==p.region)throw Error('Stale province membership');
 const value=object(JSON.parse(raw));
 const change=(entity:Entity,block:'state'|'strategic_region',item:unknown)=>{
  const row=object(item),key=block==='state'?'state_id':'region_id';exact(row,['source','original','modified','new_file','deleted',key,'names']);
  const next=identity.kind==='split'?appendProvinceMember(entity.raw,block,entity.id,entity.members,identity.plan.source,identity.plan.id):removeProvinceMember(entity.raw,block,entity.id,entity.members,identity.plan.source,identity.plan.target);
  if(row[key]!==entity.id||row.source!==entity.source||row.original!==entity.raw||row.modified!==next.raw||row.new_file!==false||row.deleted!==false||!Array.isArray(row.names)||row.names.length)throw Error('Province membership script cannot be reproduced exactly');
  return next;
 };
 return {state:change(state,'state',(value.changes as unknown[])[0]),region:change(region,'strategic_region',(value.regionChanges as unknown[])[0])};
}
