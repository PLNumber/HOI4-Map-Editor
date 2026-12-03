import {rectangles} from './vector-mesh.ts';
import type {Grid} from './spatial-audit.ts';
import type {RasterDraft} from './province-raster-edit.ts';
export type Geometry={id:number;path:string;area:number};
export type Interface={a:number;b:number;path:string};
export function effectiveGrid(grid:Grid,draft:RasterDraft):Grid{
 if(!draft.size)return grid;
 const ids=grid.ids.slice();
 for(const [i,id] of draft){if(!Number.isInteger(i)||i<0||i>=ids.length||!Number.isInteger(id)||id<=0||id>0xffffffff)throw Error('Invalid raster geometry pixel');ids[i]=id;}
 return {...grid,ids};
}
// Exact disjoint rectangles of identical horizontal runs; no simplification.
type Rect=[number,number,number,number];
export function rebuildRasterGeometry(grid:Grid,draft:RasterDraft,original:ReadonlyMap<number,Geometry>,interfaces:readonly Interface[],newIds:ReadonlySet<number>=new Set(),deletedIds:ReadonlySet<number>=new Set()){
 const affected=new Set<number>();
 for(const [i,id] of draft){if(!original.has(grid.ids[i])||(!original.has(id)&&!newIds.has(id)))throw Error('Unknown province ID');affected.add(grid.ids[i]);affected.add(id);}
 if(!affected.size){if(deletedIds.size)throw Error('Missing deletion pixels');return {geometry:new Map<number,Geometry>(),boundaries:[...interfaces]};}
 const {width:w,height:h,ids}=effectiveGrid(grid,draft);
 const shapes=new Map<number,Rect[]>(),areas=new Map<number,number>();
 let previous=new Map<string,Rect>();
 for(let y=0;y<h;y++){
  const next=new Map<string,Rect>();
  for(let x=0;x<w;){
   const id=ids[y*w+x],start=x;while(x<w&&ids[y*w+x]===id)x++;
   if(!affected.has(id))continue;
   const width=x-start,key=id+':'+start+':'+width;
   let r=previous.get(key);if(r)r[3]++;else{r=[start,y,width,1];const list=shapes.get(id)??[];list.push(r);shapes.set(id,list);}
   next.set(key,r);areas.set(id,(areas.get(id)??0)+width);
  }
  previous=next;
 }
 for(const id of deletedIds)if(!affected.has(id)||areas.has(id)||!original.has(id)||newIds.has(id))throw Error('Invalid deleted province: '+id);
 const geometry=new Map<number,Geometry>();
 for(const id of affected){
  if(deletedIds.has(id))continue;
  const rs=shapes.get(id),area=areas.get(id)??0;if(!rs?.length||!area)throw Error('Province disappeared: '+id);
  const path=rs.map(([x,y,w,h])=>'M'+x+' '+y+'L'+(x+w)+' '+y+'L'+(x+w)+' '+(y+h)+'L'+x+' '+(y+h)+'Z').join('');
  // Round-trip through the same exact mesh implementation used by WebGL.
  for(const [x,y,w,h] of rectangles(path,area))for(let row=y;row<y+h;row++)for(let col=x;col<x+w;col++)if(ids[row*grid.width+col]!==id)throw Error('Raster/vector mismatch: '+id);
  geometry.set(id,{id,path,area});
 }
 // Rebuild all interfaces touching affected IDs, including exterior and third parties.
 // Maximal straight runs are emitted exactly once, with ascending pair IDs.
 const pairs=new Map<string,{a:number;b:number;parts:string[]}>();
 function emit(a:number,b:number,x:number,y:number,end:number,horizontal:boolean){
  if(a===b||!affected.has(a)&&!affected.has(b))return;
  const lo=Math.min(a,b),hi=Math.max(a,b),key=lo+':'+hi;
  let p=pairs.get(key);if(!p){p={a:lo,b:hi,parts:[]};pairs.set(key,p);}
  p.parts.push('M'+x+' '+y+'L'+(horizontal?end:x)+' '+(horizontal?y:end));
 }
 for(let y=0;y<=h;y++){
  let x=0;while(x<w){
   const a=y===0?0:ids[(y-1)*w+x],b=y===h?0:ids[y*w+x],start=x;
   x++;while(x<w&&(y===0?0:ids[(y-1)*w+x])===a&&(y===h?0:ids[y*w+x])===b)x++;
   emit(a,b,start,y,x,true);
  }
 }
 for(let x=0;x<=w;x++){
  let y=0;while(y<h){
   const a=x===0?0:ids[y*w+x-1],b=x===w?0:ids[y*w+x],start=y;
   y++;while(y<h&&(x===0?0:ids[y*w+x-1])===a&&(x===w?0:ids[y*w+x])===b)y++;
   emit(a,b,x,start,y,false);
  }
 }
 const boundaries=interfaces.filter(e=>!affected.has(e.a)&&!affected.has(e.b));
 for(const {a,b,parts} of pairs.values())boundaries.push({a,b,path:parts.join('')});
 boundaries.sort((a,b)=>a.a-b.a||a.b-b.b);
 return {geometry,boundaries};
}
