import {popularityValue,validPopularity,patchPopularity,validElectionDate} from './country-popularity.ts';
import {directNode,editDirect,parseScript} from './script-document.ts';
export const INITIAL_FIELDS=['set_research_slots','set_convoys','set_political_power','add_political_power','add_manpower','army_experience','navy_experience','air_experience'] as const;
export type InitialField=typeof INITIAL_FIELDS[number];
export const POLITICS_FIELDS=['ruling_party','elections_allowed','election_frequency','set_stability','set_war_support','last_election','set_popularities',...INITIAL_FIELDS] as const;
export type PoliticsField=typeof POLITICS_FIELDS[number];
export type PoliticsChange={field:PoliticsField;value:string};
export type PoliticsDraft={tag:string;path:string;original:string;modified:string;changes:PoliticsChange[]};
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
export function politicsValue(raw:string,field:PoliticsField):string|null{if(field==='set_popularities')return popularityValue(raw);try{const n=directNode(raw,fieldPath(field));return n&&!n.children?raw.slice(n.valueStart,n.valueEnd):null;}catch{return null;}}
export function patchPolitics(raw:string,changes:readonly PoliticsChange[],ideologies:ReadonlySet<string>):string{
 let next=raw;const seen=new Set<string>();for(const {field,value} of changes){if(!POLITICS_FIELDS.includes(field)||seen.has(field)||!validPolitics(field,value,ideologies))throw Error('Invalid politics change');seen.add(field);const old=politicsValue(next,field);if(old===null||!validPolitics(field,old,ideologies))throw Error('Existing unique direct political field required: '+field);if(old!==value)next=field==='set_popularities'?patchPopularity(next,value,ideologies):editDirect(next,fieldPath(field),value);}return next;
}
export function politicsDraft(tag:string,path:string,original:string,current:string,previous:PoliticsDraft|undefined,change:PoliticsChange,ideologies:ReadonlySet<string>):PoliticsDraft|undefined{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!path.startsWith('history/countries/')||previous&&(previous.tag!==tag||previous.path!==path||previous.original!==original||previous.modified!==current)||!previous&&original!==current)throw Error('Stale or invalid country history');
 const old=politicsValue(original,change.field);if(old===null||!validPolitics(change.field,old,ideologies)||!validPolitics(change.field,change.value,ideologies))throw Error('Unsupported political field');const changes=(previous?.changes??[]).filter(c=>c.field!==change.field);if(old!==change.value)changes.push({...change});if(!changes.length)return undefined;return {tag,path,original,modified:patchPolitics(original,changes,ideologies),changes};
}
