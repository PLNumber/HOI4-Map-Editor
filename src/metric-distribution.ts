// Classify each entity once, not each polygon or pixel. Equal values stay together.
export const POSITIVE_COLORS=['#b9d8b7','#8ec4a0','#59a780','#347e63','#194d3e'] as const;
// Central-heavy rank targets; not a Gaussian fit to the raw values.
export const RANK_WEIGHTS=[.1,.2,.4,.2,.1] as const;
const CUMULATIVE_RANKS=[.1,.3,.7,.9] as const;
export const MISSING_COLOR='#b8b8b8',UNRESOLVED_COLOR='#c6a2ce',ZERO_COLOR='#e5ebed';
export type Value=number|null|undefined;
export type Bin={min:number;max:number;count:number;color:string};
export type Distribution={bins:Bin[];missing:number;unresolved:number;zero:number;total:number};
export function distribution(values:Iterable<Value>):Distribution{
 const counts=new Map<number,number>();let missing=0,unresolved=0,zero=0,total=0;
 for(const v of values){total++;if(v===undefined)missing++;else if(v===null||!Number.isFinite(v)||v<0)unresolved++;else if(v===0)zero++;else counts.set(v,(counts.get(v)||0)+1);}
 const distinct=[...counts.keys()].sort((a,b)=>a-b),n=distinct.length,classes=Math.min(5,n),bins:Bin[]=[];
 const prefix=[0];for(const v of distinct)prefix.push(prefix[prefix.length-1]+counts.get(v)!);
 let start=0;
 for(let i=0;i<classes;i++){
  let end=n;
  if(i<classes-1){
   const target=prefix[n]*(classes===5?CUMULATIVE_RANKS[i]:(i+1)/classes),limit=n-(classes-i-1);
   end=start+1;while(end<limit&&Math.abs(prefix[end+1]-target)<Math.abs(prefix[end]-target))end++;
  }
  bins.push({min:distinct[start],max:distinct[end-1],count:prefix[end]-prefix[start],color:POSITIVE_COLORS[classes===1?2:Math.round(i*4/(classes-1))]});
  start=end;
 }
 return {bins,missing,unresolved,zero,total};
}
export function distributionColor(value:Value,d:Distribution):string{
 if(value===undefined)return MISSING_COLOR;if(value===null||!Number.isFinite(value)||value<0)return UNRESOLVED_COLOR;if(value===0)return ZERO_COLOR;
 return (d.bins.find(b=>value<=b.max)||d.bins[d.bins.length-1])?.color||POSITIVE_COLORS[2];
}
