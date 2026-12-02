// Exact SVG geometry partitioning. No bitmap rendering or coordinate simplification.
export const TILE=256;
export const ORDER=['water','province','coast','state','country','region','impassable','blocked'] as const;
export type Layer=typeof ORDER[number];
export const bit=(name:Layer)=>1<<ORDER.indexOf(name);
export function activeLayer(mask:number,enabled:number):Layer|undefined{
 const active=mask&enabled;
 for(let i=ORDER.length-1;i>=0;i--)if(active&(1<<i))return ORDER[i];
 return undefined;
}
export type Box=[number,number,number,number];
export function bounds(path:string):Box{
 let x=Infinity,y=Infinity,r=-Infinity,b=-Infinity;
 for(const m of path.matchAll(/([0-9]+) ([0-9]+)/g)){
  const a=Number(m[1]),c=Number(m[2]);x=Math.min(x,a);y=Math.min(y,c);r=Math.max(r,a);b=Math.max(b,c);
 }
 if(!Number.isFinite(x))throw Error('Invalid path bounds');
 return [x,y,r,b];
}
export function intersects(a:Box,b:Box):boolean{return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}
export function tileBounds(key:string):Box{
 const [x,y]=key.split(':').map(Number);return [x*TILE,y*TILE,(x+1)*TILE,(y+1)*TILE];
}
// Split straight source segments at tile boundaries. Every unit edge is drawn once.
// An edge on the tile grid is owned by the tile on its positive side.
export function splitSegments(path:string,emit:(key:string,path:string)=>void){
 for(const m of path.matchAll(/M(\d+) (\d+)L(\d+) (\d+)/g)){
  const x=Number(m[1]),y=Number(m[2]),r=Number(m[3]),b=Number(m[4]);
  if(x===r&&y===b)continue;
  if(x!==r&&y!==b)throw Error('Expected exact axis-aligned interface');
  const horizontal=y===b, fixed=horizontal?y:x;
  let start=horizontal?Math.min(x,r):Math.min(y,b);
  const end=horizontal?Math.max(x,r):Math.max(y,b);
  while(start<end){
   const next=Math.min(end,(Math.floor(start/TILE)+1)*TILE);
   const tx=Math.floor((horizontal?start:fixed)/TILE),ty=Math.floor((horizontal?fixed:start)/TILE);
   emit(tx+':'+ty,horizontal?'M'+start+' '+fixed+'H'+next:'M'+fixed+' '+start+'V'+next);
   start=next;
  }
 }
}
export function visibleBox(view:number[],width:number,height:number):Box{
 const [x,y,w,h]=view;
 const scale=Math.min(width/w,height/h);
 if(!Number.isFinite(scale)||scale<=0)return [x,y,x+w,y+h];
 const dx=(width/scale-w)/2,dy=(height/scale-h)/2;
 return [x-dx,y-dy,x+w+dx,y+h+dy];
}
export function paddedTiles(b:Box):Box{
 return [Math.floor(b[0]/TILE)*TILE-TILE,Math.floor(b[1]/TILE)*TILE-TILE,Math.ceil(b[2]/TILE)*TILE+TILE,Math.ceil(b[3]/TILE)*TILE+TILE];
}

// Camera projection in CSS pixels, independent of the transformed SVG DOM.
export function projection(view:number[],width:number,height:number){
 const scale=Math.min(width/view[2],height/view[3]);
 return {scale,x:(width-view[2]*scale)/2-view[0]*scale,y:(height-view[3]*scale)/2-view[1]*scale};
}
export function previewTransform(base:number[],next:number[],width:number,height:number){
 const a=projection(base,width,height),b=projection(next,width,height);
 const k=b.scale/a.scale;
 return {k,x:b.x-k*a.x,y:b.y-k*a.y};
}
export function zoomView(view:number[],width:number,height:number,x:number,y:number,factor:number,minWidth:number,maxWidth:number):number[]{
 const a=projection(view,width,height);
 const px=(x-a.x)/a.scale,py=(y-a.y)/a.scale;
 const w=Math.max(minWidth,Math.min(maxWidth,view[2]*factor)),k=w/view[2];
 return [px+(view[0]-px)*k,py+(view[1]-py)*k,w,view[3]*k];
}
// Stitch exact straight runs into continuous subpaths for dashed restrictions.
// A branch terminates a chain; closed loops are handled after open chains.
export function stitchSegments(path:string):string{
 const edges:[string,string][]=[],adj=new Map<string,number[]>();
 for(const m of path.matchAll(/M(\d+ \d+)L(\d+ \d+)/g)){
  if(m[1]===m[2])continue;
  const i=edges.length;edges.push([m[1],m[2]]);
  for(const p of [m[1],m[2]]){const a=adj.get(p)||[];a.push(i);adj.set(p,a);}
 }
 const used=new Set<number>(),out:string[]=[];
 function walk(start:string,i:number){
  let p=start;out.push('M'+p);
  while(!used.has(i)){
   used.add(i);const [a,b]=edges[i];p=p===a?b:a;out.push('L'+p);
   const options=adj.get(p)!;
   if(options.length!==2)break;
   const next=options.find(n=>!used.has(n));if(next===undefined)break;i=next;
  }
 }
 for(const [p,ids] of adj)if(ids.length!==2)for(const i of ids)if(!used.has(i))walk(p,i);
 for(let i=0;i<edges.length;i++)if(!used.has(i))walk(edges[i][0],i);
 return out.join('');
}
