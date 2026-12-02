// Exact orthogonal SVG rings -> nonoverlapping vector rectangles (even-odd fill).
export type Rect=[number,number,number,number];
export function rectangles(path:string,expectedArea:number):Rect[]{
 const events=new Map<number,number[]>();let first:number[]|null=null,prev:number[]|null=null;
 function edge(a:number[],b:number[]){
  if(a[0]!==b[0]&&a[1]!==b[1])throw Error('Nonorthogonal province');
  if(a[0]===b[0]&&a[1]!==b[1])for(const y of [a[1],b[1]]){const es=events.get(y)||[];es.push(a[0]);events.set(y,es);}
 }
 let pos=0;
 for(const m of path.matchAll(/([ML])(\d+) (\d+)|Z/g)){
  if(path.slice(pos,m.index).trim())throw Error('Invalid SVG command');pos=m.index!+m[0].length;
  if(m[0]==='Z'){if(!first||!prev)throw Error('Unexpected close');edge(prev,first);first=prev=null;continue;}
  const p=[Number(m[2]),Number(m[3])];
  if(m[1]==='M'){if(first)throw Error('Unclosed ring');first=prev=p;}else{if(!prev)throw Error('Missing move');edge(prev,p);prev=p;}
 }
 if(first||path.slice(pos).trim())throw Error('Incomplete ring');
 const ys=[...events.keys()].sort((a,b)=>a-b),active=new Set<number>(),out:Rect[]=[];let area=0;
 let previous=new Map<string,Rect>();
 for(let i=0;i<ys.length;i++){
  const y=ys[i];for(const x of events.get(y)!){if(active.has(x))active.delete(x);else active.add(x);}
  if(active.size%2)throw Error('Odd scanline intersections');
  if(i===ys.length-1){if(active.size)throw Error('Open mesh');break;}
  const h=ys[i+1]-y,xs=[...active].sort((a,b)=>a-b),next=new Map<string,Rect>();
  for(let j=0;j<xs.length;j+=2){const x=xs[j],w=xs[j+1]-x,key=x+':'+w;let r=previous.get(key);if(r)r[3]+=h;else{r=[x,y,w,h];out.push(r);}next.set(key,r);area+=w*h;}
  previous=next;
 }
 if(area!==expectedArea||!out.length)throw Error('Province mesh area mismatch: '+area+' / '+expectedArea);
 return out;
}
export function segments(path:string,mask:number,out:number[]){
 let x=0,y=0,dist=0;
 for(const m of path.matchAll(/([ML])(\d+) (\d+)/g)){
  const a=Number(m[2]),b=Number(m[3]);
  if(m[1]==='M'){dist=0;}else{const length=Math.hypot(a-x,b-y);if(length){out.push(x,y,a,b,mask,dist);dist+=length;}}
  x=a;y=b;
 }
}
