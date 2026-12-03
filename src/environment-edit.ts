import {decodeIndexedBmp,type IndexedMap} from './environment-data.ts';
export const ENV_LAYERS=['terrain','heightmap','rivers','trees','cities'] as const;
export type EnvironmentLayer=typeof ENV_LAYERS[number];
export type EnvironmentBase={map:IndexedMap;allowed:ReadonlySet<number>};
export type EnvironmentDraft=ReadonlyMap<number,number>;
export type EnvironmentChange={layer:EnvironmentLayer;pixels:{index:number;original:number;modified:number}[]};
export const MAX_ENV_PIXELS=50000;
export function decodeEnvironment(bytes:Uint8Array,layer:EnvironmentLayer,width:number,height:number):EnvironmentBase{
 if(!ENV_LAYERS.includes(layer)||bytes.length<54)throw Error('Invalid environment source');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),w=d.getInt32(18,true),h=Math.abs(d.getInt32(22,true));
 const map=decodeIndexedBmp(bytes,layer==='terrain'||layer==='trees'||layer==='cities'?w:width,layer==='terrain'||layer==='trees'||layer==='cities'?h:height);
 let allowed:Set<number>;
 if(layer==='heightmap'){
  if(map.palette.length!==256||map.palette.some((c,i)=>c!=='#'+i.toString(16).padStart(2,'0').repeat(3)))throw Error('Heightmap requires identity grayscale palette');
  allowed=new Set(map.palette.map((_,i)=>i));
 }else if(layer==='rivers'){
  if(map.palette.length!==256||map.pixels.some(v=>v>11&&v!==254&&v!==255))throw Error('Unsupported river indices');
  allowed=new Set([...Array.from({length:12},(_,i)=>i),255]);
 }else{
  allowed=new Set<number>();for(const i of map.pixels)allowed.add(i);
 }
 return {map,allowed};
}
export function environmentPixel(base:EnvironmentBase,draft:EnvironmentDraft,index:number){return draft.get(index)??base.map.pixels[index];}
export function validateEnvironmentDraft(base:EnvironmentBase,layer:EnvironmentLayer,draft:EnvironmentDraft){
 if(draft.size>MAX_ENV_PIXELS)throw Error('Environment layer exceeds 50000 changed pixels');
 for(const [i,v] of draft){
  if(!Number.isSafeInteger(i)||i<0||i>=base.map.pixels.length||!Number.isInteger(v)||!base.allowed.has(v)||v===base.map.pixels[i]||layer==='rivers'&&base.map.pixels[i]===254)throw Error('Invalid or protected environment pixel');
 }
}
export function environmentChanges(layer:EnvironmentLayer,base:EnvironmentBase,draft:EnvironmentDraft):EnvironmentChange{
 validateEnvironmentDraft(base,layer,draft);
 return {layer,pixels:[...draft].sort(([a],[b])=>a-b).map(([index,modified])=>({index,original:base.map.pixels[index],modified}))};
}
export function effectiveEnvironment(base:EnvironmentBase,layer:EnvironmentLayer,draft:EnvironmentDraft):IndexedMap{
 validateEnvironmentDraft(base,layer,draft);if(!draft.size)return base.map;
 const pixels=base.map.pixels.slice();for(const [i,v] of draft)pixels[i]=v;return {...base.map,pixels};
}
export type PixelPoint={x:number;y:number};
type Paint={value:number|null;radius:number};
function validPoint(base:EnvironmentBase,p:PixelPoint){return Number.isInteger(p.x)&&Number.isInteger(p.y)&&p.x>=0&&p.y>=0&&p.x<base.map.width&&p.y<base.map.height;}
function painter(base:EnvironmentBase,layer:EnvironmentLayer,draft:EnvironmentDraft,value:number|null){
 if(value!==null&&!base.allowed.has(value))throw Error('Unsupported palette index');
 const next=new Map(draft);
 return {next,put(x:number,y:number){
  if(x<0||y<0||x>=base.map.width||y>=base.map.height)return;
  const i=y*base.map.width+x,old=base.map.pixels[i];
  if(layer==='rivers'&&old===254)return;
  if(value===null||value===old)next.delete(i);else next.set(i,value);
  if(next.size>MAX_ENV_PIXELS)throw Error('Environment layer exceeds 50000 changed pixels');
 }};
}
export function paintEnvironmentStroke(base:EnvironmentBase,layer:EnvironmentLayer,draft:EnvironmentDraft,from:PixelPoint,to:PixelPoint,paint:Paint){
 if(!validPoint(base,from)||!validPoint(base,to)||!Number.isInteger(paint.radius)||paint.radius<1||paint.radius>16)throw Error('Invalid environment brush');
 if(layer==='rivers'&&paint.radius!==1)throw Error('River brush must be one pixel wide');
 const {next,put}=painter(base,layer,draft,paint.value);
 // Orthogonal stepping keeps a one-pixel river stroke four-connected.
 let x=from.x,y=from.y;const dx=Math.abs(to.x-x),dy=Math.abs(to.y-y),sx=x<to.x?1:-1,sy=y<to.y?1:-1;let err=dx-dy;
 function stamp(){for(let j=1-paint.radius;j<paint.radius;j++)for(let i=1-paint.radius;i<paint.radius;i++)if(i*i+j*j<paint.radius*paint.radius)put(x+i,y+j);}
 for(;;){stamp();if(x===to.x&&y===to.y)break;const twice=2*err;
  if(twice> -dy&&x!==to.x){err-=dy;x+=sx;if(layer==='rivers')stamp();}
  if(twice<dx&&y!==to.y){err+=dx;y+=sy;}
 }
 validateEnvironmentDraft(base,layer,next);return next;
}
export function paintEnvironmentRect(base:EnvironmentBase,layer:EnvironmentLayer,draft:EnvironmentDraft,a:PixelPoint,b:PixelPoint,value:number|null){
 if(layer==='rivers'||!validPoint(base,a)||!validPoint(base,b))throw Error('Invalid rectangular environment selection');
 const w=Math.abs(a.x-b.x)+1,h=Math.abs(a.y-b.y)+1;if(w*h>MAX_ENV_PIXELS)throw Error('Rectangle exceeds pixel limit');
 const {next,put}=painter(base,layer,draft,value);
 for(let y=Math.min(a.y,b.y);y<=Math.max(a.y,b.y);y++)for(let x=Math.min(a.x,b.x);x<=Math.max(a.x,b.x);x++)put(x,y);
 validateEnvironmentDraft(base,layer,next);return next;
}
export function sameEnvironmentDraft(a:EnvironmentDraft,b:EnvironmentDraft){return a.size===b.size&&[...a].every(([i,v])=>b.get(i)===v);}
