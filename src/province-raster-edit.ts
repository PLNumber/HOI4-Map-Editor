import type {Grid} from './spatial-audit.ts';
export type PixelChange={index:number;original:number;modified:number};
export type RasterDraft=ReadonlyMap<number,number>;
export const MAX_PIXEL_EDITS=50000;
export function pixelAt(grid:Grid,draft:RasterDraft,index:number){return draft.get(index)??grid.ids[index];}
export function neighbors(grid:Grid,index:number):number[]{
 const x=index%grid.width,y=Math.floor(index/grid.width),out:number[]=[];
 if(x>0)out.push(index-1);if(x+1<grid.width)out.push(index+1);
 if(y>0)out.push(index-grid.width);if(y+1<grid.height)out.push(index+grid.width);return out;
}
export function interiorLand(grid:Grid,index:number,land:ReadonlySet<number>){
 const adjacent=neighbors(grid,index);return adjacent.length===4&&land.has(grid.ids[index])&&adjacent.every(i=>land.has(grid.ids[i]));
}
export function rasterChanges(grid:Grid,draft:RasterDraft):PixelChange[]{
 return [...draft].map(([index,modified])=>({index,original:grid.ids[index],modified})).sort((a,b)=>a.index-b.index);
}
export function validateRasterDraft(grid:Grid,draft:RasterDraft,land:ReadonlySet<number>,areas:ReadonlyMap<number,number>){
 if(draft.size>MAX_PIXEL_EDITS)throw Error('Pixel draft exceeds 50000 changes');
 const delta=new Map<number,number>();
 for(const [index,to] of draft){
  if(!Number.isInteger(index)||index<0||index>=grid.ids.length||!land.has(to)||to===grid.ids[index]||!interiorLand(grid,index,land))throw Error('Invalid inland pixel edit');
  const from=grid.ids[index];delta.set(from,(delta.get(from)??0)-1);delta.set(to,(delta.get(to)??0)+1);
 }
 for(const [id,d] of delta)if((areas.get(id)??0)+d<=0)throw Error('A province cannot disappear');
}
export function paintBoundary(grid:Grid,draft:RasterDraft,land:ReadonlySet<number>,areas:ReadonlyMap<number,number>,target:number,x:number,y:number,radius:number):Map<number,number>{
 if(!land.has(target)||!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x>=grid.width||y>=grid.height||!Number.isInteger(radius)||radius<1||radius>12)throw Error('Invalid brush');
 const next=new Map(draft),candidates=new Set<number>();
 for(let dy=-radius+1;dy<radius;dy++)for(let dx=-radius+1;dx<radius;dx++){
  if(dx*dx+dy*dy>=radius*radius)continue;
  const cx=x+dx,cy=y+dy;if(cx<0||cy<0||cx>=grid.width||cy>=grid.height)continue;
  const i=cy*grid.width+cx;if(interiorLand(grid,i,land)&&pixelAt(grid,next,i)!==target)candidates.add(i);
 }
 // Grow only from an existing edge of the target, never stamp an isolated patch.
 let changed=true;
 while(changed&&candidates.size){changed=false;for(const i of candidates){
  if(!neighbors(grid,i).some(j=>pixelAt(grid,next,j)===target))continue;
  if(grid.ids[i]===target)next.delete(i);else next.set(i,target);candidates.delete(i);changed=true;
 }}
 validateRasterDraft(grid,next,land,areas);return next;
}
export function firstBoundary(grid:Grid,draft:RasterDraft,land:ReadonlySet<number>,target:number):number|undefined{
 for(let i=0;i<grid.ids.length;i++)if(pixelAt(grid,draft,i)===target&&neighbors(grid,i).some(j=>interiorLand(grid,j,land)&&pixelAt(grid,draft,j)!==target))return i;
 return undefined;
}


// Planar four-neighbour components, relative to the original map. Existing islands
// are allowed; a brush draft must not increase the component count of any affected ID.
// Run once on Apply/restore, not on every pointer move.
export function validateRasterConnectivity(grid:Grid,draft:RasterDraft){
 if(!draft.size)return;
 const affected=new Set<number>();for(const [i,to] of draft){affected.add(grid.ids[i]);affected.add(to);}
 function components(modified:boolean){
  const seen=new Uint8Array(grid.ids.length),counts=new Map<number,number>();
  const idAt=(i:number)=>modified?pixelAt(grid,draft,i):grid.ids[i];
  const stack:number[]=[];
  for(let i=0;i<grid.ids.length;i++){
   const id=idAt(i);if(seen[i]||!affected.has(id))continue;
   counts.set(id,(counts.get(id)??0)+1);seen[i]=1;stack.push(i);
   while(stack.length){const cell=stack.pop()!;for(const j of neighbors(grid,cell))if(!seen[j]&&idAt(j)===id){seen[j]=1;stack.push(j);}}
  }
  return counts;
 }
 const before=components(false),after=components(true);
 for(const id of affected)if((after.get(id)??0)>(before.get(id)??0))throw Error('Pixel edits increase disconnected province components');
}
