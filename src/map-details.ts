import type { StateData } from './state-data';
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
 const t=[...raw.matchAll(/#[^\r\n]*|"(?:\\.|[^"\\])*"|[{}=]|[^\s#{}="]+/g)].map(m=>m[0]).filter(x=>!x.startsWith('#'));
 let depth=0;const values:string[]=[];
 for(let i=0;i<t.length;i++){if(t[i]==='{')depth++;else if(t[i]==='}')depth--;else if(depth===0&&t[i]==='capital'&&t[i+1]==='=')values.push(t[i+2]||'');if(depth<0)return {tag,state:null,source,issue:'Unbalanced country history'};}
 if(!tag||depth!==0||values.length!==1||!/^\d+$/.test(values[0])||!states.has(Number(values[0])))return {tag,state:null,source,issue:'Missing, ambiguous or invalid direct capital'};
 return {tag,state:Number(values[0]),source};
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
