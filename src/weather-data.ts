import { definitions } from './vanilla-sources.ts';
export type WeatherPeriod={between:string[];temperature:[number,number]|null;weights:Record<string,number|null>;raw:string};
export type Weather={periods:WeatherPeriod[];issues:string[]};
export const WEATHER_KEYS=['no_phenomenon','rain_light','rain_heavy','snow','blizzard','arctic_water','mud','sandstorm','min_snow_level'] as const;
// The source uses zero-based day.month strings; never interpret them as decimal numbers.
export function weather(raw:string):Weather{
 const periods:WeatherPeriod[]=[],issues:string[]=[];
 try{
  const region=definitions(raw,'region','strategic_region'),blocks=region.filter(d=>d.key==='weather');
  if(blocks.length!==1)return {periods,issues:['Missing or ambiguous weather block']};
  for(const d of definitions(blocks[0].raw,'weather','weather')){
   if(d.key!=='period')continue;
   const tokens=[...d.raw.matchAll(/#[^\r\n]*|"(?:\\.|[^"\\])*"|[{}=]|[^\s#{}="]+/g)].map(m=>m[0]).filter(x=>!x.startsWith('#'));
   const fields=new Map<string,string[]>(),dups=new Set<string>();
   for(let i=3;i<tokens.length-1;){
    const key=tokens[i++];if(tokens[i++]!=='='||i>=tokens.length-1)throw Error('Malformed weather assignment');
    let v:string[]=[];
    if(tokens[i]==='{'){let depth=1,start=++i;while(i<tokens.length&&depth){if(tokens[i]==='{')depth++;if(tokens[i]==='}')depth--;i++;}if(depth)throw Error('Unclosed weather block');v=tokens.slice(start,i-1);}
    else v=[tokens[i++]];
    if(fields.has(key))dups.add(key);fields.set(key,v);
   }
   const get=(key:string)=>dups.has(key)?[]:fields.get(key)||[];
   const between=get('between'),t=get('temperature'),n=t.map(Number);
   const validDate=(s:string)=>/^\d{1,2}\.\d{1,2}$/.test(s)&&Number(s.split('.')[0])<=30&&Number(s.split('.')[1])<=11;
   const temp=t.length===2&&t.every(v=>/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v))&&n.every(Number.isFinite)&&n[0]<=n[1]?[n[0],n[1]] as [number,number]:null;
   if(between.length!==2||!between.every(validDate))issues.push('Invalid period date at '+(periods.length+1));
   if(!temp)issues.push('Invalid temperature at period '+(periods.length+1));
   const weights:WeatherPeriod['weights']={};
   for(const k of WEATHER_KEYS){const v=get(k);if(!fields.has(k))continue;const x=Number(v[0]);weights[k]=v.length===1&&/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v[0])&&Number.isFinite(x)&&x>=0?x:null;if(weights[k]===null)issues.push('Invalid '+k+' at period '+(periods.length+1));}
   periods.push({between,temperature:temp,weights,raw:d.raw});
  }
 }catch(e){issues.push(String(e));}
 return {periods,issues};
}
