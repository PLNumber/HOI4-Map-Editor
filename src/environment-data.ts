import { rectangles } from './vector-mesh.ts';
export type IndexedMap={width:number;height:number;pixels:Uint8Array;palette:string[]};
export type RiverTile={x:number;y:number;index:number;path:string;cells:number};
export type Elevation={min:number;max:number;mean:number;count:number};
export function decodeIndexedBmp(bytes:Uint8Array,expectedWidth:number,expectedHeight:number):IndexedMap{
 if(bytes.length<54||bytes[0]!==66||bytes[1]!==77)throw Error('Invalid BMP signature');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),offset=d.getUint32(10,true),dib=d.getUint32(14,true),w=d.getInt32(18,true),signedH=d.getInt32(22,true),h=Math.abs(signedH);
 if(dib<40||dib>124||14+dib>bytes.length||w!==expectedWidth||h!==expectedHeight||w<1||h<1||w*h>32_000_000||d.getUint16(26,true)!==1||d.getUint16(28,true)!==8||d.getUint32(30,true)!==0)throw Error('Expected matching uncompressed 8-bit BMP');
 const start=14+dib,colors=d.getUint32(46,true)||256,stride=Math.ceil(w/4)*4;
 if(colors>256||offset<start+4*colors||offset+stride*h>bytes.length)throw Error('Truncated BMP or palette');
 const palette:string[]=[];for(let i=0;i<colors;i++){const p=start+i*4;palette.push('#'+[bytes[p+2],bytes[p+1],bytes[p]].map(v=>v.toString(16).padStart(2,'0')).join(''));}
 const pixels=new Uint8Array(w*h);for(let y=0;y<h;y++){const p=offset+(signedH<0?y:h-y-1)*stride;pixels.set(bytes.subarray(p,p+w),y*w);}
 for(const v of pixels)if(v>=colors)throw Error('Pixel index outside palette');
 return {width:w,height:h,pixels,palette};
}
export function riverTiles(map:IndexedMap,tile=256):RiverTile[]{
 if(!Number.isSafeInteger(tile)||tile<1)throw Error('Invalid river tile size');
 const out=new Map<string,{x:number;y:number;index:number;parts:string[];cells:number}>();
 for(let y=0;y<map.height;y++)for(let x=0;x<map.width;){
  const v=map.pixels[y*map.width+x];if(v===254||v===255){x++;continue;}if(v>11)throw Error('Unknown river palette index '+v);
  const tx=Math.floor(x/tile)*tile,ty=Math.floor(y/tile)*tile;let end=x+1;
  while(end<map.width&&end<tx+tile&&map.pixels[y*map.width+end]===v)end++;
  const key=tx+':'+ty+':'+v,entry=out.get(key)||{x:tx,y:ty,index:v,parts:[],cells:0};
  entry.parts.push('M'+x+' '+y+'h'+(end-x)+'v1h-'+(end-x)+'Z');entry.cells+=end-x;out.set(key,entry);x=end;
 }
 return [...out.values()].map(({parts,...entry})=>({...entry,path:parts.join('')}));
}
export function elevationStats(map:IndexedMap,p:{path:string;area:number}):Elevation{
 let min=255,max=0,sum=0,count=0;
 for(const [x,y,w,h] of rectangles(p.path,p.area)){
  if(x<0||y<0||x+w>map.width||y+h>map.height)throw Error('Province outside elevation map');
  for(let row=y;row<y+h;row++){const start=row*map.width+x;for(let i=start;i<start+w;i++){const v=map.pixels[i];if(v<min)min=v;if(v>max)max=v;sum+=v;count++;}}
 }
 if(count!==p.area||!count)throw Error('Elevation sample count mismatch');
 return {min,max,mean:sum/count,count};
}
export const ELEVATION_BINS=[{max:95,color:'#b0c3c9'},{max:110,color:'#bbd6a5'},{max:130,color:'#91b177'},{max:160,color:'#c8b080'},{max:200,color:'#aa8c78'},{max:255,color:'#eae3dc'}] as const;
export function elevationColor(mean:number|undefined):string{
 if(mean===undefined||!Number.isFinite(mean)||mean<0||mean>255)return '#b8b8b8';
 return ELEVATION_BINS.find(b=>mean<=b.max)!.color;
}
