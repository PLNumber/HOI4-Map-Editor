import {popularityValue,validPopularity,patchPopularity,validElectionDate,popularityEntries} from './country-popularity.ts';
import {directNode,editDirect,parseScript} from './script-document.ts';
export const INITIAL_FIELDS=['set_research_slots','set_convoys','set_political_power','add_political_power','add_manpower','army_experience','navy_experience','air_experience'] as const;
export type InitialField=typeof INITIAL_FIELDS[number];
export const POLITICS_FIELDS=['ruling_party','elections_allowed','election_frequency','set_stability','set_war_support','last_election','set_popularities',...INITIAL_FIELDS] as const;
export type PoliticsField=typeof POLITICS_FIELDS[number];
export type PoliticsChange={field:PoliticsField;value:string;date?:string};
export type PoliticsDraft={tag:string;path:string;original:string;modified:string;changes:PoliticsChange[]};
export function politicsIdeologyReferences(changes:readonly PoliticsChange[]):string[]{return [...new Set(changes.flatMap(c=>c.field==='ruling_party'?[c.value]:c.field==='set_popularities'?popularityEntries(c.value).map(e=>e.key):[]))];}
const ident=(s:string)=>/^[A-Za-z0-9_]+$/.test(s)&&s.length<=128;
const fieldPath=(f:PoliticsField)=>(f.startsWith('set_')||INITIAL_FIELDS.some(k=>k===f))?[f]:['set_politics',f];
export function ideologyCatalog(raws:readonly string[]):Set<string>{
 const counts=new Map<string,number>();for(const raw of raws){for(const root of parseScript(raw)){if(root.key!=='ideologies')continue;if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported ideology catalog');for(const n of root.children){if(n.key&&ident(n.key)&&n.operator==='='&&n.children&&raw[n.valueStart]==='{')counts.set(n.key,(counts.get(n.key)??0)+1);}}}return new Set([...counts].filter(([,n])=>n===1).map(([k])=>k));
}
export function validInitial(field:InitialField,value:string):boolean{
 if(value.length>20)return false;
 const integer=field==='set_research_slots'||field==='set_convoys'||field==='add_manpower';
 const additive=field.startsWith('add_')||field.endsWith('_experience');
 if(!(integer?/^-?\d+$/.test(value):/^-?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)))return false;
 const n=Number(value),max=field==='set_research_slots'?100:field==='set_convoys'||field==='add_manpower'?2147483647:1000000;
 return Number.isFinite(n)&&n>=(additive?-max:0)&&n<=max;
}
export function validPolitics(field:PoliticsField,value:string,ideologies:ReadonlySet<string>):boolean{
 if(INITIAL_FIELDS.some(k=>k===field))return validInitial(field as InitialField,value);
 if(field==='last_election')return validElectionDate(value);
 if(field==='set_popularities')return validPopularity(value,ideologies);
 if(field==='ruling_party')return ident(value)&&ideologies.has(value);
 if(field==='elections_allowed')return value==='yes'||value==='no';
 if(field==='election_frequency')return /^\d{1,4}$/.test(value)&&Number(value)>=1&&Number(value)<=1200;
 return ['set_stability','set_war_support'].includes(field)&&/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)&&value.length<=20&&Number(value)<=1;
}
// Date scopes are canonical day keys; duplicate spellings are ambiguous.
function canonicalDate(key:string):string|null{
 if(!/^\d{1,4}\.\d{1,2}\.\d{1,2}$/.test(key)||!validElectionDate(key))return null;
 return key.split('.').map(Number).join('.');
}
export function countryHistoryDates(raw:string):string[]{
 const groups=new Map<string,number>();for(const n of parseScript(raw)){const date=n.key&&canonicalDate(n.key);if(date)groups.set(date,(groups.get(date)??0)+1);}
 return [...groups].filter(([date,count])=>count===1&&dateScope(raw,date)!==null).map(([date])=>date).sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
}
function dateScope(raw:string,date:string):{start:number;end:number}|null{
 if(canonicalDate(date)!==date)return null;
 const matches=parseScript(raw).filter(n=>n.key!==null&&canonicalDate(n.key)===date);
 if(matches.length!==1)return null;const n=matches[0];
 return n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{'&&n.close!==null?{start:n.valueStart+1,end:n.close}:null;
}
function scopeValue(raw:string,field:PoliticsField):string|null{if(field==='set_popularities')return popularityValue(raw);try{const n=directNode(raw,fieldPath(field));return n&&!n.children?raw.slice(n.valueStart,n.valueEnd):null;}catch{return null;}}
export function politicsValue(raw:string,field:PoliticsField,date?:string):string|null{try{if(date===undefined)return scopeValue(raw,field);const scope=dateScope(raw,date);return scope?scopeValue(raw.slice(scope.start,scope.end),field):null;}catch{return null;}}
export function patchPolitics(raw:string,changes:readonly PoliticsChange[],ideologies:ReadonlySet<string>):string{
 let next=raw;const seen=new Set<string>();for(const {field,value,date} of changes){const key=(date??'')+':'+field;if(!POLITICS_FIELDS.includes(field)||seen.has(key)||!validPolitics(field,value,ideologies))throw Error('Invalid politics change');seen.add(key);
  const scope=date===undefined?{start:0,end:next.length}:dateScope(next,date);if(!scope)throw Error('Missing or ambiguous dated history block');
  const body=next.slice(scope.start,scope.end),old=scopeValue(body,field);if(old===null||!validPolitics(field,old,ideologies))throw Error('Existing unique direct political field required: '+field);
  if(old!==value){const patched=field==='set_popularities'?patchPopularity(body,value,ideologies):editDirect(body,fieldPath(field),value);next=next.slice(0,scope.start)+patched+next.slice(scope.end);}
 }return next;
}
export function politicsDraft(tag:string,path:string,original:string,current:string,previous:PoliticsDraft|undefined,change:PoliticsChange,ideologies:ReadonlySet<string>):PoliticsDraft|undefined{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!path.startsWith('history/countries/')||previous&&(previous.tag!==tag||previous.path!==path||previous.original!==original||previous.modified!==current)||!previous&&original!==current)throw Error('Stale or invalid country history');
 const old=politicsValue(original,change.field,change.date);if(old===null||!validPolitics(change.field,old,ideologies)||!validPolitics(change.field,change.value,ideologies))throw Error('Unsupported political field');const changes=(previous?.changes??[]).filter(c=>c.field!==change.field||c.date!==change.date);if(old!==change.value)changes.push({...change});if(!changes.length)return undefined;return {tag,path,original,modified:patchPolitics(original,changes,ideologies),changes};
}
