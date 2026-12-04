import {parseScript} from './script-document.ts';
import {sourceIdeologyIds,validateIdeologyDrafts,type IdeologyDraft,type IdeologyTypeExtension} from './ideology-create.ts';
import {validateCountryTraitRefs} from './country-trait-create.ts';
export type CountryLeaderDraft={ideology:string;expire?:string;traits?:string[]};
export type LeaderIdeologyType={id:string;group:string};
export function leaderIdeologyTypes(raws:readonly string[],drafts:readonly IdeologyDraft[],extensions:readonly IdeologyTypeExtension[]):LeaderIdeologyType[]{
 const registry=validateIdeologyDrafts(sourceIdeologyIds(raws),drafts,extensions);
 const rows:LeaderIdeologyType[]=[];
 for(const raw of raws)for(const root of parseScript(raw).filter(n=>n.key==='ideologies'))for(const group of root.children??[])for(const types of (group.children??[]).filter(n=>n.key==='types'))for(const type of types.children??[])if(group.key&&type.key)rows.push({id:type.key,group:group.key});
 for(const d of drafts)for(const t of d.types)rows.push({id:t.id,group:d.id});
 for(const e of extensions)rows.push({id:e.type.id,group:e.group});
 return rows.filter(t=>registry.resolve('ideology_type',t.id)&&registry.resolve('ideology',t.group)&&/^[A-Za-z0-9_]{1,128}$/.test(t.id)).sort((a,b)=>a.group.localeCompare(b.group)||a.id.localeCompare(b.id));
}
export function validLeaderExpiry(s:string):boolean{
 if(!/^\d{1,4}\.\d{1,2}\.\d{1,2}(?:\.\d{1,2})?$/.test(s))return false;
 const [y,m,d,h]=s.split('.').map(Number);const days=[31,y%4===0&&(y%100!==0||y%400===0)?29:28,31,30,31,30,31,31,30,31,30,31];
 return y>=1&&m>=1&&m<=12&&d>=1&&d<=days[m-1]&&(h===undefined||h>=1&&h<=24);
}
export function validateCountryLeaderRoles(roles:readonly CountryLeaderDraft[],types?:readonly LeaderIdeologyType[],traitIds?:readonly string[]):void{
 if(!Array.isArray(roles)||roles.length>16)throw Error('Invalid country leader roles');const seen=new Set<string>();const groups=new Set<string>();
 for(const r of roles){if(!/^[A-Za-z0-9_]{1,128}$/.test(r.ideology)||seen.has(r.ideology.toLowerCase())||(r.expire!==undefined&&!validLeaderExpiry(r.expire)))throw Error('Invalid or duplicate country leader role');seen.add(r.ideology.toLowerCase());validateCountryTraitRefs(r.traits??[],traitIds);
  if(types){const t=types.find(t=>t.id===r.ideology);if(!t||groups.has(t.group.toLowerCase()))throw Error('Unknown subtype or duplicate leader ideology group');groups.add(t.group.toLowerCase());}
 }
}
export function countryLeaderText(roles:readonly CountryLeaderDraft[]):string{
 validateCountryLeaderRoles(roles);return roles.map(r=>'  country_leader = {\n   ideology = '+r.ideology+'\n'+(r.expire?'   expire = "'+r.expire+'"\n':'')+(r.traits?.length?'   traits = { '+r.traits.join(' ')+' }\n':'')+'  }\n').join('');
}
