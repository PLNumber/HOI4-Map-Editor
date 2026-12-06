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
