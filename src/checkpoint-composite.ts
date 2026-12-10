import {sharedDraftFromPayload} from './shared-script-draft.ts';
import {gfxDraftFromPayload} from './gfx-draft.ts';
import {contentDraftFromPayload} from './content-draft.ts';
import {checkpointSummary} from './checkpoint-preview.ts';
import {creationStateEdits,type CountryCreateRequest} from './country-create.ts';
const map=['changes','definitionChanges','pixelChanges','newProvince','mergedProvince','regionChanges','transportChanges','environmentChanges','placementChanges'];
const country=['countryChanges','countryColor','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences'];
const ideology=['ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames'];
const traits=['countryTraitDrafts','unitTraitDrafts','advisorCategory'];
const characters=['characterDrafts','originalCharacterDrafts'];
const active=(v:unknown)=>Array.isArray(v)?v.length>0:v!==null;
export type CompositeSlice={kind:'new-country'|'map'|'country'|'ideology'|'traits'|'characters'|'gfx'|'content'|'shared-scripts'|'base';raw:string};
export function checkpointCountryTags(raw:string,original:readonly string[]):string[]{
 const data=JSON.parse(raw) as {newCountry:{request:CountryCreateRequest}[]};
 return [...original,...data.newCountry.map(d=>d.request.tag)];
}
// Split by exact state identity ownership. Other map operations must still pass the
// existing map planners; no arbitrary script or combined topology replay is permitted.
export function compositeCheckpoint(raw:string):CompositeSlice[]|undefined{
 checkpointSummary(raw);const data=JSON.parse(raw) as Record<string,unknown>;
 const scripts=sharedDraftFromPayload(raw);if(scripts){const {sharedScriptEdits,...rest}=data;const old=JSON.stringify(rest),slices=compositeCheckpoint(old),activeBase=Object.values(rest).some(active);const empty=Object.fromEntries(Object.entries(rest).filter(([k])=>k!=='gfxEdits'&&k!=='contentEdits').map(([k,v])=>[k,Array.isArray(v)?[]:null]));return [...(slices??(activeBase?[{kind:'base' as const,raw:old}]:[])),{kind:'shared-scripts',raw:JSON.stringify({...empty,sharedScriptEdits})}];}
 const content=contentDraftFromPayload(raw);if(content){const {contentEdits,...rest}=data;const old=JSON.stringify(rest);const slices=compositeCheckpoint(old);const activeBase=Object.values(rest).some(active);const empty=Object.fromEntries(Object.entries(rest).filter(([k])=>k!=='gfxEdits').map(([k,v])=>[k,Array.isArray(v)?[]:null]));return [...(slices??(activeBase?[{kind:'base' as const,raw:old}]:[])),{kind:'content',raw:JSON.stringify({...empty,contentEdits})}];}
 const gfx=gfxDraftFromPayload(raw);if(gfx){const {gfxEdits,...rest}=data;const old=JSON.stringify(rest);const slices=compositeCheckpoint(old);const activeBase=Object.values(rest).some(active);const empty=Object.fromEntries(Object.entries(rest).map(([k,v])=>[k,Array.isArray(v)?[]:null]));return [...(slices??(activeBase?[{kind:'base' as const,raw:old}]:[])),{kind:'gfx',raw:JSON.stringify({...empty,gfxEdits})}];}
 const has=(keys:readonly string[])=>keys.some(k=>active(data[k]));
 const char=has(characters),creation=active(data.newCountry);
 const countryKeys=char?country.filter(k=>k!=='countryReferences'):country;
 const plans=data.newCountry as {request:CountryCreateRequest}[];
 const owned=new Set(plans.flatMap(d=>creationStateEdits(d.request).map(s=>s.id)));
 const changes=data.changes as Record<string,unknown>[];
 const countryStates=changes.filter(r=>owned.has(Number(r?.state_id))),mapStates=changes.filter(r=>!owned.has(Number(r?.state_id)));
 const mapActive=mapStates.length>0||has(map.filter(k=>k!=='changes'));
 const count=[mapActive,has(countryKeys),has(ideology),has(traits),char,creation].filter(Boolean).length;
 if(count<2)return undefined;
 const identity=active(data.newProvince)||active(data.mergedProvince);
 if(identity&&(creation||has(['countryChanges'])||has(['definitionChanges','pixelChanges','transportChanges','environmentChanges','placementChanges'])))throw Error('Restore province identity separately from conflicting map and country changes');
 if(creation&&[...mapStates,...data.regionChanges as Record<string,unknown>[]].some(r=>!r||r.new_file!==false||r.deleted!==false))throw Error('Restore map lifecycle separately from new countries');
 if(active(data.pixelChanges)&&has(['transportChanges','placementChanges']))throw Error('Raster restore cannot coexist with transport or placement');
 const slice=(keys:readonly string[],stateRows?:unknown[])=>JSON.stringify(Object.fromEntries(Object.entries(data).map(([k,v])=>[k,k==='changes'&&stateRows!==undefined?stateRows:keys.includes(k)?v:Array.isArray(v)?[]:null])));
 const out:CompositeSlice[]=[];
 // New tags precede country-specific icons and characters. The native validator
 // already checks new-country politics against all authored ideology definitions.
 if(creation)out.push({kind:'new-country',raw:slice(['newCountry','changes'],countryStates)});
 if(has(ideology))out.push({kind:'ideology',raw:slice(ideology)});
 if(has(traits))out.push({kind:'traits',raw:slice(traits)});
 if(mapActive)out.push({kind:'map',raw:slice(map,mapStates)});
 if(has(countryKeys))out.push({kind:'country',raw:slice(countryKeys)});
 if(char)out.push({kind:'characters',raw:slice([...characters,'countryReferences'])});
 return out;
}
