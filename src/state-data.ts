export type Field={key:string;value:string};
export type StateInput={members:number[];fields:Field[];history:Field[]};
export type Values=Map<string,number|null>;
export type StateData={general:Values;resources:Values;buildings:Values;provinceBuildings:Map<number,Values>;vp:Map<number,number|null>;cores:string[];claims:string[];owners:string[];controllers:string[];issues:string[];unresolvedHistory:number};
// The bundle stores normalized tokens for direct assignments. Never evaluate dates/triggers.
function tokens(s:string):string[]{return s.match(/"(?:\\.|[^"\\])*"|[{}=]|[^\s{}="]+/g)||[];}
function block(s:string):Field[]{
 const t=tokens(s);if(t[0]!=='{'||t[t.length-1]!=='}')throw Error('Expected block');const out:Field[]=[];
 for(let i=1;i<t.length-1;){const key=t[i++];if(t[i++]!=='='||i>=t.length-1)throw Error('Expected assignment');const start=i;
  if(t[i]!=='{'&&t[i+1]==='{')i++;
  if(t[i]==='{'){let depth=0;do{if(i>=t.length-1)throw Error('Unclosed value');if(t[i]==='{')depth++;if(t[i]==='}')depth--;i++;}while(depth);}else i++;
  out.push({key,value:t.slice(start,i).join(' ')});
 }return out;
}
function number(s:string):number|null{if(!/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.trim()))return null;const n=Number(s);return Number.isFinite(n)&&n>=0&&n<=Number.MAX_SAFE_INTEGER?n:null;}
export function stateData(s:StateInput):StateData{
 const d:StateData={general:new Map(),resources:new Map(),buildings:new Map(),provinceBuildings:new Map(),vp:new Map(),cores:[],claims:[],owners:[],controllers:[],issues:[],unresolvedHistory:0};
 const members=new Set(s.members);
 function put<K>(m:Map<K,number|null>,k:K,v:number|null,context:string){if(m.has(k)){m.set(k,null);d.issues.push('Repeated '+context+' '+String(k));}else{m.set(k,v);if(v===null)d.issues.push('Unsupported '+context+' '+String(k));}}
 function parse(f:Field,fn:(a:Field)=>void){try{for(const a of block(f.value))fn(a);}catch{d.issues.push('Unsupported '+f.key+' block');}}
 for(const f of s.fields){if(['manpower','local_supplies','buildings_max_level_factor'].includes(f.key))put(d.general,f.key,number(f.value),'state value');if(f.key==='resources')parse(f,a=>put(d.resources,a.key,number(a.value),'resource'));}
 for(const f of s.history){
  if(f.key==='buildings')parse(f,a=>{if(/^\d+$/.test(a.key)){const id=Number(a.key);if(!members.has(id)){d.issues.push('Building province outside state: '+id);return;}let m=d.provinceBuildings.get(id);if(!m){m=new Map();d.provinceBuildings.set(id,m);}parse(a,b=>put(m!,b.key,number(b.value),'province building '+id));}else put(d.buildings,a.key,number(a.value),'state building');});
  else if(f.key==='victory_points'){const t=tokens(f.value);const id=Number(t[1]),score=number(t[2]||'');if(t.length!==4||t[0]!=='{'||t[3]!=='}'||!Number.isSafeInteger(id)||!members.has(id)){d.issues.push('Invalid or out-of-state victory point: '+f.value);continue;}put(d.vp,id,score,'victory point');}
  else if(['owner','controller','add_core_of','add_claim_by'].includes(f.key)){if(!/^[A-Za-z0-9_]+$/.test(f.value)){d.issues.push('Unsupported '+f.key);continue;}const list=f.key==='owner'?d.owners:f.key==='controller'?d.controllers:f.key==='add_core_of'?d.cores:d.claims;list.push(f.value);}
  else if(/^\d+\.\d+\.\d+$/.test(f.key)||/^(if|else_if|else)$/i.test(f.key))d.unresolvedHistory++;
 }
 return d;
}
export type MetricKind='general'|'resources'|'buildings'|'provinceBuildings'|'vp';
export function metricValue(d:StateData|undefined,kind:MetricKind,key:string,province:number):number|null|undefined{
 if(!d)return undefined;if(kind==='vp')return d.vp.get(province);if(kind==='provinceBuildings')return d.provinceBuildings.get(province)?.get(key);return d[kind].get(key);
}
export const METRIC_COLORS=['#e5ebed','#d4e8d4','#add3ad','#7cb88e','#478f70','#245c49'] as const;
export function metricColor(v:number|null|undefined,max:number):string{if(v===undefined)return '#b8b8b8';if(v===null)return '#c6a2ce';if(v===0)return METRIC_COLORS[0];return METRIC_COLORS[Math.min(5,Math.max(1,Math.ceil(5*v/Math.max(max,v))))];}
