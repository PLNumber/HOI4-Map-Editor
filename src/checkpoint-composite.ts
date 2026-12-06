import {checkpointSummary} from './checkpoint-preview.ts';
const map=['changes','definitionChanges','pixelChanges','newProvince','mergedProvince','regionChanges','transportChanges','environmentChanges','placementChanges'];
const country=['countryChanges','countryColor','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences'];
const ideology=['ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames'];
const traits=['countryTraitDrafts','unitTraitDrafts','advisorCategory'];
const characters=['characterDrafts','originalCharacterDrafts'];
const active=(v:unknown)=>Array.isArray(v)?v.length>0:v!==null;
export type CompositeSlice={kind:'map'|'country'|'ideology'|'traits'|'characters';raw:string};
// Only known independent map edits and non-map domains. A shared country history
// reference array belongs to the character transaction when characters are present.
export function compositeCheckpoint(raw:string):CompositeSlice[]|undefined{
 checkpointSummary(raw);const data=JSON.parse(raw) as Record<string,unknown>;
 const has=(keys:readonly string[])=>keys.some(k=>active(data[k]));
 const char=has(characters),creation=active(data.newCountry);
 const countryKeys=char?country.filter(k=>k!=='countryReferences'):country;
 const count=[has(map)&&!creation,has(countryKeys),has(ideology),has(traits),char,creation].filter(Boolean).length;
 if(count<2)return undefined;
 if(creation||active(data.newProvince)||active(data.mergedProvince)||active(data.pixelChanges))throw Error('Composite restore excludes identity creation, merge and province boundary edits');
 for(const key of ['changes','regionChanges'])for(const row of data[key] as Record<string,unknown>[])if(!row||row.new_file!==false||row.deleted!==false)throw Error('Composite restore requires existing map identities');
 const slice=(keys:readonly string[])=>JSON.stringify(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,keys.includes(k)?v:Array.isArray(v)?[]:null])));
 const out:CompositeSlice[]=[];
 // Definitions and traits precede dependent characters; map precedes capital changes.
 for(const [kind,keys] of [['ideology',ideology],['traits',traits],['map',map],['country',countryKeys],['characters',char?[...characters,'countryReferences']:characters]] as const)
  if(has(keys))out.push({kind,raw:slice(keys)});
 return out;
}
