import {registrationKind,type RegistrationKind} from './country-tag-policy.ts';
import {parseScript,directNode,editDirect} from './script-document.ts';
export type CountrySource={path:string;raw:string};
export type CountryEntry={tag:string;registration:RegistrationKind;tagPath:string;definition:string|null;history:string|null;sharedWith:string[];issues:string[]};
export type CountryCatalog={entries:CountryEntry[];issues:string[]};
const tagPattern=/^[A-Z0-9]{3}$/;
export function countryCatalog(sources:readonly CountrySource[],paths:readonly string[]):CountryCatalog{
 const files=new Map<string,string[]>(),histories=new Map<string,string[]>(),entries:CountryEntry[]=[],issues:string[]=[];
 for(const path of paths){const k=path.toLowerCase();const f=files.get(k)??[];f.push(path);files.set(k,f);const m=path.match(/^history\/countries\/([A-Z0-9]{3})(?:[ -][^/]+)?\.txt$/i);if(m){const tag=m[1].toUpperCase(),h=histories.get(tag)??[];h.push(path);histories.set(tag,h);}}
 for(const {path,raw} of sources){if(!/^common\/country_tags\/.+\.txt$/i.test(path))continue;try{const nodes=parseScript(raw),registration=registrationKind(raw,nodes);if(registration==='unresolved')issues.push(path+': Unsupported dynamic_tags marker');for(const n of nodes){
  if(!n.key||!tagPattern.test(n.key))continue;
  const tag=n.key,problems:string[]=[],value=raw.slice(n.valueStart,n.valueEnd);let definition:string|null=null;
  if(n.operator==='='&&!n.children&&/^"countries\/[^"\\:\r\n]+\.txt"$/i.test(value)){
   const candidate='common/'+value.slice(1,-1);const matches=files.get(candidate.toLowerCase())??[];
   if(candidate.split('/').some(p=>!p||p==='.'||p==='..'))problems.push('Unsafe definition path');else if(matches.length!==1)problems.push('Missing or ambiguous definition path');else definition=matches[0];
  }else problems.push('Unsupported tag assignment');
  const h=histories.get(tag)??[];if(h.length>1)problems.push('Ambiguous history files');
  entries.push({tag,registration,tagPath:path,definition,history:h.length===1?h[0]:null,sharedWith:[],issues:problems});
 }}catch(err){issues.push(path+': '+String(err));}}
 const counts=new Map<string,number>(),owners=new Map<string,Set<string>>();
 for(const e of entries){counts.set(e.tag,(counts.get(e.tag)??0)+1);if(e.definition){const group=owners.get(e.definition)??new Set<string>();group.add(e.tag);owners.set(e.definition,group);}}
 for(const e of entries){if(counts.get(e.tag)!>1)e.issues.push('Duplicate tag');if(e.definition)e.sharedWith=[...owners.get(e.definition)!].filter(t=>t!==e.tag).sort();}
 return {entries:entries.sort((a,b)=>a.tag.localeCompare(b.tag)||a.tagPath.localeCompare(b.tagPath)),issues};
}
export function countryScalar(raw:string,key:string):{value:string|null;issue:string|null}{
 try{const n=directNode(raw,[key]);if(!n)return {value:null,issue:null};if(n.children)throw Error('Expected scalar');return {value:raw.slice(n.valueStart,n.valueEnd),issue:null};}catch(err){return {value:null,issue:String(err)};}
}
export function patchCountryCapital(raw:string,state:number,states:ReadonlySet<number>):string{
 if(!Number.isSafeInteger(state)||state<=0||!states.has(state))throw Error('Unknown capital state');
 const before=countryScalar(raw,'capital');if(before.issue||before.value!==null&&!/^\d+$/.test(before.value))throw Error('Unsupported capital assignment');
 return editDirect(raw,['capital'],String(state));
}
export function patchCountryCulture(raw:string,key:'graphical_culture'|'graphical_culture_2d',value:string,catalog:ReadonlySet<string>):string{
 if(!['graphical_culture','graphical_culture_2d'].includes(key)||!/^[A-Za-z0-9_.-]+$/.test(value)||!catalog.has(value))throw Error('Unknown graphical culture');
 const before=countryScalar(raw,key);if(before.issue||before.value!==null&&!/^[A-Za-z0-9_.-]+$/.test(before.value))throw Error('Unsupported culture assignment');
 return editDirect(raw,[key],value);
}
