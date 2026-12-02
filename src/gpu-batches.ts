// Partition immutable vector instances; each original instance belongs to one batch.
export type Bounds = [number,number,number,number];
export type InstanceBatch = {bounds:Bounds; data:Float32Array; count:number; mask:number};
export function batchInstances(data:Float32Array,kind:'fill'|'edge',tile=512):InstanceBatch[]{
 if(!Number.isFinite(tile)||tile<=0)throw Error('Invalid tile size');
 const stride=kind==='fill'?5:6;
 if(data.length%stride!==0)throw Error('Invalid instance buffer');
 const groups=new Map<string,{bounds:Bounds;values:number[];mask:number}>();
 for(let i=0;i<data.length;i+=stride){
  const x=data[i],y=data[i+1],u=kind==='fill'?x+data[i+2]:data[i+2],v=kind==='fill'?y+data[i+3]:data[i+3];
  const a=Math.min(x,u),b=Math.min(y,v),c=Math.max(x,u),d=Math.max(y,v);
  const key=Math.floor((a+c)*.5/tile)+':'+Math.floor((b+d)*.5/tile);
  let g=groups.get(key);
  if(!g){g={bounds:[a,b,c,d],values:[],mask:0};groups.set(key,g);}
  else{const q=g.bounds;q[0]=Math.min(q[0],a);q[1]=Math.min(q[1],b);q[2]=Math.max(q[2],c);q[3]=Math.max(q[3],d);}
  for(let j=0;j<stride;j++)g.values.push(data[i+j]);
  if(kind==='edge')g.mask|=data[i+4];
 }
 return Array.from(groups.values(),g=>({bounds:g.bounds,data:new Float32Array(g.values),count:g.values.length/stride,mask:g.mask}));
}
export function overlaps(a:Bounds,b:Bounds):boolean{return a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];}
export function contains(b:Bounds,x:number,y:number):boolean{return x>=b[0]&&x<=b[2]&&y>=b[1]&&y<=b[3];}
