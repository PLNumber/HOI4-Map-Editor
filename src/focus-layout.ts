import {parseScript,type ScriptNode} from './script-document.ts';
export type FocusImportedSource={path:string;kind:'shared'|'joint';root:string};
export type FocusOffsetVariant={x?:number;y?:number;trigger?:string;raw:string;supported:boolean};
export type FocusLayoutNode={offsets:FocusOffsetVariant[];branchConditions:string[];assumedOffset?:number;imported?:FocusImportedSource;id:string;raw:string;x?:number;y?:number;relative?:string;relativeInvalid:boolean;icon?:string;iconsRaw:string[];cost?:string;resolvedCost?:string;dailyCost?:string;prerequisites:string[][];exclusive:string[][];conditions:string[];rewards:string[];issues:string[]};
export type FocusPosition={x:number;y:number};
// Resource guard, not an engine rule. Reference mods exceed the previous 500-node cap.
export const FOCUS_NODE_LIMIT=2048;
const scalar=(raw:string,n:ScriptNode|undefined)=>n&&n.operator==='='&&!n.children?raw.slice(n.valueStart,n.valueEnd):undefined;
function direct(raw:string,nodes:ScriptNode[],key:string){const hits=nodes.filter(n=>n.key===key);return hits.length===1?scalar(raw,hits[0]):undefined;}
function integer(value:string|undefined){return value&&/^[+-]?\d+$/.test(value)&&Number.isSafeInteger(Number(value))&&Math.abs(Number(value))<=10000?Number(value):undefined;}
function groups(raw:string,nodes:ScriptNode[],key:string){return nodes.filter(n=>n.key===key).map(n=>n.operator==='='&&n.children&&raw[n.valueStart]==='{'?n.children.filter(c=>c.key==='focus').map(c=>scalar(raw,c)??'').filter(Boolean):[]);}
function rawFields(raw:string,nodes:ScriptNode[],keys:string[]){return nodes.filter(n=>n.key!==null&&keys.includes(n.key.toLowerCase())).map(n=>raw.slice(n.start,n.end));}
function offsets(raw:string,fields:ScriptNode[],constants:ReadonlyMap<string,string>):FocusOffsetVariant[]{
 return fields.filter(n=>n.key?.toLowerCase()==='offset').map(n=>{
  const source=raw.slice(n.start,n.end);
  if(n.key!=='offset'||n.operator!=='='||!n.children||raw[n.valueStart]!=='{')return {raw:source,supported:false};
  const rows=n.children;
  const xs=rows.filter(r=>r.key?.toLowerCase()==='x'),ys=rows.filter(r=>r.key?.toLowerCase()==='y'),triggers=rows.filter(r=>r.key?.toLowerCase()==='trigger');
  const axis=(key:string,items:ScriptNode[])=>items.length===0?0:items.length===1&&items[0].key===key?integer(resolveConstant(scalar(raw,items[0]),constants)):undefined;
  const x=axis('x',xs),y=axis('y',ys),trigger=triggers.length===1&&triggers[0].key==='trigger'&&triggers[0].operator==='='&&triggers[0].children&&raw[triggers[0].valueStart]==='{'?raw.slice(triggers[0].valueStart,triggers[0].valueEnd):undefined;
  const supported=x!==undefined&&y!==undefined&&!!trigger&&xs.length+ys.length>0&&rows.length===xs.length+ys.length+triggers.length;
  return {raw:source,x,y,trigger,supported};
 });
}
function resolveConstant(value:string|undefined,constants:ReadonlyMap<string,string>){return value?.startsWith('@')?constants.get(value):value;}
export function focusLayoutNodes(raw:string,constants:ReadonlyMap<string,string>=new Map()){
 const roots=parseScript(raw),root=roots[0];
 if(roots.length!==1||!root?.children||!['focus_tree','shared_focus','joint_focus','continuous_focus_palette'].includes(root.key??'')||root.operator!=='='||raw[root.valueStart]!=='{')throw Error('Unsupported focus layout root');
 const entries=root.key==='focus_tree'||root.key==='continuous_focus_palette'?root.children.filter(n=>n.key==='focus'):[root];
 const nodes:FocusLayoutNode[]=[];
 for(const n of entries){
  if(!n.children||n.operator!=='='||raw[n.valueStart]!=='{')continue;
  const fields=n.children,id=direct(raw,fields,'id');if(!id)continue;
  const x=integer(resolveConstant(direct(raw,fields,'x'),constants)),y=integer(resolveConstant(direct(raw,fields,'y'),constants)),relative=direct(raw,fields,'relative_position_id');
  const relativeInvalid=fields.some(n=>n.key==='relative_position_id')&&(!relative||! /^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u.test(relative));
  const icon=direct(raw,fields,'icon'),cost=direct(raw,fields,'cost');
  nodes.push({id,offsets:offsets(raw,fields,constants),branchConditions:rawFields(raw,fields,['allow_branch']),raw:raw.slice(n.start,n.end),x,y,relative,relativeInvalid,icon:icon&&/^(?:"?GFX_|"?gfx\/)/i.test(icon)?icon:undefined,iconsRaw:rawFields(raw,fields,['icon']),cost,dailyCost:direct(raw,fields,'daily_cost'),resolvedCost:cost?.startsWith('@')?constants.get(cost):undefined,prerequisites:groups(raw,fields,'prerequisite'),exclusive:groups(raw,fields,'mutually_exclusive'),conditions:rawFields(raw,fields,['available','bypass','allow_branch','available_if_capitulated','cancel_if_invalid','enable']),rewards:rawFields(raw,fields,['completion_reward','select_effect','cancel_effect','modifier','idea']),issues:[]});
 }
 return nodes;
}
// A continuous palette has one native position block, not per-focus x/y or a dependency graph.
// Expose its ordered definitions without inventing board geometry or evaluating triggers.
export function continuousFocusSource(raw:string,constants:ReadonlyMap<string,string>=new Map()){
 const roots=parseScript(raw);if(roots.length!==1||roots[0].key!=='continuous_focus_palette')throw Error('Expected one continuous focus palette');
 const nodes=focusLayoutNodes(raw,constants),counts=new Map<string,number>();for(const n of nodes){const key=n.id.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 for(const n of nodes)if(counts.get(n.id.toLowerCase())!==1)n.issues.push('Duplicate focus ID');
 return {nodes,positions:new Map<number,FocusPosition>(),edges:[] as {from:number;to:number;kind:'required'|'alternative'|'exclusive'}[]};
}
export function focusLayout(raw:string,imports:readonly {raw:string;source:FocusImportedSource;constants?:ReadonlyMap<string,string>}[]=[],assumptions:ReadonlyMap<string,number>=new Map(),constants:ReadonlyMap<string,string>=new Map()){
 const nodes=focusLayoutNodes(raw,constants);
 for(const entry of imports)for(const node of focusLayoutNodes(entry.raw,entry.constants))nodes.push({...node,imported:entry.source});
 const byId=new Map<string,number[]>();for(const [i,n] of nodes.entries()){const key=n.id.toLowerCase(),list=byId.get(key)??[];list.push(i);byId.set(key,list);}
 // One explicitly chosen offset per unique node. No trigger evaluation or native mutation.
 for(const n of nodes){const chosen=assumptions.get(n.id);if(chosen===undefined)continue;
  const v=n.offsets[chosen];
  if(byId.get(n.id.toLowerCase())?.length!==1||!v?.supported||n.x===undefined||n.y===undefined){n.issues.push('Unsupported offset assumption');continue;}
  n.x+=v.x!;n.y+=v.y!;n.assumedOffset=chosen;
 }
 const positions=new Map<number,FocusPosition>(),done=new Set<number>(),visiting=new Set<number>();
 function resolve(i:number,depth=0):FocusPosition|undefined{
  if(done.has(i))return positions.get(i);
  const n=nodes[i];if(visiting.has(i)||depth>128)return undefined;
  visiting.add(i);let point:FocusPosition|undefined;
  if(byId.get(n.id.toLowerCase())?.length!==1)n.issues.push('Duplicate focus ID');
  else if(n.x===undefined||n.y===undefined||Math.abs(n.x)>10000||Math.abs(n.y)>10000||n.relativeInvalid)n.issues.push('Unresolved focus coordinates');
  else if(n.relative){
   const matches=byId.get(n.relative.toLowerCase()),target=matches?.length===1&&nodes[matches[0]].id===n.relative?resolve(matches[0],depth+1):undefined;
   if(target&&Math.abs(target.x+n.x)<=10000&&Math.abs(target.y+n.y)<=10000)point={x:target.x+n.x,y:target.y+n.y};else n.issues.push('Unresolved relative focus position');
  }else point={x:n.x,y:n.y};
  visiting.delete(i);done.add(i);if(point)positions.set(i,point);return point;
 }
 for(let i=0;i<nodes.length;i++)resolve(i);
 const occupied=new Map<string,number[]>();for(const [i,p] of positions){const key=p.x+','+p.y,list=occupied.get(key)??[];list.push(i);occupied.set(key,list);}
 for(const ids of occupied.values())if(ids.length>1)for(const i of ids){nodes[i].issues.push('Overlapping focus coordinates');positions.delete(i);}
 const edges:{from:number;to:number;kind:'required'|'alternative'|'exclusive'}[]=[],edgeKeys=new Set<string>();
 const add=(from:number,to:number,kind:'required'|'alternative'|'exclusive')=>{const key=from+':'+to+':'+kind;if(from!==to&&positions.has(from)&&positions.has(to)&&!edgeKeys.has(key)){edgeKeys.add(key);edges.push({from,to,kind});}};
 for(const [to,n] of nodes.entries()){
  const reference=(id:string)=>{const matches=byId.get(id.toLowerCase());return matches?.length===1&&nodes[matches[0]].id===id?matches[0]:undefined;};
  for(const group of n.prerequisites)for(const id of group){const from=reference(id);if(from!==undefined)add(from,to,group.length>1?'alternative':'required');}
  for(const group of n.exclusive)for(const id of group){const from=reference(id);if(from!==undefined)add(Math.min(from,to),Math.max(from,to),'exclusive');}
 }
 return {nodes,positions,edges};
}
