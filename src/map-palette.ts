// A stable, muted categorical palette; maximize separation across actual neighbors.
export const MAP_COLORS=['#e4b7ab','#b9d7b3','#a9cbe3','#e9d29f','#c8b6dd','#9bd5ca','#e2b8d2','#d4dba2','#b7c2eb','#e8c1a2','#a6d6df','#c9c3ae','#d6a9ba','#b9d5c7','#c5bfe8','#e4dda9','#b3c2b2','#d4bdac'] as const;
function distance(a:string,b:string):number{
 const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
 const r=(x>>16)-(y>>16),g=((x>>8)&255)-((y>>8)&255),z=(x&255)-(y&255);
 return 2*r*r+4*g*g+3*z*z;
}
export function adjacentPalette(ids:number[],pairs:Iterable<readonly [number,number]>):Map<number,string>{
 const graph=new Map([...new Set(ids)].map(id=>[id,new Set<number>()]));
 for(const [a,b] of pairs){if(a===b||!graph.has(a)||!graph.has(b))continue;graph.get(a)!.add(b);graph.get(b)!.add(a);}
 const sorted=[...graph.keys()].sort((a,b)=>graph.get(b)!.size-graph.get(a)!.size||a-b);
 const result=new Map<number,string>(),usage=MAP_COLORS.map(()=>0);
 for(const id of sorted){
  const near=[...graph.get(id)!].map(n=>result.get(n)).filter((x):x is string=>x!==undefined);
  let best=0,score=-Infinity;
  for(let i=0;i<MAP_COLORS.length;i++){
   const d=near.length?Math.min(...near.map(n=>distance(n,MAP_COLORS[i]))):0;
   const rank=d-usage[i]*.001;
   if(rank>score){score=rank;best=i;}
  }
  result.set(id,MAP_COLORS[best]);usage[best]++;
 }
 return result;
}
export function sourceLabel(source:string,key:string|null):string{
 const file=source.split(/[\\/]/).pop()||'';
 const name=file.replace(/\.txt$/i,'').replace(/^\d+\s*[-_ ]\s*/,'').trim();
 return name||key||'Unnamed';
}
