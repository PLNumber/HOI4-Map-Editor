import { rectangles } from './vector-mesh.ts';
import type { Rail } from './vanilla-sources.ts';
export type Point=[number,number];
export type ProvinceGeometry={id:number;path:string;area:number;kind:string};
export type Link={a:number;b:number;levels:number[];sourceLines:number[];from:Point;to:Point;crossesSeam:boolean};
export type Marker={id:number;point:Point;value:number|null;label?:string};
export type TransportModel={links:Link[];issues:string[]};
export function representative(p:ProvinceGeometry):Point{
 const rs=rectangles(p.path,p.area);
 // Largest exact interior rectangle, with deterministic tie-break. Never use an exterior centroid.
 let best=rs[0];for(const r of rs)if(r[2]*r[3]>best[2]*best[3]||(r[2]*r[3]===best[2]*best[3]&&(r[1]<best[1]||(r[1]===best[1]&&r[0]<best[0]))))best=r;
 return [best[0]+best[2]/2,best[1]+best[3]/2];
}
export function transportModel(rails:Rail[],point:(id:number)=>Point|undefined,width:number):TransportModel{
 const byPair=new Map<string,Link>(),issues:string[]=[];
 for(const r of rails)for(let i=1;i<r.provinces.length;i++){
  const a=Math.min(r.provinces[i-1],r.provinces[i]),b=Math.max(r.provinces[i-1],r.provinces[i]);
  if(a===b){issues.push('Repeated railway province '+a+' on line '+r.line);continue;}
  const key=a+':'+b,existing=byPair.get(key);
  if(existing){if(!existing.levels.includes(r.level))existing.levels.push(r.level);if(!existing.sourceLines.includes(r.line))existing.sourceLines.push(r.line);continue;}
  const from=point(a),to=point(b);if(!from||!to){issues.push('Missing railway anchor '+key+' on line '+r.line);continue;}
  byPair.set(key,{a,b,levels:[r.level],sourceLines:[r.line],from,to,crossesSeam:Math.abs(from[0]-to[0])>width/2});
 }
 const links=[...byPair.values()].sort((a,b)=>a.a-b.a||a.b-b.b);
 for(const l of links){l.levels.sort((a,b)=>a-b);if(l.levels.length>1)issues.push('Conflicting railway levels '+l.a+':'+l.b+' ('+l.levels.join(', ')+')');if(l.crossesSeam)issues.push('Long/wrapped railway link omitted from display '+l.a+':'+l.b);}
 return {links,issues};
}
export function linePaths(links:Link[]):Map<number,string>{
 const paths=new Map<number,string[]>();
 for(const l of links){if(l.crossesSeam)continue;const level=l.levels.length===1?l.levels[0]:0,parts=paths.get(level)||[];parts.push('M'+l.from.join(' ')+'L'+l.to.join(' '));paths.set(level,parts);}
 return new Map([...paths].map(([k,v])=>[k,v.join('')]));
}
export function markerPath(markers:Marker[]):string{return markers.map(m=>'M'+m.point.join(' ')+'h0.001').join('');}
