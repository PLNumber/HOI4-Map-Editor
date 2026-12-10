import {plainCountryName} from './country-name-edit.ts';
// Display-only literal localisation. Do not infer engine precedence or expand dynamic text.
export type DisplayLanguage='english'|'korean';
export type CountryVariant={key:string;value:string;language:DisplayLanguage};
export function displayCountryFile(path:string):DisplayLanguage|undefined{
 const m=path.match(/^localisation\/(english|korean)\/(?:[^/]+\/)*(?:[^/]+_)?(?:countries|country_names)_l_(english|korean)\.yml$/);
 return m&&m[1]===m[2]?m[1] as DisplayLanguage:undefined;
}
export function literalDisplayNames(raws:readonly string[],language:DisplayLanguage):Map<string,string>{
 const seen=new Map<string,string|null>();
 for(const raw of raws){
  const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
  if(lines.find(s=>s.trim()&&!s.trimStart().startsWith('#'))?.trim()!=='l_'+language+':')continue;
  for(const line of lines){
   const key=line.match(/^\s*([\p{L}\p{N}_.-]+)\s*:/u)?.[1];
   if(!key)continue;
   const m=line.match(/^\s*[\p{L}\p{N}_.-]+:\d*\s*"([^"\\]*)"\s*(?:#.*)?$/u);
   seen.set(key,seen.has(key)||!m||!plainCountryName(m[1])?null:m[1]);
  }
 }
 return new Map([...seen].filter((row):row is [string,string]=>row[1]!==null));
}
export function displayName(key:string,language:DisplayLanguage,english:ReadonlyMap<string,string>,korean:ReadonlyMap<string,string>):{value:string;language:DisplayLanguage}|undefined{
 if(language==='korean'&&korean.has(key))return {value:korean.get(key)!,language:'korean'};
 if(english.has(key))return {value:english.get(key)!,language:'english'};
 return undefined;
}
export function countryVariants(tag:string,language:DisplayLanguage,english:ReadonlyMap<string,string>,korean:ReadonlyMap<string,string>):CountryVariant[]{
 if(!/^[A-Z0-9]{3}$/.test(tag))return [];
 return ['democratic','communism','fascism','neutrality'].flatMap(suffix=>{
  const key=tag+'_'+suffix,found=displayName(key,language,english,korean);
  return found?[{key,...found}]:[];
 });
}

// Domain display catalogs are deliberately separate from editable localisation slots.
export type EntityDisplayDomain='characters'|'ideologies'|'ideas'|'focus'|'traits';
export type EntityDisplayCatalog={english:Map<string,string>;korean:Map<string,string>};
export const emptyEntityDisplayCatalog=():EntityDisplayCatalog=>({english:new Map(),korean:new Map()});
export function entityDisplayFile(path:string,domain:EntityDisplayDomain):DisplayLanguage|undefined{
 const match=path.match(/^localisation\/(english|korean)\/(?:[^/]+\/)*([^/]+)_l_(english|korean)\.yml$/);
 if(!match||match[1]!==match[3])return undefined;
 const stem=match[2];
 if(domain==='traits')return /(?:^|_)(?:traits|leader_traits)(?:_|$)/i.test(stem)?match[1] as DisplayLanguage:undefined;
 if(domain==='focus')return /(?:^|_)(?:focus|focuses)(?:_|$)/i.test(stem)?match[1] as DisplayLanguage:undefined;
 if(domain==='ideas')return /(?:^|_)(?:ideas|national_spirits)(?:_|$)/i.test(stem)?match[1] as DisplayLanguage:undefined;
 const suffixes=domain==='characters'?['characters','character_names','names']:['ideologies'];
 return suffixes.some(s=>stem===s||stem.endsWith('_'+s))?match[1] as DisplayLanguage:undefined;
}
export function resolveEntityDisplayName(key:string,language:DisplayLanguage,catalog:EntityDisplayCatalog,overrides:readonly {key:string;language:string;value:string}[]=[]):string|undefined{
 const find=(lang:DisplayLanguage)=>overrides.find(e=>e.language===lang&&e.key===key)?.value??catalog[lang].get(key);
 return (language==='korean'?find('korean'):undefined)??find('english');
}
export function characterDisplayName(id:string,name:string|null,language:DisplayLanguage,catalog:EntityDisplayCatalog,sessionName?:string):string{
 if(sessionName)return sessionName;
 if(!name)return id;
 // Quoted plain names can be literals or quoted localisation keys. Prefer exact lookup.
 const quoted=/^"([^"\\\r\n]*)"$/.exec(name);
 const key=quoted?quoted[1]:name;
 const resolved=resolveEntityDisplayName(key,language,catalog);
 if(resolved)return resolved;
 return quoted&&plainCountryName(key)?key:id;
}
