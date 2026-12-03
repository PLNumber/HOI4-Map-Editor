export type CountryNameSlot={key:string;value:string;line:number};
export type CountryNameEdit={tag:string;language:string;path:string;key:string;original:string;value:string};
export const NAME_LANGUAGES=['english','korean','japanese','simp_chinese','german','french','spanish','russian','polish','braz_por'] as const;
export function countryNameLanguage(path:string):string|undefined{
 return NAME_LANGUAGES.find(l=>{const prefix='localisation/'+l+'/';if(!path.startsWith(prefix))return false;const parts=path.slice(prefix.length).split('/');if(parts.some(p=>!p||p==='.'||p==='..'||/[\\:\u0000]/.test(p)))return false;const name=parts[parts.length-1];return ['countries','country_names','parties','party_names'].some(stem=>name===stem+'_l_'+l+'.yml'||name.endsWith('_'+stem+'_l_'+l+'.yml'));});
}
export function plainCountryName(s:string):boolean{return s===s.trim()&&[...s].length>0&&[...s].length<=160&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(s);}
export function countryNameSlots(raw:string,tag:string,language:string):CountryNameSlot[]{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!NAME_LANGUAGES.some(l=>l===language))throw Error('Invalid country name target');
 const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
 if(lines.find(s=>s.trim()&&!s.trimStart().startsWith('#'))?.trim()!=='l_'+language+':')throw Error('Unexpected localisation header');
 const keys=new Map<string,CountryNameSlot|null>();
 for(let i=0;i<lines.length;i++){
  const line=lines[i],k=line.match(/^\s*([A-Za-z0-9_]+)\s*:/)?.[1];
  if(!k||k!==tag&&!k.startsWith(tag+'_'))continue;
  const match=line.match(/^\s*[A-Za-z0-9_]+:\d*\s*"([^"\\]*)"\s*(?:#.*)?$/);
  keys.set(k,keys.has(k)||!match||!plainCountryName(match[1])?null:{key:k,value:match[1],line:i+1});
 }
 return [...keys.values()].filter((s):s is CountryNameSlot=>s!==null).sort((a,b)=>a.key.localeCompare(b.key));
}
export function countryNameDraft(before:readonly CountryNameEdit[],edit:CountryNameEdit):CountryNameEdit[]{
 if(countryNameLanguage(edit.path)!==edit.language||!/^[A-Z0-9]{3}$/.test(edit.tag)||!/^[A-Za-z0-9_]+$/.test(edit.key)||edit.key!==edit.tag&&!edit.key.startsWith(edit.tag+'_')||!plainCountryName(edit.original)||!plainCountryName(edit.value))throw Error('Invalid country name edit');
 const existing=before.find(e=>e.language===edit.language&&e.key===edit.key);
 if(existing&&(existing.path!==edit.path||existing.original!==edit.original||existing.tag!==edit.tag))throw Error('Conflicting localisation source');
 const next=before.filter(e=>e.language!==edit.language||e.key!==edit.key);
 if(edit.value!==edit.original)next.push({...edit});return next;
}
