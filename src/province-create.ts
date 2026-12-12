import {directNode} from './script-document.ts';
import type {Grid} from './spatial-audit.ts';
import type {SessionJournal,EditReplacement} from './edit-transaction.ts';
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
export function splitPayload(plans:readonly SplitPlan[]):SplitPlan|{plans:readonly SplitPlan[]}|null{return plans.length===1?plans[0]:plans.length?{plans}:null;}
export function splitTransition<T extends {previous?:T}>(current:T|undefined,before:T|undefined,after:T|undefined){
 const forward=after?.previous===before,entry=forward?after:before;
 if(current!==before||!entry||!forward&&before?.previous!==after)throw Error('Invalid or stale creation lifecycle');
 return {forward,entry};
}
// Restoration participates in the checkpoint's existing outer group.
export function commitSplitSequence<T extends {previous?:T;plan:{id:number}}>(journal:SessionJournal,sessions:readonly T[],apply:(rows:readonly EditReplacement<T|undefined>[])=>void){
 if(!journal.isGrouping)throw Error('Checkpoint journal group required');
 let previous:T|undefined;
 for(const next of sessions){if(next.previous!==previous)throw Error('Invalid split checkpoint sequence');splitTransition(previous,previous,next);previous=next;}
 for(const next of sessions)journal.commit<T|undefined>([{id:next.plan.id,before:next.previous,after:next}],apply);
}
// Object wrapper keeps the legacy nullable checkpoint field compatible.
export function readSplitPlans(value:unknown):SplitPlan[]{
 const obj=(v:unknown):Record<string,unknown>=>{if(!v||typeof v!=='object'||Array.isArray(v))throw Error('Invalid split object');return v as Record<string,unknown>;};
 const exact=(v:Record<string,unknown>,keys:string[])=>{if(Object.keys(v).length!==keys.length||keys.some(k=>!(k in v)))throw Error('Unexpected split fields');};
 const v=obj(value);let rows:unknown[];
 if('plans' in v){exact(v,['plans']);if(!Array.isArray(v.plans)||v.plans.length<2||v.plans.length>32)throw Error('Invalid split batch size');rows=v.plans;}else rows=[v];
 let total=0;const colors=new Set<string>(),firstId=Number(obj(rows[0]).id);
 const plans=rows.map((raw,i)=>{
  const p=obj(raw);exact(p,['id','rgb','terrain','continent','source','state','region','rect']);const r=obj(p.rect);exact(r,['x','y','width','height']);
  for(const k of ['id','source','state','region'])if(typeof p[k]!=='number'||!Number.isSafeInteger(p[k])||Number(p[k])<1||Number(p[k])>0xffffffff)throw Error('Invalid split integer');
  for(const k of ['x','y','width','height'])if(typeof r[k]!=='number'||!Number.isSafeInteger(r[k])||Number(r[k])<(k==='width'||k==='height'?2:1)||Number(r[k])>0xffffffff)throw Error('Invalid split bounds');
  if(typeof p.rgb!=='string'||!/^#[0-9a-f]{6}$/.test(p.rgb)||['#000000','#ffffff'].includes(p.rgb)||colors.has(p.rgb)||typeof p.terrain!=='string'||typeof p.continent!=='string'||Number(p.id)>20000||Number(p.source)>=firstId||i>0&&Number(p.id)!==Number(obj(rows[i-1]).id)+1)throw Error('Invalid split identities');
  total+=Number(r.width)*Number(r.height);if(total>50000)throw Error('Split batch exceeds 50000 pixels');colors.add(p.rgb);
  return p as unknown as SplitPlan;
 });return plans;
}
export function splitBatchDraft(grid:Grid,plans:readonly SplitPlan[],provinces:readonly {id:number;rgb:string;area:number;kind:string;terrain:string;continent:string}[]){
 readSplitPlans(splitPayload(plans));
 const land=new Set(provinces.filter(p=>p.kind==='land').map(p=>p.id)),draft=new Map<number,number>(),ids=grid.ids.slice();
 const visible=[...provinces],areas=new Map(provinces.map(p=>[p.id,p.area]));
 for(const plan of plans){
  const source=provinces.find(p=>p.id===plan.source);if(!source)throw Error('Split source must be an original province');
  validateSplitPlan(plan,{...plan,terrain:source.terrain,continent:source.continent},visible);
  const pixels=splitDraft({...grid,ids},plan,areas.get(plan.source)!,land);
  for(const [i,id] of pixels){draft.set(i,id);ids[i]=id;}
  const remaining=areas.get(plan.source)!-pixels.size;areas.set(plan.source,remaining);
  const start=ids.indexOf(plan.source),seen=new Set<number>([start]),queue=[start];
  for(let k=0;k<queue.length;k++){
   const i=queue[k],x=i%grid.width,y=Math.floor(i/grid.width);
   for(const j of [x>0?i-1:-1,x+1<grid.width?i+1:-1,y>0?i-grid.width:-1,y+1<grid.height?i+grid.width:-1])if(j>=0&&ids[j]===plan.source&&!seen.has(j)){seen.add(j);queue.push(j);}
  }
  if(start<0||seen.size!==remaining)throw Error('Remaining source pixels are not four-neighbor connected');
  land.add(plan.id);visible.push({...source,...plan,area:pixels.size});
 }
 return draft;
}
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
