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
export function contentScriptBlocks(kind:ScriptContentKind){
 return kind==='focus'?['available','bypass','allow_branch','completion_reward','select_effect']:['allowed','available','visible','cancel','on_add','on_remove'];
}
export function contentScriptFields(kind:ScriptContentKind,block:string):readonly ScriptFieldSpec[]{
 if(!contentScriptBlocks(kind).includes(block))return [];
 return ['completion_reward','select_effect','on_add','on_remove'].includes(block)?effects:conditions;
}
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
 const parts=field.split('.');if(parts.length!==3||parts[0]!=='script')throw Error('Invalid script field');
 const [,block,key]=parts,spec=contentScriptFields(kind,block).find(s=>s.key===key);if(!spec)throw Error('Unsupported script field');
 const target=entity(raw,kind,container,id),group=optional(plain(raw,target),block);
 const row=group?optional(plain(raw,group),key):undefined;
 const current=row?scalar(raw,row):undefined;
 if(current!==undefined&&!valid(spec,current))throw Error('Existing dynamic or unsupported value is read only');
 return {target,group,row,current,spec,block,key};
}
export function contentScriptValue(raw:string,kind:ScriptContentKind,container:string,id:string,field:string){return inspect(raw,kind,container,id,field).current;}
export function patchContentScript(raw:string,kind:ScriptContentKind,container:string,id:string,field:string,value:string){
 const {target,group,row,spec,block,key}=inspect(raw,kind,container,id,field);
 if(!valid(spec,value))throw Error('Invalid script value');
 const next=row?raw.slice(0,row.valueStart)+value+raw.slice(row.valueEnd):group?raw.slice(0,group.close!)+' '+key+' = '+value+' '+raw.slice(group.close!):raw.slice(0,target.close!)+' '+block+' = { '+key+' = '+value+' } '+raw.slice(target.close!);
 parseScript(next);return next;
}
