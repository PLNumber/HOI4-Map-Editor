import {checkpointSummary} from './checkpoint-preview.ts';
import {creationStateEdits,creationTransfers,validateCountryCreate,validateCreationTexts,type CountryCreatePlan,type CountryCreateRequest} from './country-create.ts';
import {composeCountryStates} from './country-batch.ts';
type Baseline={id:number;source:string;raw:string;base_owner:string|null;lossy_utf8?:boolean};
function record(v:unknown):Record<string,unknown>{
 if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid new country checkpoint record');
 return v as Record<string,unknown>;
}
function exact(v:Record<string,unknown>,keys:readonly string[]){
 if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(v,k)))throw Error('Unexpected new country checkpoint fields');
}
// Structural preview. The native checkpoint command regenerates and verifies all output files
// before the session adapter may publish any of these drafts.
export function planNewCountryCheckpoint(raw:string,tags:readonly string[],states:ReadonlyMap<number,Baseline>,capitalStates:ReadonlySet<number>):CountryCreatePlan[]|undefined{
 checkpointSummary(raw);const value=record(JSON.parse(raw)),rows=value.newCountry as unknown[];
 if(!rows.length)return undefined;
 if(rows.length>100)throw Error('Too many new country drafts');
 for(const [key,v] of Object.entries(value))if(key!=='newCountry'&&key!=='changes'&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Restore new countries separately from unrelated edits');
 const plans=rows.map(item=>{
  const row=record(item);exact(row,['request','texts']);
  const r=record(row.request) as unknown as CountryCreateRequest;
  const capital=states.get(r.capital);
  const checked=validateCountryCreate(r,tags,capital?{id:capital.id,owner:capital.base_owner,lossy:!!capital.lossy_utf8}:undefined);
  if(!capital||checked.color!==r.color||capital.source!==r.stateSource||capital.raw!==r.stateOriginal||capital.base_owner!==r.owner)throw Error('Stale declared capital baseline');
  for(const part of creationStateEdits(r)){
   const state=states.get(part.id);
   if(!state||state.lossy_utf8||state.source!==part.stateSource||state.raw!==part.stateOriginal||state.base_owner!==part.owner||!tags.includes(part.owner))throw Error('Stale country state baseline');
  }
  if(creationTransfers(r).some(s=>capitalStates.has(s.id)))throw Error('Territory contains an existing declared capital');
  return validateCreationTexts(r,row.texts);
 });
 const composed=composeCountryStates(plans),changes=value.changes as unknown[];
 if(changes.length!==composed.size)throw Error('Unexpected independent state changes');
 const seen=new Set<number>();
 for(const item of changes){
  const row=record(item);exact(row,['source','original','modified','new_file','deleted','state_id','names']);
  const id=row.state_id;
  if(typeof id!=='number'||!Number.isSafeInteger(id)||seen.has(id))throw Error('Duplicate or invalid country state ID');
  seen.add(id);const before=states.get(id),after=composed.get(id);
  if(!before||!after||row.source!==before.source||row.original!==before.raw||row.modified!==after.raw||row.new_file!==false||row.deleted!==false||!Array.isArray(row.names)||row.names.length)throw Error('State differs from composed country plan');
 }
 return plans;
}
