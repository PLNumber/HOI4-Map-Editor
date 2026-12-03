import {directNode} from './script-document.ts';
import type {Grid} from './spatial-audit.ts';
export type MergePlan={source:number;target:number;state:number;region:number;pixels:number};
export function removeProvinceMember(raw:string,block:'state'|'strategic_region',id:number,members:readonly number[],source:number,target:number){
 const ident=directNode(raw,[block,'id']),list=directNode(raw,[block,'provinces']);
 if(!ident||ident.children||raw.slice(ident.valueStart,ident.valueEnd)!==String(id)||!list?.children||raw[list.valueStart]!=='{')throw Error('Invalid native membership');
 const actual=list.children.map(n=>{const s=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!/^[1-9]\d*$/.test(s))throw Error('Invalid member');return Number(s);});
 if(source===target||actual.length!==members.length||actual.some((p,i)=>p!==members[i])||new Set(actual).size!==actual.length||!actual.includes(source)||!actual.includes(target))throw Error('Stale or invalid merge membership');
 const token=list.children[actual.indexOf(source)];
 return {raw:raw.slice(0,token.start)+raw.slice(token.end),members:actual.filter(p=>p!==source)};
}
export function mergeDraft(grid:Grid,plan:MergePlan,land:ReadonlySet<number>){
 const {source,target,pixels}=plan;
 if(source===target||!land.has(source)||!land.has(target)||!Number.isSafeInteger(pixels)||pixels<=0||pixels>50000)throw Error('Invalid merge plan');
 const draft=new Map<number,number>(),w=grid.width,h=grid.height;let adjacent=false;
 for(let i=0;i<grid.ids.length;i++)if(grid.ids[i]===source){
  const x=i%w,y=Math.floor(i/w);
  if(x===0||x===w-1||y===0||y===h-1)throw Error('Exterior merge unsupported');
  const ns=[i-1,i+1,i-w,i+w];
  if(ns.some(j=>!land.has(grid.ids[j])))throw Error('Coastal merge unsupported');
  if(ns.some(j=>grid.ids[j]===target))adjacent=true;
  draft.set(i,target);
 }
 if(!adjacent||draft.size!==pixels)throw Error('Stale or nonadjacent merge');
 return draft;
}
