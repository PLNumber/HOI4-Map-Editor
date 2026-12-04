import {creationStateEdits,creationTransfers,type CountryCreatePlan,type CreationTransfer} from './country-create.ts';
import {validNewCountryTag} from './country-tag-policy.ts';
import {directNode} from './script-document.ts';
type StatePart={plan:CountryCreatePlan;row:CreationTransfer;transfer:boolean;core:boolean;claim:boolean};
export function countryStateGroups(plans:readonly CountryCreatePlan[]):Map<number,StatePart[]>{
 if(plans.length>100)throw Error('Too many country drafts');
 const tags=new Set<string>(),paths=new Set<string>(),statePaths=new Map<string,number>(),groups=new Map<number,StatePart[]>();
 for(const plan of plans){
  const r=plan.request,tag=r.tag.toLowerCase();
  if(!validNewCountryTag(r.tag)||tags.has(tag))throw Error('Duplicate or invalid country draft tag');tags.add(tag);
  const transfers=new Set(creationTransfers(r).map(s=>s.id)),rows=creationStateEdits(r),stateFiles=new Set(rows.map(s=>s.stateSource));
  for(const path of Object.keys(plan.texts)){if(stateFiles.has(path))continue;const key=path.toLowerCase();if(paths.has(key))throw Error('Country draft file collision');paths.add(key);}
  for(const row of rows){
   const key=row.stateSource.toLowerCase(),priorId=statePaths.get(key),parts=groups.get(row.id)??[],transfer=transfers.has(row.id);
   if(priorId!==undefined&&priorId!==row.id||parts.some(p=>p.row.stateSource!==row.stateSource||p.row.stateOriginal!==row.stateOriginal||p.row.owner!==row.owner))throw Error('Inconsistent shared state baseline');
   if(transfer&&(parts.some(p=>p.transfer)||plans.some(other=>other!==plan&&other.request.capital===row.id)))throw Error('Conflicting ownership transfer or another draft capital');
   statePaths.set(key,row.id);parts.push({plan,row,transfer,core:(r.coreIds??[...transfers]).includes(row.id),claim:(r.claimIds??[]).includes(row.id)});groups.set(row.id,parts);
  }
 }
 for(const key of statePaths.keys())if(paths.has(key))throw Error('Country draft file collision');
 return groups;
}
export function validateCountryBatch(plans:readonly CountryCreatePlan[]):void{countryStateGroups(plans);}
function addPolitical(raw:string,part:StatePart):string{
 const h=directNode(raw,['state','history']);if(!h||h.close===null||raw[h.valueStart]!=='{')throw Error('Missing plain state history');
 const nl=raw.includes('\r\n')?'\r\n':'\n',tag=part.plan.request.tag;
 const added=(part.core?nl+'\t\tadd_core_of = '+tag:'')+(part.claim?nl+'\t\tadd_claim_by = '+tag:'');
 if(!added)throw Error('Empty political state edit');
 return raw.slice(0,h.close)+added+nl+'\t'+raw.slice(h.close);
}
// Reuse the native transfer text and append validated independent political effects in tag order.
export function composeCountryStates(plans:readonly CountryCreatePlan[]):Map<number,{raw:string;owner:string}>{
 const result=new Map<number,{raw:string;owner:string}>();
 for(const [id,parts] of countryStateGroups(plans)){
  const first=parts.find(p=>p.transfer),base=parts[0].row;
  if(parts.length===1){const p=parts[0];result.set(id,{raw:p.plan.texts[base.stateSource],owner:p.transfer?p.plan.request.tag:base.owner});continue;}
  let raw=first?first.plan.texts[base.stateSource]:base.stateOriginal;
  for(const p of parts.filter(p=>!p.transfer).sort((a,b)=>a.plan.request.tag<b.plan.request.tag?-1:1)){
   if(addPolitical(base.stateOriginal,p)!==p.plan.texts[base.stateSource])throw Error('Native political patch differs from supported composition');
   raw=addPolitical(raw,p);
  }
  result.set(id,{raw,owner:first?.plan.request.tag??base.owner});
 }
 return result;
}
