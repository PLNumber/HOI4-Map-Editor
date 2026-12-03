import {directNode,type ScriptNode} from './script-document.ts';
import {WEATHER_KEYS} from './weather-data.ts';
export type WeatherEdit={period:number;key:string;value:string};
const decimal=(s:string)=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&s.length<=24&&Number.isFinite(Number(s));
const date=(s:string)=>/^\d{1,2}\.\d{1,2}$/.test(s)&&Number(s.split('.')[0])<=30&&Number(s.split('.')[1])<=11;
function periods(raw:string){
 const n=directNode(raw,['strategic_region','weather']);
 if(!n?.children||raw[n.valueStart]!=='{')throw Error('Missing plain weather block');
 return n.children.filter(n=>n.key==='period').map(n=>{if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported weather period');return n;});
}
function field(p:ScriptNode,key:string){const a=p.children!.filter(n=>n.key===key);if(a.length!==1||a[0].operator!=='=')return undefined;return a[0];}
export function weatherSlots(raw:string){
 return periods(raw).map((p,period)=>{
  const result:{period:number;key:string;value:string}[]=[];
  for(const key of ['between','temperature',...WEATHER_KEYS]){
   const n=field(p,key);if(!n)continue;
   if(key==='between'||key==='temperature'){
    if(!n.children||raw[n.valueStart]!=='{'||n.children.length!==2||n.children.some(c=>c.key!==null||c.children))continue;
    const values=n.children.map(c=>raw.slice(c.valueStart,c.valueEnd));
    if(key==='between'?!values.every(date):!values.every(decimal)||Number(values[0])>Number(values[1]))continue;
    result.push({period,key,value:values.join(' ')});
   }else{const value=raw.slice(n.valueStart,n.valueEnd);if(!n.children&&decimal(value)&&Number(value)>=0)result.push({period,key,value});}
  }
  return result;
 });
}
export function patchWeather(raw:string,changes:readonly WeatherEdit[]){
 const ps=periods(raw),slots=weatherSlots(raw),seen=new Set<string>(),spans:{a:number;b:number;value:string}[]=[];
 for(const c of changes){
  const key=c.period+':'+c.key;if(seen.has(key))throw Error('Duplicate weather edit');seen.add(key);
  const old=slots[c.period]?.find(s=>s.key===c.key);if(!old)throw Error('Unavailable weather field');
  const n=field(ps[c.period],c.key)!;
  if(c.key==='between'||c.key==='temperature'){
   const values=c.value.trim().split(/\s+/);
   if(values.length!==2||(c.key==='between'?!values.every(date):!values.every(decimal)||Number(values[0])>Number(values[1])||values.some(v=>Math.abs(Number(v))>200)))throw Error('Invalid weather range');
   for(const [i,child] of n.children!.entries())if(raw.slice(child.valueStart,child.valueEnd)!==values[i])spans.push({a:child.valueStart,b:child.valueEnd,value:values[i]});
  }else{if(!decimal(c.value)||Number(c.value)<0||Number(c.value)>1)throw Error('Weather weights must be between 0 and 1');if(c.value!==old.value)spans.push({a:n.valueStart,b:n.valueEnd,value:c.value});}
 }
 let next=raw;for(const s of spans.sort((a,b)=>b.a-a.a))next=next.slice(0,s.a)+s.value+next.slice(s.b);
 return next;
}
