import {creationStateEdits,creationTransfers,type CountryCreatePlan} from './country-create.ts';
import {validNewCountryTag} from './country-tag-policy.ts';
// Conservative first slice: disjoint native state files; shared-state composition is separate.
export function validateCountryBatch(plans:readonly CountryCreatePlan[]):void{
 if(plans.length>100)throw Error('Too many country drafts');
 const tags=new Set<string>(),paths=new Set<string>(),states=new Set<number>();
 for(const p of plans){
  const r=p.request,tag=r.tag.toLowerCase();
  if(!validNewCountryTag(r.tag)||tags.has(tag))throw Error('Duplicate or invalid country draft tag');tags.add(tag);
  for(const path of Object.keys(p.texts)){const key=path.toLowerCase();if(paths.has(key))throw Error('Country draft file collision');paths.add(key);}
  for(const row of creationStateEdits(r)){if(states.has(row.id))throw Error('Country drafts edit the same state');states.add(row.id);}
  for(const row of creationTransfers(r))if(plans.some(other=>other!==p&&other.request.capital===row.id))throw Error('Cannot transfer another draft’s declared capital');
 }
}
