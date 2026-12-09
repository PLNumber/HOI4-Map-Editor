import {parseScript,type ScriptNode} from './script-document.ts';
export type FocusImportedSource={path:string;kind:'shared'|'joint';root:string};
export type FocusLayoutNode={imported?:FocusImportedSource;id:string;raw:string;x?:number;y?:number;relative?:string;relativeInvalid:boolean;icon?:string;iconsRaw:string[];cost?:string;prerequisites:string[][];exclusive:string[][];conditions:string[];rewards:string[];issues:string[]};
export type FocusPosition={x:number;y:number};
const scalar=(raw:string,n:ScriptNode|undefined)=>n&&n.operator==='='&&!n.children?raw.slice(n.valueStart,n.valueEnd):undefined;
function direct(raw:string,nodes:ScriptNode[],key:string){const hits=nodes.filter(n=>n.key===key);return hits.length===1?scalar(raw,hits[0]):undefined;}
function integer(value:string|undefined){return value&&/^[+-]?\d+$/.test(value)&&Number.isSafeInteger(Number(value))&&Math.abs(Number(value))<=10000?Number(value):undefined;}
function groups(raw:string,nodes:ScriptNode[],key:string){return nodes.filter(n=>n.key===key).map(n=>n.operator==='='&&n.children&&raw[n.valueStart]==='{'?n.children.filter(c=>c.key==='focus').map(c=>scalar(raw,c)??'').filter(Boolean):[]);}
function rawFields(raw:string,nodes:ScriptNode[],keys:string[]){return nodes.filter(n=>n.key!==null&&keys.includes(n.key)).map(n=>raw.slice(n.start,n.end));}
export function focusLayoutNodes(raw:string){
 const roots=parseScript(raw),root=roots[0];
 if(roots.length!==1||!root?.children||!['focus_tree','shared_focus','joint_focus'].includes(root.key??'')||root.operator!=='='||raw[root.valueStart]!=='{')throw Error('Unsupported focus layout root');
 const entries=root.key==='focus_tree'?root.children.filter(n=>n.key==='focus'):[root];
 const nodes:FocusLayoutNode[]=[];
 for(const n of entries){
  if(!n.children||n.operator!=='='||raw[n.valueStart]!=='{')continue;
  const fields=n.children,id=direct(raw,fields,'id');if(!id)continue;
  const x=integer(direct(raw,fields,'x')),y=integer(direct(raw,fields,'y')),relative=direct(raw,fields,'relative_position_id');
  const relativeInvalid=fields.some(n=>n.key==='relative_position_id')&&(!relative||! /^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u.test(relative));
  const icon=direct(raw,fields,'icon');
  nodes.push({id,raw:raw.slice(n.start,n.end),x,y,relative,relativeInvalid,icon:icon&&/^(?:"?GFX_|"?gfx\/)/i.test(icon)?icon:undefined,iconsRaw:rawFields(raw,fields,['icon']),cost:direct(raw,fields,'cost'),prerequisites:groups(raw,fields,'prerequisite'),exclusive:groups(raw,fields,'mutually_exclusive'),conditions:rawFields(raw,fields,['available','bypass','allow_branch','available_if_capitulated','cancel_if_invalid']),rewards:rawFields(raw,fields,['completion_reward','select_effect']),issues:[]});
 }
 return nodes;
}
export function focusLayout(raw:string,imports:readonly {raw:string;source:FocusImportedSource}[]=[]){
 const nodes=focusLayoutNodes(raw);
 for(const entry of imports)for(const node of focusLayoutNodes(entry.raw))nodes.push({...node,imported:entry.source});
 const byId=new Map<string,number[]>();for(const [i,n] of nodes.entries()){const key=n.id.toLowerCase(),list=byId.get(key)??[];list.push(i);byId.set(key,list);}
 const positions=new Map<number,FocusPosition>(),done=new Set<number>(),visiting=new Set<number>();
 function resolve(i:number,depth=0):FocusPosition|undefined{
  if(done.has(i))return positions.get(i);
  const n=nodes[i];if(visiting.has(i)||depth>128)return undefined;
  visiting.add(i);let point:FocusPosition|undefined;
  if(byId.get(n.id.toLowerCase())?.length!==1)n.issues.push('Duplicate focus ID');
  else if(n.x===undefined||n.y===undefined||n.relativeInvalid)n.issues.push('Unresolved focus coordinates');
  else if(n.relative){
   const matches=byId.get(n.relative.toLowerCase()),target=matches?.length===1&&nodes[matches[0]].id===n.relative?resolve(matches[0],depth+1):undefined;
   if(target&&Math.abs(target.x+n.x)<=10000&&Math.abs(target.y+n.y)<=10000)point={x:target.x+n.x,y:target.y+n.y};else n.issues.push('Unresolved relative focus position');
  }else point={x:n.x,y:n.y};
  visiting.delete(i);done.add(i);if(point)positions.set(i,point);return point;
 }
 for(let i=0;i<nodes.length;i++)resolve(i);
 const occupied=new Map<string,number[]>();for(const [i,p] of positions){const key=p.x+','+p.y,list=occupied.get(key)??[];list.push(i);occupied.set(key,list);}
 for(const ids of occupied.values())if(ids.length>1)for(const i of ids){nodes[i].issues.push('Overlapping focus coordinates');positions.delete(i);}
 const edges:{from:number;to:number;kind:'required'|'alternative'|'exclusive'}[]=[];
 const add=(from:number,to:number,kind:'required'|'alternative'|'exclusive')=>{if(from!==to&&positions.has(from)&&positions.has(to)&&!edges.some(e=>e.from===from&&e.to===to&&e.kind===kind))edges.push({from,to,kind});};
 for(const [to,n] of nodes.entries()){
  const reference=(id:string)=>{const matches=byId.get(id.toLowerCase());return matches?.length===1&&nodes[matches[0]].id===id?matches[0]:undefined;};
  for(const group of n.prerequisites)for(const id of group){const from=reference(id);if(from!==undefined)add(from,to,group.length>1?'alternative':'required');}
  for(const group of n.exclusive)for(const id of group){const from=reference(id);if(from!==undefined)add(Math.min(from,to),Math.max(from,to),'exclusive');}
 }
 return {nodes,positions,edges};
}
