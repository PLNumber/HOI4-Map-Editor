import {NAME_LANGUAGES,plainCountryName} from './country-name-edit.ts';
import {directNode} from './script-document.ts';
export type IdeologyLocEdit={language:string;path:string;key:string;original:string;value:string};
type Ids={groups:readonly string[];types:readonly string[]};
const ident=(s:string)=>/^[A-Za-z0-9_]{1,128}$/.test(s);
export function ideologyLocLanguage(path:string):string|undefined{
 return NAME_LANGUAGES.find(l=>{const prefix='localisation/'+l+'/';if(!path.startsWith(prefix))return false;const parts=path.slice(prefix.length).split('/');if(parts.some(p=>!p||p==='.'||p==='..'||/[\\:\u0000-\u001f]/.test(p)))return false;const name=parts[parts.length-1],suffix='ideologies_l_'+l+'.yml';return name===suffix||name.endsWith('_'+suffix);});
}
function idKeys(id:string,group:boolean):string[]{return ident(id)?[id,...(group?[id+'_noun']:[]),id+'_desc']:[];}
export function ideologyLocKeys(source:Ids,raw:string,group:string):Set<string>{
 const counts=new Map<string,number>();
 for(const key of [...source.groups.flatMap(id=>idKeys(id,true)),...source.types.flatMap(id=>idKeys(id,false))])counts.set(key.toLowerCase(),(counts.get(key.toLowerCase())??0)+1);
 const selected=idKeys(group,true);
 const types=directNode(raw,['ideologies',group,'types']);
 if(types?.children&&raw[types.valueStart]==='{')for(const n of types.children)if(n.key&&n.operator==='='&&n.children&&raw[n.valueStart]==='{')selected.push(...idKeys(n.key,false));
 return new Set(selected.filter(k=>counts.get(k.toLowerCase())===1));
}
export function ideologyLocSlots(files:ReadonlyMap<string,string>,language:string,keys:ReadonlySet<string>):IdeologyLocEdit[]{
 const seen=new Map<string,IdeologyLocEdit|null>();
 for(const [path,raw] of files){
  if(ideologyLocLanguage(path)!==language)throw Error('Invalid ideology localisation file');
  const lines=raw.replace(/^\uFEFF/,'').split(/\r?\n/);
  if(lines.find(s=>s.trim()&&!s.trimStart().startsWith('#'))?.trim()!=='l_'+language+':')throw Error('Unexpected localisation header');
  for(const line of lines){const key=line.match(/^\s*([A-Za-z0-9_]+)\s*:/)?.[1];if(!key||!keys.has(key))continue;
   const m=line.match(/^\s*[A-Za-z0-9_]+:\d*\s*"([^"\\]*)"\s*(?:#.*)?$/);
   seen.set(key,seen.has(key)||!m||!plainCountryName(m[1])?null:{language,path,key,original:m[1],value:m[1]});
  }
 }
 return [...seen.values()].filter((s):s is IdeologyLocEdit=>s!==null).sort((a,b)=>a.key.localeCompare(b.key));
}
export function stageIdeologyLoc(before:readonly IdeologyLocEdit[],edit:IdeologyLocEdit):IdeologyLocEdit[]{
 if(ideologyLocLanguage(edit.path)!==edit.language||!/^[A-Za-z0-9_]{1,133}$/.test(edit.key)||!plainCountryName(edit.original)||!plainCountryName(edit.value))throw Error('Invalid ideology localisation edit');
 const existing=before.find(e=>e.language===edit.language&&e.key===edit.key);
 if(existing&&(existing.path!==edit.path||existing.original!==edit.original))throw Error('Stale ideology localisation source');
 const next=before.filter(e=>e.language!==edit.language||e.key!==edit.key);if(edit.original!==edit.value)next.push({...edit});if(next.length>5000)throw Error('Too many ideology localisation edits');return next;
}
