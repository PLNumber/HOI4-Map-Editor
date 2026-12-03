import {countryScalar,patchCountryCulture,type CountryEntry} from './country-catalog.ts';
export const CULTURE_FIELDS=['graphical_culture','graphical_culture_2d'] as const;
export type CultureField=typeof CULTURE_FIELDS[number];
export type CultureCatalog=Readonly<Record<CultureField,ReadonlySet<string>>>;
export type CultureChange={field:CultureField;value:string};
export type CultureDraft={tag:string;path:string;original:string;modified:string;changes:CultureChange[]};
const identifier=(s:string)=>/^[A-Za-z0-9_.-]+$/.test(s)&&s.length<=128;
export function cultureCatalog(raws:readonly string[]):CultureCatalog{
 const result={graphical_culture:new Set<string>(),graphical_culture_2d:new Set<string>()};
 for(const raw of raws)for(const key of CULTURE_FIELDS){const slot=countryScalar(raw,key);if(!slot.issue&&slot.value!==null&&identifier(slot.value))result[key].add(slot.value);}
 return result;
}
export function cultureDraft(entry:CountryEntry,raw:string,previous:CultureDraft|undefined,change:CultureChange,catalog:CultureCatalog):CultureDraft|undefined{
 if(!entry.definition||entry.issues.length||entry.sharedWith.length||!/^common\/countries\/[^/\\:\u0000]+\.txt$/.test(entry.definition)||entry.definition.toLowerCase()==='common/countries/colors.txt'||!/^[A-Z0-9]{3}$/.test(entry.tag))throw Error('Unique individual country definition required');
 if(previous&&(previous.tag!==entry.tag||previous.path!==entry.definition||previous.modified!==raw))throw Error('Stale country culture draft');
 if(!CULTURE_FIELDS.includes(change.field)||!identifier(change.value)||!catalog[change.field].has(change.value))throw Error('Unknown observed graphical culture');
 const original=previous?.original??raw,base=countryScalar(original,change.field);
 if(base.issue||base.value===null||!identifier(base.value))throw Error('Existing direct graphical culture required');
 const changes=(previous?.changes??[]).filter(e=>e.field!==change.field);
 if(change.value!==base.value)changes.push({...change});
 if(!changes.length)return undefined;
 let modified=original;for(const c of changes)modified=patchCountryCulture(modified,c.field,c.value,catalog[c.field]);
 return {tag:entry.tag,path:entry.definition,original,modified,changes};
}
