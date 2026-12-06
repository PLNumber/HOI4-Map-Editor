import {checkpointSummary} from './checkpoint-preview.ts';
import {capitalDraft,type CountryCapitalChange} from './country-capital-draft.ts';
import {colorDraft,type ColorDraft,type ColorEdit} from './country-color-edit.ts';
import {countryNameDraft,type CountryNameEdit} from './country-name-edit.ts';
import {cultureDraft,CULTURE_FIELDS,type CultureDraft,type CultureChange} from './country-culture-edit.ts';
import {flagDraft,type FlagSet} from './country-flags.ts';
import type {CountryEntry} from './country-catalog.ts';
const keys=['countryChanges','countryColor','countryNames','countryCultures','countryFlags'] as const;
function object(v:unknown):Record<string,unknown>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid country checkpoint record');return v as Record<string,unknown>;}
function exact(v:Record<string,unknown>,keys:readonly string[]){if(Object.keys(v).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(v,k)))throw Error('Unexpected country checkpoint fields');}
function str(v:unknown):string{if(typeof v!=='string'||v.length>16*1024*1024)throw Error('Invalid country checkpoint text');return v;}
function array(v:unknown,max:number):unknown[]{if(!Array.isArray(v)||v.length>max)throw Error('Invalid country checkpoint array');return v;}
function tag(v:unknown,tags:ReadonlySet<string>){const s=str(v);if(!/^[A-Z0-9]{3}$/.test(s)||!tags.has(s))throw Error('Unresolved country tag');return s;}
function entry(tag:string,path:string,field:'history'|'definition'):CountryEntry{return {tag,registration:'normal' as CountryEntry['registration'],tagPath:'',definition:field==='definition'?path:null,history:field==='history'?path:null,sharedWith:[],issues:[]};}
function bytes(v:unknown):number[][]{const rows=array(v,3);if(rows.length!==3)throw Error('Invalid flag set');return rows.map(r=>array(r,32*1024*1024).map(n=>{if(typeof n!=='number'||!Number.isInteger(n)||n<0||n>255)throw Error('Invalid flag byte');return n;}));}
export type CountryRestorePlan={capitals:CountryCapitalChange[];color:ColorDraft|undefined;names:CountryNameEdit[];cultures:CultureDraft[];flags:FlagSet[]};
// Structural preview only. The native restore command independently checks source files,
// unique tags, histories, localisation, observed culture values and original flag bytes.
export function planCountryCheckpoint(raw:string,tags:ReadonlySet<string>,states:ReadonlySet<number>):CountryRestorePlan|undefined{
 const value=object(JSON.parse(raw));checkpointSummary(raw);
 if(!keys.some(k=>Array.isArray(value[k])?(value[k] as unknown[]).length>0:value[k]!==null))return undefined;
 for(const [key,v] of Object.entries(value))if(!keys.some(k=>k===key)&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Restore country properties separately from other domains');
 const capitals:CountryCapitalChange[]=[],cultures:CultureDraft[]=[],flags:FlagSet[]=[],seen=new Set<string>();
 for(const item of array(value.countryChanges,1000)){
  const row=object(item);exact(row,['tag','path','original','modified','state']);const t=tag(row.tag,tags),path=str(row.path),original=str(row.original),modified=str(row.modified),state=row.state;
  if(typeof state!=='number'||!Number.isSafeInteger(state)||seen.has('capital:'+t))throw Error('Invalid capital checkpoint');seen.add('capital:'+t);
  const next=capitalDraft(entry(t,path,'history'),original,undefined,state,states);if(!next||next.modified!==modified)throw Error('Capital script differs from replay');capitals.push(next);
 }
 let color:ColorDraft|undefined;
 if(value.countryColor!==null){
  const row=object(value.countryColor);exact(row,['original','modified','edits']);const original=str(row.original),modified=str(row.modified);
  for(const item of array(row.edits,2000)){
   const e=object(item);exact(e,['tag','field','value']);const t=tag(e.tag,tags),field=str(e.field) as ColorEdit['field'];if(!['color','color_ui'].includes(field)||seen.has('color:'+t+':'+field))throw Error('Invalid color checkpoint');seen.add('color:'+t+':'+field);
   const next=colorDraft(color?.modified??original,color,{tag:t,field,value:str(e.value)});if(!next||next.edits.length!==(color?.edits.length??0)+1)throw Error('Unchanged color checkpoint');color=next;
  }
  if(!color||color.modified!==modified)throw Error('Color script differs from replay');
 }
 let names:CountryNameEdit[]=[];
 for(const item of array(value.countryNames,5000)){
  const row=object(item);exact(row,['tag','language','path','key','original','value']);const e={tag:tag(row.tag,tags),language:str(row.language),path:str(row.path),key:str(row.key),original:str(row.original),value:str(row.value)};
  const next=countryNameDraft(names,e);if(next.length!==names.length+1)throw Error('Duplicate or unchanged country name');names=next;
 }
 for(const item of array(value.countryCultures,1000)){
  const row=object(item);exact(row,['tag','path','original','modified','changes']);const t=tag(row.tag,tags),path=str(row.path),original=str(row.original),modified=str(row.modified);
  if(seen.has('culture:'+path.toLowerCase())||seen.has('culture-tag:'+t))throw Error('Duplicate culture checkpoint');seen.add('culture:'+path.toLowerCase());seen.add('culture-tag:'+t);
  const changes=array(row.changes,2).map(item=>{const e=object(item);exact(e,['field','value']);const field=str(e.field) as CultureChange['field'];if(!CULTURE_FIELDS.includes(field))throw Error('Invalid culture field');return {field,value:str(e.value)};});
  // Only for deterministic replay. Membership in the actual observed catalog is
  // checked by the native validator, not inferred from the saved values.
  const catalog={graphical_culture:new Set(changes.filter(c=>c.field==='graphical_culture').map(c=>c.value)),graphical_culture_2d:new Set(changes.filter(c=>c.field==='graphical_culture_2d').map(c=>c.value))};
  let draft:CultureDraft|undefined;
  for(const change of changes){const next=cultureDraft(entry(t,path,'definition'),draft?.modified??original,draft,change,catalog);if(!next||next.changes.length!==(draft?.changes.length??0)+1)throw Error('Duplicate or unchanged culture');draft=next;}
  if(!draft||draft.modified!==modified)throw Error('Culture script differs from replay');cultures.push(draft);
 }
 for(const item of array(value.countryFlags,200)){
  const row=object(item);exact(row,['tag','stem','original','modified']);const t=tag(row.tag,tags),stem=str(row.stem),original=bytes(row.original),modified=bytes(row.modified);
  if(seen.has('flag:'+stem.toLowerCase()))throw Error('Duplicate flag checkpoint');seen.add('flag:'+stem.toLowerCase());
  const draft=flagDraft(t,stem,original,original,undefined,modified);if(!draft)throw Error('Unchanged flag checkpoint');flags.push(draft);
 }
 return {capitals,color,names,cultures,flags};
}
