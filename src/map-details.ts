import type { StateData } from './state-data';
import {parseScript,type ScriptNode} from './script-document.ts';
import type { Point, Marker, Link } from './transport-model';
export type Label={id:string;point:Point;text:string;priority:number};
export type Capital={tag:string;state:number|null;source:string;issue?:string};
export type Placement={state:number;kind:string;x:number;y:number;z:number;rotation:number;reference:number;line:number};
export function factoryCounts(d:StateData){
 const values=['industrial_complex','arms_factory','dockyard'].map(k=>d.buildings.get(k));
 const text=values.map(v=>v===undefined?'–':v===null?'?':String(v)).join(' / ');
 const count=values.reduce<number>((n,v)=>n+(v??0),0);
 return {values,text,count,visible:count>0||values.some(v=>v===null)};
}
export function factoryLabel(id:number,d:StateData,point:Point):Label|null{
 const f=factoryCounts(d);return f.visible?{id:'factory:'+id,point,text:f.text,priority:f.count}:null;
}
export function railwayLabels(links:Link[]):Label[]{
 return links.filter(l=>!l.crossesSeam).map<Label>(l=>({id:l.a+':'+l.b,point:[(l.from[0]+l.to[0])/2,(l.from[1]+l.to[1])/2],text:l.levels.join('/'),priority:Math.hypot(l.to[0]-l.from[0],l.to[1]-l.from[1])})).sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id));
}
export function capitalDefinition(raw:string,source:string,states:ReadonlySet<number>):Capital{
 const tag=source.split('/').pop()?.match(/^([A-Z0-9]{3})(?:\s|-|\.txt$)/i)?.[1]?.toUpperCase()||'';
 if(!tag)return {tag,state:null,source,issue:'Invalid country history identity'};
 let nodes:ScriptNode[];try{nodes=parseScript(raw);}catch(error){
  return {tag,state:null,source,issue:/Unclosed script block|Unexpected closing brace/.test(String(error))?'Unbalanced country history':'Unsupported country history syntax'};
 }
 const values=nodes.filter(n=>n.key==='capital');
 function scripted(rows:ScriptNode[],nested=false):boolean{return rows.some(n=>n.key==='set_capital'||nested&&n.key==='capital'||!!n.children&&scripted(n.children,true));}
 if(!values.length)return {tag,state:null,source,issue:scripted(nodes)?'Scripted or conditional capital; no direct assignment':'No direct capital assignment'};
 if(values.length!==1)return {tag,state:null,source,issue:'Ambiguous direct capital'};
 const n=values[0],value=raw.slice(n.valueStart,n.valueEnd);
 if(n.operator!=='='||n.children||!/^\d+$/.test(value)||!states.has(Number(value)))return {tag,state:null,source,issue:'Invalid direct capital state'};
 return {tag,state:Number(value),source};
}
export function countryNames(raw:string):Map<string,string>{
 const out=new Map<string,string>();
 for(const line of raw.split(/\r?\n/)){const m=line.match(/^\s*([A-Z0-9]{3}):(?:\d+)?\s*"((?:\\.|[^"\\])*)"\s*(?:#.*)?$/);if(m)out.set(m[1],m[2].replace(/\\"/g,'"'));}
 return out;
}
export function parsePlacements(raw:string,states:ReadonlySet<number>):{records:Placement[];issues:string[]}{
 const records:Placement[]=[],issues:string[]=[];
 for(const [i,row] of raw.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  const line=row.trim();if(!line||line.startsWith('#'))continue;
  const f=line.split(';').map(x=>x.trim()),state=Number(f[0]),v=f.slice(2).map(Number);
  if(f.length!==7||!states.has(state)||!f[1]||f.slice(2).some(x=>!x||!Number.isFinite(Number(x)))||!Number.isSafeInteger(v[4])||v[4]<0){issues.push('Invalid building placement line '+(i+1));continue;}
  records.push({state,kind:f[1],x:v[0],y:v[1],z:v[2],rotation:v[3],reference:v[4],line:i+1});
 }
 return {records,issues};
}
export function capitalMarkers(capitals:Capital[],point:(state:number)=>Point|undefined,names:ReadonlyMap<string,string>):Marker[]{
 const out:Marker[]=[];for(const c of capitals){if(c.state===null)continue;const p=point(c.state);if(p)out.push({id:c.state,point:p,value:null,label:names.get(c.tag)||c.tag});}return out;
}
