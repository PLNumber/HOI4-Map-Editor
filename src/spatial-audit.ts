import { rectangles } from './vector-mesh.ts';
import type { IndexedMap } from './environment-data.ts';
export type ExactProvince={id:number;rgb:string;path:string;area:number};
export type Grid={width:number;height:number;ids:Uint32Array};
export type RiverCounts={cells:number;interior:number;boundary:number;transitions:number;following:number};
export type RiverAudit={total:RiverCounts;byProvince:Map<number,RiverCounts>;components:number;isolated:number;endpoints:number;branches:number;cyclicComponents:number;sourceMarkers:number;marker1:number;marker2:number;fourProvinceCorners:number};
const counts=():RiverCounts=>({cells:0,interior:0,boundary:0,transitions:0,following:0});
// Validate the vector coverage against the actual original 24-bit BMP, not only its area.
export function exactGrid(bytes:Uint8Array,width:number,height:number,provinces:ExactProvince[]):Grid{
 if(bytes.length<54||bytes[0]!==66||bytes[1]!==77)throw Error('Invalid province BMP');
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),offset=d.getUint32(10,true),dib=d.getUint32(14,true),signedH=d.getInt32(22,true),stride=Math.ceil(width*3/4)*4;
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width*height>32_000_000||dib<40||dib>124||offset<14+dib||d.getInt32(18,true)!==width||Math.abs(signedH)!==height||d.getUint16(26,true)!==1||d.getUint16(28,true)!==24||d.getUint32(30,true)!==0||offset+stride*height>bytes.length)throw Error('Expected matching uncompressed 24-bit province BMP');
 const ids=new Uint32Array(width*height),seen=new Set<number>(),colors=new Set<string>();
 let written=0;
 for(const p of provinces){
  const rgb=p.rgb.toLowerCase();
  if(!Number.isSafeInteger(p.id)||p.id<1||p.id>0xffffffff||seen.has(p.id)||!/^#[0-9a-f]{6}$/.test(rgb)||colors.has(rgb))throw Error('Duplicate or invalid province ID/RGB');
  seen.add(p.id);colors.add(rgb);
  const c=parseInt(rgb.slice(1),16),r=c>>>16,g=(c>>>8)&255,b=c&255;
  for(const [x,y,w,h] of rectangles(p.path,p.area)){
   if(x<0||y<0||x+w>width||y+h>height)throw Error('Province outside source: '+p.id);
   for(let row=y;row<y+h;row++){const base=offset+(signedH<0?row:height-1-row)*stride;
    for(let col=x;col<x+w;col++){
     const i=row*width+col,j=base+col*3;
     if(ids[i])throw Error('Overlapping province at '+col+','+row);
     if(bytes[j]!==b||bytes[j+1]!==g||bytes[j+2]!==r)throw Error('Source RGB mismatch at '+col+','+row+' for province '+p.id);
     ids[i]=p.id;written++;
    }
   }
  }
 }
 if(written!==ids.length)throw Error('Uncovered province pixels: '+(ids.length-written));
 return {width,height,ids};
}
// All counts are planar, four-neighbor raster observations, NOT game crossing or flow rules.
export function auditRivers(grid:Grid,river:IndexedMap):RiverAudit{
 const {width:w,height:h,ids}=grid,pixels=river.pixels;
 if(w!==river.width||h!==river.height||ids.length!==w*h||pixels.length!==ids.length)throw Error('River/grid dimension mismatch');
 const total=counts(),byProvince=new Map<number,RiverCounts>();
 const result:RiverAudit={total,byProvince,components:0,isolated:0,endpoints:0,branches:0,cyclicComponents:0,sourceMarkers:0,marker1:0,marker2:0,fourProvinceCorners:0};
 const active=(i:number)=>pixels[i]<=11;
 function stat(id:number){let s=byProvince.get(id);if(!s){s=counts();byProvince.set(id,s);}return s;}
 function neighbors(i:number):number[]{const x=i%w,y=Math.floor(i/w),n:number[]=[];if(x>0)n.push(i-1);if(x+1<w)n.push(i+1);if(y>0)n.push(i-w);if(y+1<h)n.push(i+w);return n;}
 function foreign(i:number,j:number){return ids[i]!==ids[j];}
 function along(i:number,j:number,perpendicular:number){
  const x=i%w,y=Math.floor(i/w);
  for(const d of [-perpendicular,perpendicular]){
   if(perpendicular===1&&(d<0?x===0:x===w-1))continue;
   if(perpendicular===w&&(d<0?y===0:y===h-1))continue;
   if(foreign(i,i+d)&&ids[i+d]===ids[j+d])return true;
  }return false;
 }
 const visited=new Uint8Array(ids.length);
 for(let i=0;i<ids.length;i++){
  const x=i%w,y=Math.floor(i/w);
  if(x+1<w&&y+1<h){const a=ids[i],b=ids[i+1],c=ids[i+w],d=ids[i+w+1];if(a!==b&&a!==c&&a!==d&&b!==c&&b!==d&&c!==d)result.fourProvinceCorners++;}
  if(!active(i))continue;
  const s=stat(ids[i]),n=neighbors(i),border=n.some(j=>foreign(i,j));
  total.cells++;s.cells++;if(border){total.boundary++;s.boundary++;}else{total.interior++;s.interior++;}
  if(pixels[i]===0)result.sourceMarkers++;else if(pixels[i]===1)result.marker1++;else if(pixels[i]===2)result.marker2++;
  const degree=n.filter(active).length;if(degree===0)result.isolated++;else if(degree===1)result.endpoints++;else if(degree>2)result.branches++;
  for(const j of n){if(j<=i||!active(j))continue;if(foreign(i,j)){total.transitions++;s.transitions++;stat(ids[j]).transitions++;}
   else if(along(i,j,j===i+1?w:1)){total.following++;s.following++;}
  }
  if(visited[i])continue;
  result.components++;let edges=0;const queue=[i];visited[i]=1;
  for(let k=0;k<queue.length;k++)for(const j of neighbors(queue[k]))if(active(j)){edges++;if(!visited[j]){visited[j]=1;queue.push(j);}}
  if(edges/2>=queue.length)result.cyclicComponents++;
 }
 return result;
}
