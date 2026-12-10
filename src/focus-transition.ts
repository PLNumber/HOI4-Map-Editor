import {parseScript,type ScriptNode} from './script-document.ts';
const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
type Mode='scalar'|'default'|'yes'|'no';
export type FocusTransition={tree:string;mode:Mode};
function plain(raw:string,n:ScriptNode){if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{'||n.close===null)throw Error('Expected plain transition block');return n.children;}
function literal(raw:string,n:ScriptNode){if(n.operator!=='='||n.children)throw Error('Expected literal transition value');return raw.slice(n.valueStart,n.valueEnd);}
function optional(nodes:readonly ScriptNode[],key:string){const rows=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());if(rows.length>1||rows[0]&&(rows[0].key!==key||rows[0].operator!=='='))throw Error('Ambiguous transition field: '+key);return rows[0];}
function identity(raw:string,nodes:ScriptNode[],key:string,id:string){
 const hits=nodes.filter(n=>n.key?.toLowerCase()===key).map(n=>{const row=optional(plain(raw,n),'id');if(!row)throw Error('Missing content ID');return {n,id:literal(raw,row)};}).filter(n=>n.id.toLowerCase()===id.toLowerCase());
 if(hits.length!==1||hits[0].id!==id||hits[0].n.key!==key)throw Error('Unique exact transition owner required');return hits[0].n;
}
export function parseFocusTransitionValue(value:string):FocusTransition{
 const [tree,mode,...extra]=value.split(',');if(!symbol.test(tree)||!['scalar','default','yes','no'].includes(mode)||extra.length)throw Error('Invalid transition value');return {tree,mode:mode as Mode};
}
function readValue(raw:string,n:ScriptNode):FocusTransition{
 if(!n.children){const tree=literal(raw,n);if(!symbol.test(tree))throw Error('Dynamic tree reference is read only');return {tree,mode:'scalar'};}
 const children=plain(raw,n),target=optional(children,'tree'),keep=optional(children,'keep_completed');
 if(!target||children.length!==(keep?2:1))throw Error('Unsupported tree transition block');
 const tree=literal(raw,target),mode=keep?literal(raw,keep):'default';
 if(!symbol.test(tree)||!['default','yes','no'].includes(mode)||keep&&mode==='default')throw Error('Unsupported tree transition value');
 return {tree,mode:mode as Mode};
}
function inspect(raw:string,tree:string,id:string,block:string){
 if(!symbol.test(tree)||!symbol.test(id)||!['completion_reward','select_effect'].includes(block))throw Error('Invalid transition identity');
 const owner=identity(raw,plain(raw,identity(raw,parseScript(raw),'focus_tree',tree)),'focus',id);
 const group=optional(plain(raw,owner),block),row=group?optional(plain(raw,group),'load_focus_tree'):undefined;
 return {owner,group,row,current:row?readValue(raw,row):undefined};
}
export function focusTransition(raw:string,tree:string,id:string,block:string){return inspect(raw,tree,id,block).current;}
export function patchFocusTransition(raw:string,tree:string,id:string,block:string,value:string){
 const {owner,group,row,current}=inspect(raw,tree,id,block),next=parseFocusTransitionValue(value);
 if(current?.tree===next.tree&&current.mode===next.mode)return raw;
 const formatted=next.mode==='scalar'?next.tree:'{ tree = '+next.tree+(next.mode==='default'?'':' keep_completed = '+next.mode)+' }';
 if(row&&raw.slice(row.valueStart,row.valueEnd).includes('#'))throw Error('Transition contains comments; edit is blocked');
 const result=row?raw.slice(0,row.valueStart)+formatted+raw.slice(row.valueEnd):group?raw.slice(0,group.close!)+' load_focus_tree = '+formatted+' '+raw.slice(group.close!):raw.slice(0,owner.close!)+' '+block+' = { load_focus_tree = '+formatted+' } '+raw.slice(owner.close!);
 parseScript(result);return result;
}
// Read-only source references; paths are lexical, never inferred runtime scope.
export function scanFocusTransitions(raw:string){
 const rows:{key:string;path:string[];raw:string;target?:string;mode?:Mode}[]=[];
 function walk(nodes:ScriptNode[],path:string[]){
  for(const n of nodes){
   const key=n.key??'?';if(['load_focus_tree','mark_focus_tree_layout_dirty','complete_national_focus'].includes(key)){
    let target:string|undefined,mode:Mode|undefined;
    if(key==='load_focus_tree'){try{const value=readValue(raw,n);target=value.tree;mode=value.mode;}catch{}}
    rows.push({key,path:[...path],raw:raw.slice(n.start,n.end),target,mode});
   }else if(n.children)walk(n.children,[...path,key]);
  }
 }
 walk(parseScript(raw),[]);return rows;
}
