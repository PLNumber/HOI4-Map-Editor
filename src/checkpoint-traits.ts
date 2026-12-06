import {checkpointSummary} from './checkpoint-preview.ts';
import {validateCountryTraits,type CountryTraitDraft} from './country-trait-create.ts';
import {validateUnitTraits,type UnitTraitDraft,type UnitTraitRecord} from './unit-trait-create.ts';
import {planAdvisorCategory,type AdvisorCategoryDraft,type IdeaTagSource} from './advisor-category-create.ts';
export type TraitRestorePlan={country:CountryTraitDraft[];unit:UnitTraitDraft[];advisor:{draft:AdvisorCategoryDraft;original:string}|null};
export function traitCheckpoint(raw:string):TraitRestorePlan|undefined{
 checkpointSummary(raw);const value=JSON.parse(raw) as Record<string,unknown>;
 const country=value.countryTraitDrafts as CountryTraitDraft[],unit=value.unitTraitDrafts as UnitTraitDraft[],advisor=value.advisorCategory as TraitRestorePlan['advisor'];
 if(!country.length&&!unit.length&&!advisor)return undefined;
 for(const [key,v] of Object.entries(value))if(!['countryTraitDrafts','unitTraitDrafts','advisorCategory'].includes(key)&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Restore traits separately from unrelated edits');
 validateCountryTraits([],country);
 if(unit.length>200||unit.some(d=>!d||typeof d!=='object'||Array.isArray(d)))throw Error('Invalid unit trait checkpoint');
 if(advisor&&(Object.keys(advisor).length!==2||!advisor.draft||typeof advisor.draft!=='object'||Array.isArray(advisor.draft)||typeof advisor.original!=='string'||advisor.original.length>16*1024*1024))throw Error('Invalid advisor category checkpoint');
 return {country,unit,advisor};
}
// Unit unlock/growth validation requires the actual original trait catalog.
export function validateTraitCheckpoint(plan:TraitRestorePlan,countryIds:readonly string[],unitRecords:readonly UnitTraitRecord[],advisorSources:readonly IdeaTagSource[]):void{
 validateCountryTraits(countryIds,plan.country);
 validateUnitTraits(unitRecords,plan.unit,[...countryIds,...plan.country.map(d=>d.id)].flatMap(id=>[id,id+'_desc']));
 if(plan.advisor){
  const {draft,original}=plan.advisor;
  if(advisorSources.find(s=>s.path===draft.path)?.raw!==original)throw Error('Stale advisor category source');
  planAdvisorCategory(advisorSources,draft);
 }
}
