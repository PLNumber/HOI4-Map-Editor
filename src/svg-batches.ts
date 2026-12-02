import type { Bounds } from './gpu-batches';
export type FillItem = {path:string;bounds:Bounds;color:string};
export type FillBatch = {path:string;bounds:Bounds;color:string};
// Keep exact province rings, but batch by fill color and approximate location.
// Every province appears once; bounds include complete islands and holes.
export function batchFillPaths(items:FillItem[],tile=512):FillBatch[]{
 if(!Number.isFinite(tile)||tile<=0)throw Error('Invalid tile size');
 const groups=new Map<string,{bounds:Bounds;color:string;paths:string[]}>();
 for(const item of items){
  const [x,y,r,b]=item.bounds,key=Math.floor((x+r)*.5/tile)+':'+Math.floor((y+b)*.5/tile)+':'+item.color;
  let g=groups.get(key);
  if(!g){g={bounds:[x,y,r,b],color:item.color,paths:[]};groups.set(key,g);}
  else{const q=g.bounds;q[0]=Math.min(q[0],x);q[1]=Math.min(q[1],y);q[2]=Math.max(q[2],r);q[3]=Math.max(q[3],b);}
  g.paths.push(item.path);
 }
 return Array.from(groups.values(),g=>({bounds:g.bounds,color:g.color,path:g.paths.join('')}));
}
// Pick on the center of the source grid cell for deterministic boundary ownership.
// This is an even-odd ray test on original vector rings, not a bitmap lookup.
export function containsExactPath(path:string,x:number,y:number):boolean{
 x=Math.floor(x)+.5;y=Math.floor(y)+.5;
 let inside=false,first:number[]|null=null,previous:number[]|null=null;
 function edge(a:number[],b:number[]){
  if((a[1]>y)!==(b[1]>y)&&x<a[0]+(y-a[1])*(b[0]-a[0])/(b[1]-a[1]))inside=!inside;
 }
 for(const m of path.matchAll(/([ML])(\d+) (\d+)|Z/g)){
  if(m[0]==='Z'){if(first&&previous)edge(previous,first);first=previous=null;continue;}
  const p=[Number(m[2]),Number(m[3])];
  if(m[1]==='M'){first=previous=p;}else if(previous){edge(previous,p);previous=p;}
 }
 return inside;
}
