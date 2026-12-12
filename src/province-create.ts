import {directNode} from './script-document.ts';
import type {Grid} from './spatial-audit.ts';
export type SplitRect={x:number;y:number;width:number;height:number};
export function rectangleFromPoints(a:{x:number;y:number},b:{x:number;y:number}):SplitRect{
 return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x)+1,height:Math.abs(a.y-b.y)+1};
}
// Preview-only validation. Native export independently verifies source connectivity.
export function validateSplitRectangle(grid:Grid,source:number,area:number,land:ReadonlySet<number>,r:SplitRect):number{
 const {width:w,height:h,ids}=grid,{x,y,width,height}=r;
 if(!land.has(source)||![x,y,width,height].every(Number.isSafeInteger)||width<2||height<2||x<1||y<1||x+width>=w||y+height>=h||width*height>50000||width*height>=area)throw Error('Choose a 2x2 or larger inland rectangle that leaves original pixels');
 for(let row=y;row<y+height;row++)for(let col=x;col<x+width;col++){
  const i=row*w+col;
  if(ids[i]!==source||[i-1,i+1,i-w,i+w].some(j=>!land.has(ids[j])))throw Error('Selection must contain only inland pixels of the original province');
 }
 return width*height;
}

export type SplitPlan={id:number;rgb:string;terrain:string;continent:string;source:number;state:number;region:number;rect:SplitRect};
export function appendProvinceMember(raw:string,block:'state'|'strategic_region',id:number,members:readonly number[],source:number,newId:number){
 const ident=directNode(raw,[block,'id']),list=directNode(raw,[block,'provinces']);
 if(!ident||ident.children||raw.slice(ident.valueStart,ident.valueEnd)!==String(id)||!list?.children||raw[list.valueStart]!=='{'||list.close===null)throw Error('Invalid native membership');
 const actual=list.children.map(n=>{const s=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!/^[1-9]\d*$/.test(s)||!Number.isSafeInteger(Number(s)))throw Error('Invalid member');return Number(s);});
 if(actual.length!==members.length||actual.some((p,i)=>p!==members[i])||new Set(actual).size!==actual.length||!actual.includes(source)||actual.includes(newId)||!Number.isSafeInteger(newId)||newId<=0)throw Error('Stale or duplicate province membership');
 const next=raw.slice(0,list.close)+' '+newId+' '+raw.slice(list.close);
 return {raw:next,members:[...actual,newId]};
}
export function splitDraft(grid:Grid,plan:SplitPlan,area:number,land:ReadonlySet<number>){
 validateSplitRectangle(grid,plan.source,area,land,plan.rect);
 if(!Number.isSafeInteger(plan.id)||plan.id<=0||land.has(plan.id)||!/^#[0-9a-f]{6}$/i.test(plan.rgb))throw Error('Invalid new province identity');
 const draft=new Map<number,number>(),r=plan.rect;
 for(let y=r.y;y<r.y+r.height;y++)for(let x=r.x;x<r.x+r.width;x++)draft.set(y*grid.width+x,plan.id);
 return draft;
}


// Native allocation is authoritative (the visible atlas can omit unused definition IDs).
// Verify the returned plan agrees with the exact request and visible identities.
export function validateSplitPlan(plan:SplitPlan,expected:{source:number;state:number;region:number;rect:SplitRect;terrain:string;continent:string},provinces:readonly {id:number;rgb:string}[]){
 if(!Number.isSafeInteger(plan.id)||plan.id<1||plan.id>20000||!/^#[0-9a-f]{6}$/.test(plan.rgb)||plan.rgb==='#000000'||plan.rgb==='#ffffff'||provinces.some(p=>p.id>=plan.id||p.rgb.toLowerCase()===plan.rgb))throw Error('Stale new province definition');
 if(plan.source!==expected.source||plan.state!==expected.state||plan.region!==expected.region||plan.terrain!==expected.terrain||plan.continent!==expected.continent||!plan.rect||(['x','y','width','height'] as const).some(k=>plan.rect[k]!==expected.rect[k]))throw Error('Stale or mismatched province split plan');
}
