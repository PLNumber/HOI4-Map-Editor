import {validModifierValue} from './ideology-modifiers.ts';
import {validCreationName} from './country-create.ts';
export const COUNTRY_TRAIT_MODIFIERS=["political_power_factor","political_power_gain","stability_factor","war_support_factor","research_speed_factor","consumer_goods_factor","conscription_factor","industrial_capacity_factory","production_speed_buildings_factor","political_advisor_cost_factor","drift_defence_factor","justify_war_goal_time"] as const;
export const COUNTRY_TRAIT_SPRITE_FRAMES=18;
export type CountryTraitDraft={id:string;name:string;description:string;modifiers:{key:string;value:string}[];sprite?:number};
export function validateCountryTraits(originals:readonly string[],drafts:readonly CountryTraitDraft[]):void{
 if(!Array.isArray(drafts)||drafts.length>200)throw Error('Invalid country trait count');
 const used=new Set(originals.flatMap(id=>[id.toLowerCase(),id.toLowerCase()+'_desc']));
 for(const d of drafts){const id=d.id.toLowerCase();if(!/^[a-z][a-z0-9_]{0,63}$/.test(d.id)||used.has(id)||used.has(id+'_desc')||!validCreationName(d.name)||!validCreationName(d.description)||!Array.isArray(d.modifiers)||!d.modifiers.length||d.modifiers.length>COUNTRY_TRAIT_MODIFIERS.length)throw Error('Invalid or conflicting country trait');
  if(d.sprite!==undefined&&(!Number.isInteger(d.sprite)||d.sprite<1||d.sprite>COUNTRY_TRAIT_SPRITE_FRAMES))throw Error('Invalid country trait sprite frame');
  used.add(id);used.add(id+'_desc');const seen=new Set<string>();for(const m of d.modifiers){if(!COUNTRY_TRAIT_MODIFIERS.some(k=>k===m.key)||!validModifierValue(m.value)||seen.has(m.key))throw Error('Invalid or repeated country trait modifier');seen.add(m.key);}
 }
}
export function effectiveCountryTraits(originals:readonly string[],drafts:readonly CountryTraitDraft[]):string[]{
 validateCountryTraits(originals,drafts);const counts=new Map<string,number>();for(const id of originals){const key=id.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 return [...originals.filter(id=>counts.get(id.toLowerCase())===1),...drafts.map(d=>d.id)].sort((a,b)=>a.localeCompare(b));
}
export function validateCountryTraitRefs(refs:readonly string[],ids?:readonly string[]):void{
 if(!Array.isArray(refs)||refs.length>16||refs.some((id:string)=>!/^[A-Za-z0-9_][A-Za-z0-9_-]{0,127}$/.test(id)||ids!==undefined&&!ids.includes(id))||new Set(refs.map((id:string)=>id.toLowerCase())).size!==refs.length)throw Error('Invalid or ambiguous country trait reference');
}
export function countryTraitScript(drafts:readonly CountryTraitDraft[]):string{
 validateCountryTraits([],drafts);return 'leader_traits = {\n'+drafts.map(d=>' '+d.id+' = {\n  random = no\n'+(d.sprite===undefined?'':'  sprite = '+d.sprite+'\n')+d.modifiers.map(m=>'  '+m.key+' = '+m.value+'\n').join('')+' }\n').join('')+'}\n';
}
export function stageCountryTrait(originals:readonly string[],before:readonly CountryTraitDraft[],id:string,draft:CountryTraitDraft|null):CountryTraitDraft[]{
 if(draft&&draft.id!==id)throw Error('Trait ID cannot be changed');const next=before.filter(d=>d.id!==id);if(draft)next.push({...draft,modifiers:draft.modifiers.map(m=>({...m}))});validateCountryTraits(originals,next);return next;
}
