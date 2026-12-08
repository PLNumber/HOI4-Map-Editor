// Bounded country-scope direct trigger/effect fields. Unknown nested script remains untouched.
import {parseScript,type ScriptNode} from './script-document.ts';
export type ScriptContentKind='focus'|'idea';
export type ScriptFieldSpec={key:string;type:'boolean'|'number';min?:number;max?:number;integer?:boolean};
const conditions:readonly ScriptFieldSpec[]=['always','has_war','is_puppet','has_capitulated','is_ai'].map(key=>({key,type:'boolean'}));
const effects:readonly ScriptFieldSpec[]=[
 {key:'add_political_power',type:'number',min:-100000,max:100000},
 {key:'add_stability',type:'number',min:-1,max:1},
 {key:'add_war_support',type:'number',min:-1,max:1},
 {key:'add_manpower',type:'number',min:-100000000,max:100000000,integer:true},
 {key:'add_command_power',type:'number',min:-10000,max:10000}
];
export const structuralModifierKeys=["political_power_factor","political_power_gain","stability_factor","war_support_factor","research_speed_factor","consumer_goods_factor","conscription_factor","industrial_capacity_factory","production_speed_buildings_factor","political_advisor_cost_factor","drift_defence_factor","justify_war_goal_time"] as readonly string[];
export function contentScriptBlocks(kind:ScriptContentKind){
 return kind==='focus'?['available','bypass','allow_branch','completion_reward','select_effect']:['allowed','available','visible','cancel','on_add','on_remove','modifier'];
}
export function contentScriptFields(kind:ScriptContentKind,block:string):readonly ScriptFieldSpec[]{
 if(!contentScriptBlocks(kind).includes(block))return [];
 if(kind==='idea'&&block==='modifier')return structuralModifierKeys.map(key=>({key,type:'number',min:-1000000,max:1000000}));
 return ['completion_reward','select_effect','on_add','on_remove'].includes(block)?effects:conditions;
}
export function contentLogicGroups(kind:ScriptContentKind,block:string){return contentScriptFields(kind,block).some(s=>s.type==='boolean')?['','AND','OR','NOT']:[''];}
const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
function plain(raw:string,n:ScriptNode){if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{'||n.close===null)throw Error('Expected direct script block');return n.children;}
function scalar(raw:string,n:ScriptNode){if(n.operator!=='='||n.children)throw Error('Expected direct literal script value');return raw.slice(n.valueStart,n.valueEnd);}
function optional(nodes:readonly ScriptNode[],key:string){
 const matches=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());
 if(matches.length>1||matches.length===1&&(matches[0].key!==key||matches[0].operator!=='='))throw Error('Ambiguous script field: '+key);
 return matches[0];
}
function exact(nodes:readonly ScriptNode[],key:string){const n=optional(nodes,key);if(!n)throw Error('Missing script block: '+key);return n;}
function identified(raw:string,nodes:readonly ScriptNode[],key:string,id:string){
 const hits=nodes.filter(n=>n.key?.toLowerCase()===key).map(n=>({n,id:scalar(raw,exact(plain(raw,n),'id'))})).filter(n=>n.id.toLowerCase()===id.toLowerCase());
 if(hits.length!==1||hits[0].id!==id||hits[0].n.key!==key)throw Error('Unique exact content identity required');return hits[0].n;
}
function entity(raw:string,kind:ScriptContentKind,container:string,id:string){
 if(!symbol.test(container)||!symbol.test(id))throw Error('Invalid content identity');
 const roots=parseScript(raw);
 if(kind==='focus')return identified(raw,plain(raw,identified(raw,roots,'focus_tree',container)),'focus',id);
 if(container!=='country'||['allowed','available','visible','modifier','ai_will_do','cancel','on_add','on_remove','allowed_civil_war','allowed_to_remove'].includes(id.toLowerCase()))throw Error('Only country national spirits are supported');
 return exact(plain(raw,exact(plain(raw,exact(roots,'ideas')),'country')),id);
}
function valid(spec:ScriptFieldSpec,value:string){
 if(spec.type==='boolean')return value==='yes'||value==='no';
 return value.length<=32&&/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)&&(!spec.integer||/^[+-]?\d+$/.test(value))&&Number.isFinite(Number(value))&&Number(value)>=spec.min!&&Number(value)<=spec.max!;
}
function inspect(raw:string,kind:ScriptContentKind,container:string,id:string,field:string){
 const parts=field.split('.');
 if(parts[0]==='modifier'&&parts.length===2&&kind==='idea')parts.unshift('script');
 if(parts.length<3||parts.length>6||parts[0]!=='script')throw Error('Invalid script field');
 const block=parts[1],key=parts[parts.length-1],logic=parts.slice(2,-1),spec=contentScriptFields(kind,block).find(s=>s.key===key);
 if(!spec||logic.some(g=>!g||!contentLogicGroups(kind,block).includes(g)))throw Error('Unsupported script field');
 const target=entity(raw,kind,container,id);
 let group=optional(plain(raw,target),block);
 for(const g of logic){if(!group)throw Error('Missing existing logical group');group=exact(plain(raw,group),g);}
 const row=group?optional(plain(raw,group),key):undefined;
 const current=row?scalar(raw,row):undefined;
 if(current!==undefined&&!valid(spec,current))throw Error('Existing dynamic or unsupported value is read only');
 return {target,group,row,current,spec,block,key,logic};
}
export function contentScriptValue(raw:string,kind:ScriptContentKind,container:string,id:string,field:string){return inspect(raw,kind,container,id,field).current;}
export function patchContentScript(raw:string,kind:ScriptContentKind,container:string,id:string,field:string,value:string){
 const {target,group,row,spec,block,key}=inspect(raw,kind,container,id,field);
 if(kind==='idea'&&block==='modifier'&&value==='remove'){
  if(!row)return raw;
  if(raw.slice(row.start,row.end).includes('#'))throw Error('Cannot remove a field containing comments');
  return raw.slice(0,row.start)+raw.slice(row.end);
 }
 if(!valid(spec,value))throw Error('Invalid script value');
 const next=row?raw.slice(0,row.valueStart)+value+raw.slice(row.valueEnd):group?raw.slice(0,group.close!)+' '+key+' = '+value+' '+raw.slice(group.close!):raw.slice(0,target.close!)+' '+block+' = { '+key+' = '+value+' } '+raw.slice(target.close!);
 parseScript(next);return next;
}

const logicNames=['AND','OR','NOT'] as const;
function groupTarget(raw:string,kind:ScriptContentKind,container:string,id:string,block:string,path:readonly string[]){
 if(!contentLogicGroups(kind,block).includes('AND')||path.length<1||path.length>3||path.some(g=>!logicNames.some(n=>n===g)))throw Error('Invalid logical group path');
 const target=entity(raw,kind,container,id),outer=optional(plain(raw,target),block);
 let parent=outer;
 for(const g of path.slice(0,-1)){if(!parent)throw Error('Missing parent logical group');parent=exact(plain(raw,parent),g);}
 const group=parent?optional(plain(raw,parent),path[path.length-1]):undefined;
 if(group)plain(raw,group);
 return {target,parent,group};
}
export function contentGroupExists(raw:string,kind:ScriptContentKind,container:string,id:string,block:string,path:string){return !!groupTarget(raw,kind,container,id,block,path.split('.')).group;}
export function contentLogicPaths(raw:string,kind:ScriptContentKind,container:string,id:string,block:string){
 const out=[''];if(!contentLogicGroups(kind,block).includes('AND'))return out;
 function walk(parent:string[],depth:number){
  for(const g of logicNames){const path=[...parent,g];try{
   const found=groupTarget(raw,kind,container,id,block,path);
   out.push(path.join('.'));if(found.group&&depth<3)walk(path,depth+1);
  }catch{/* ambiguous group stays read-only */}}
 }
 walk([],1);return out;
}
function boundedGroup(raw:string,node:ScriptNode,depth:number){
 if(depth>3||raw.slice(node.start,node.end).includes('#'))return false;
 const rows=plain(raw,node),seen=new Set<string>();
 return rows.every(n=>{
  if(!n.key||seen.has(n.key.toLowerCase()))return false;seen.add(n.key.toLowerCase());
  if(logicNames.some(g=>g===n.key))return boundedGroup(raw,n,depth+1);
  const spec=conditions.find(s=>s.key===n.key);return !!spec&&valid(spec,scalar(raw,n));
 });
}
export function patchContentGroup(raw:string,kind:ScriptContentKind,container:string,id:string,field:string,value:string){
 const parts=field.split('.');if(parts[0]!=='script_group')throw Error('Invalid logical group field');
 const block=parts[1],path=parts.slice(2),{target,parent,group}=groupTarget(raw,kind,container,id,block,path);
 if(value==='remove'){
  if(!group)return raw;
  if(!boundedGroup(raw,group,path.length))throw Error('Group contains unsupported syntax or comments');
  const next=raw.slice(0,group.start)+raw.slice(group.end);parseScript(next);return next;
 }
 const seed=/^([a-z_]+)=(yes|no)$/.exec(value);
 if(!seed||!conditions.some(s=>s.key===seed[1])||group)throw Error('New group requires a single valid initial condition');
 const text=path[path.length-1]+' = { '+seed[1]+' = '+seed[2]+' }';
 const next=parent?raw.slice(0,parent.close!)+' '+text+' '+raw.slice(parent.close!):raw.slice(0,target.close!)+' '+block+' = { '+text+' } '+raw.slice(target.close!);
 parseScript(next);return next;
}
