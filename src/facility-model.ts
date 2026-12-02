import type { StateData } from './state-data';
import type { Point, Marker } from './transport-model';
import type { Adjacency } from './vanilla-sources';
export type FacilityKind='port'|'airfield'|'fort'|'coastalFort';
export type Facility={kind:FacilityKind;id:number;scope:'state'|'province';level:number|null};
export function facilities(states:ReadonlyMap<number,StateData>):Facility[]{
 const out:Facility[]=[];
 function add(kind:FacilityKind,id:number,scope:Facility['scope'],level:number|null|undefined){if(level===null||(typeof level==='number'&&level>0))out.push({kind,id,scope,level});}
 for(const [id,d] of states){add('airfield',id,'state',d.buildings.get('air_base'));for(const [p,b] of d.provinceBuildings){add('port',p,'province',b.get('naval_base'));add('fort',p,'province',b.get('bunker'));add('coastalFort',p,'province',b.get('coastal_bunker'));}}
 return out;
}
export function facilityMarkers(items:Facility[],anchor:(id:number,scope:Facility['scope'])=>Point|undefined):Map<FacilityKind,Marker[]>{
 const out=new Map<FacilityKind,Marker[]>();
 for(const f of items){const p=anchor(f.id,f.scope);if(!p)continue;const list=out.get(f.kind)||[];list.push({id:f.id,point:p,value:f.level});out.set(f.kind,list);}
 return out;
}
export function seaLinkPath(records:Adjacency[],point:(id:number)=>Point|undefined,width:number):{path:string;displayed:number;omitted:number}{
 const seen=new Set<string>(),parts:string[]=[];let omitted=0;
 for(const r of records){if(r.type!=='sea')continue;const key=Math.min(r.from,r.to)+':'+Math.max(r.from,r.to);if(seen.has(key))continue;seen.add(key);
  const a=point(r.from),b=point(r.to);if(!a||!b||Math.abs(a[0]-b[0])>width/2){omitted++;continue;}parts.push('M'+a.join(' ')+'L'+b.join(' '));}
 return {path:parts.join(''),displayed:parts.length,omitted};
}
