// Game content languages are independent of editor interface language.
export const GAME_LANGUAGES=['english','korean','japanese','simp_chinese','german','french','spanish','russian','polish','braz_por'] as const;
export type GameLanguage=typeof GAME_LANGUAGES[number];
export type NameOverrides=Partial<Record<GameLanguage,string>>;
export const LANGUAGE_NAMES:Record<GameLanguage,string>={english:'English',korean:'한국어',japanese:'日本語',simp_chinese:'简体中文',german:'Deutsch',french:'Français',spanish:'Español',russian:'Русский',polish:'Polski',braz_por:'Português (Brasil)'};
export function stateNameLanguage(path:string):GameLanguage|undefined{
 return GAME_LANGUAGES.find(l=>path==='localisation/'+l+'/state_names_l_'+l+'.yml');
}
export function victoryNameLanguage(path:string):GameLanguage|undefined{
 return GAME_LANGUAGES.find(l=>path==='localisation/'+l+'/victory_points_l_'+l+'.yml');
}
export function regionNameLanguage(path:string):GameLanguage|undefined{
 return GAME_LANGUAGES.find(l=>path==='localisation/'+l+'/strategic_region_names_l_'+l+'.yml');
}
export type NameCatalog=Map<number,string|null>;
export function parseStateNames(raw:string,language:GameLanguage,namespace:'STATE'|'VICTORY_POINTS'|'STRATEGICREGION'='STATE'):NameCatalog{
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 const first=lines.find(s=>s.trim()&&!s.trimStart().startsWith('#'));
 if(first?.trim()!=='l_'+language+':')throw Error('Unexpected localisation header');
 const entries:NameCatalog=new Map();
 const prefixPattern=new RegExp('^\\s*'+namespace+'_(\\d+)\\s*:');
 const valuePattern=new RegExp('^\\s*'+namespace+'_\\d+:\\d*\\s*"([^"\\\\]*)"\\s*(?:#.*)?$');
 for(const line of lines){
  const prefix=line.match(prefixPattern);if(!prefix)continue;
  const id=Number(prefix[1]);if(!Number.isSafeInteger(id)||id<=0||String(id)!==prefix[1])continue;
  const value=line.match(valuePattern);
  entries.set(id,entries.has(id)?null:value?value[1]:null);
 }
 return entries;
}
// Plain names only: richer scripted localisation must use a later source editor.
export function validStateName(value:string):boolean{
 return value===value.trim()&&value.length>0&&[...value].length<=160&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(value);
}
export function updateNames(before:NameOverrides,changes:NameOverrides,catalogs:ReadonlyMap<GameLanguage,NameCatalog>,id:number):NameOverrides{
 const next={...before};
 for(const [lang,value] of Object.entries(changes)){
  const l=lang as GameLanguage,cat=catalogs.get(l);
  if(!GAME_LANGUAGES.includes(l)||!cat||cat.get(id)===null||typeof value!=='string')throw Error('Unavailable or ambiguous localisation: '+lang);
  if(value===''||value===cat.get(id)){delete next[l];continue;}
  if(!validStateName(value))throw Error('Invalid plain state name: '+lang);
  next[l]=value;
 }
 return next;
}
export function stateNameKey(id:number,key:string|null):boolean{return Number.isSafeInteger(id)&&id>0&&key==='STATE_'+id;}
export function nameEntries(names:NameOverrides|undefined){return GAME_LANGUAGES.flatMap(language=>names?.[language]===undefined?[]:[{language,value:names[language]!}]);}
