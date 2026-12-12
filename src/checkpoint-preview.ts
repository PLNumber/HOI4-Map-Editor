import {sharedDraftFromPayload} from './shared-script-draft.ts';
import {gfxDraftFromPayload} from './gfx-draft.ts';
import {contentDraftFromPayload} from './content-draft.ts';
import {readSplitPlans} from './province-create.ts';
// Preview only; do not treat summary validation as authoring validation.
const domains={
 Map:['changes','definitionChanges','pixelChanges','newProvince','mergedProvince','regionChanges','transportChanges','environmentChanges','placementChanges'],
 Countries:['countryChanges','countryColor','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry'],
 Ideologies:['ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames'],
 Characters:['characterDrafts','originalCharacterDrafts'],
 Traits:['countryTraitDrafts','unitTraitDrafts','advisorCategory']
} as const;
const nullable=new Set(['newProvince','mergedProvince','countryColor','advisorCategory']);
export function checkpointSummary(raw:string):{domain:string;count:number}[]{
 const value:unknown=JSON.parse(raw);
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid checkpoint preview');
 const payload=value as Record<string,unknown>;
 const keys=Object.values(domains).flat();
 const gfx=gfxDraftFromPayload(raw),content=contentDraftFromPayload(raw),scripts=sharedDraftFromPayload(raw);
 if(Object.keys(payload).length!==keys.length+(gfx?1:0)+(content?1:0)+(scripts?1:0))throw Error('Invalid checkpoint preview fields');
 const rows=Object.entries(domains).map(([domain,fields])=>({domain,count:fields.reduce<number>((n,key)=>{
  const v=payload[key];
  if(nullable.has(key)){if(v===null)return n;if(v&&typeof v==='object'&&!Array.isArray(v))return n+(key==='newProvince'&&'plans' in v?readSplitPlans(v).length:1);}
  else if(Array.isArray(v))return n+v.length;
  throw Error('Invalid checkpoint preview field: '+key);
 },0)}));
 return [...rows,...(gfx?[{domain:'Graphics',count:gfx.length}]:[]),...(content?[{domain:'Focuses and ideas',count:content.reduce((n,d)=>n+d.changes.length,0)}]:[]),...(scripts?[{domain:'Shared scripts',count:scripts.length}]:[])];
}
