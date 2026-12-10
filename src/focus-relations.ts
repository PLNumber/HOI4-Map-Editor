import {parseScript,type ScriptNode} from './script-document.ts';
import {FOCUS_NODE_LIMIT} from './focus-layout.ts';
export type FocusRelationKind='prerequisite'|'mutually_exclusive';
const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
function exact(nodes:readonly ScriptNode[],key:string){const found=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());if(found.length!==1||found[0].key!==key||found[0].operator!=='=')throw Error('Ambiguous focus field: '+key);return found[0];}
function block(raw:string,n:ScriptNode){if(!n.children||raw[n.valueStart]!=='{')throw Error('Expected plain focus block');return n.children;}
function value(raw:string,n:ScriptNode){if(n.children||n.operator!=='=')throw Error('Expected literal focus ID');const v=raw.slice(n.valueStart,n.valueEnd);if(!symbol.test(v))throw Error('Invalid focus reference');return v;}
function tree(raw:string,id:string){
 const roots=parseScript(raw).filter(n=>n.key?.toLowerCase()==='focus_tree').map(n=>{if(n.key!=='focus_tree'||n.operator!=='=')throw Error('Unsupported focus tree');const body=block(raw,n);return {n,body,id:value(raw,exact(body,'id'))};});
 const matches=roots.filter(r=>r.id.toLowerCase()===id.toLowerCase());if(matches.length!==1||matches[0].id!==id)throw Error('Unique exact focus tree required');return matches[0];
}
type ExternalCandidates=readonly string[]|'provisional';
function inspect(raw:string,treeId:string,candidates:ExternalCandidates=[]){
 const t=tree(raw,treeId),byId=new Map<string,{id:string;groups:Record<FocusRelationKind,{refs:ScriptNode[];ids:string[]}[]>}>(),folded=new Set<string>();
 const imports=new Set<string>();
 for(const n of t.body.filter(n=>['shared_focus','joint_focus'].includes(n.key?.toLowerCase()??''))){
  if(n.key!=='shared_focus'&&n.key!=='joint_focus')throw Error('Unsupported focus import');
  const id=value(raw,n);if(folded.has(id.toLowerCase()))throw Error('Duplicate shared focus import');folded.add(id.toLowerCase());imports.add(id);
 }
 for(const n of t.body.filter(n=>n.key?.toLowerCase()==='focus')){
  if(n.key!=='focus'||n.operator!=='=')throw Error('Unsupported focus definition');
  const body=block(raw,n),id=value(raw,exact(body,'id'));if(folded.has(id.toLowerCase()))throw Error('Duplicate focus ID');folded.add(id.toLowerCase());
  const groups={prerequisite:[],mutually_exclusive:[]} as {prerequisite:{refs:ScriptNode[];ids:string[]}[];mutually_exclusive:{refs:ScriptNode[];ids:string[]}[]};
  for(const kind of ['prerequisite','mutually_exclusive'] as const){
   for(const g of body.filter(n=>n.key?.toLowerCase()===kind)){
    if(g.key!==kind||g.operator!=='=')throw Error('Unsupported relation group');
    const refs=block(raw,g);if(!refs.length||refs.length>64||refs.some(r=>r.key!=='focus'))throw Error('Unsupported relation group');
    const ids=refs.map(r=>value(raw,r));if(new Set(ids).size!==ids.length)throw Error('Duplicate relation target');groups[kind].push({refs,ids});
   }
   if(groups[kind].length>64)throw Error('Too many relation groups');
  }
  byId.set(id,{id,groups});
 }
 // Candidate identities are a source-derived UI list, or placeholders during offline
 // draft replay. Native preflight independently resolves the full source graph.
 if(imports.size){
  const extras=candidates==='provisional'?[...byId.values()].flatMap(n=>[...n.groups.prerequisite,...n.groups.mutually_exclusive].flatMap(g=>g.ids)):candidates;
  for(const id of extras){if(byId.has(id)||imports.has(id))continue;if(!symbol.test(id)||folded.has(id.toLowerCase()))throw Error('Ambiguous external focus identity');folded.add(id.toLowerCase());imports.add(id);}
 }
 if(!byId.size||byId.size+imports.size>FOCUS_NODE_LIMIT)throw Error('Unsupported focus tree size');
 for(const n of byId.values()){
  const prereqs=n.groups.prerequisite.flatMap(g=>g.ids),exclusive=n.groups.mutually_exclusive.flatMap(g=>g.ids);
  if([...prereqs,...exclusive].some(id=>id===n.id||!byId.has(id)&&!imports.has(id)))throw Error('External or self focus relation');
  if(prereqs.some(id=>exclusive.includes(id)))throw Error('Conflicting direct relation');
 }
 const done=new Set<string>(),active=new Set<string>();
 function visit(id:string,depth=0){if(imports.has(id)||done.has(id))return;if(depth>128||active.has(id))throw Error('Cyclic or excessive prerequisite chain');active.add(id);for(const parent of byId.get(id)!.groups.prerequisite.flatMap(g=>g.ids))visit(parent,depth+1);active.delete(id);done.add(id);}
 for(const id of byId.keys())visit(id);
 return {nodes:byId,imports};
}
export function focusRelationSlots(raw:string,treeId:string,id:string,candidates:ExternalCandidates=[]){
 const {nodes,imports}=inspect(raw,treeId,candidates),selected=nodes.get(id);if(!selected)throw Error('Missing selected focus');
 return {targets:[...nodes.keys(),...imports].filter(x=>x!==id),slots:(['prerequisite','mutually_exclusive'] as const).flatMap(kind=>selected.groups[kind].flatMap((g,group)=>g.ids.map((target,index)=>({kind,group,index,target}))))};
}
// Replace a single existing reference, preserving OR alternatives, AND groups, comments and all other text.
export function previewFocusRelation(raw:string,treeId:string,id:string,kind:FocusRelationKind,group:number,index:number,target:string,candidates:ExternalCandidates=[]){
 const {nodes,imports}=inspect(raw,treeId,candidates);if((!nodes.has(target)&&!imports.has(target)&&!(candidates==='provisional'&&imports.size&&symbol.test(target)))||target===id||!Number.isInteger(group)||!Number.isInteger(index)||!['prerequisite','mutually_exclusive'].includes(kind))throw Error('Invalid relation target');
 const row=nodes.get(id)?.groups[kind][group]?.refs[index];if(!row)throw Error('Missing relation slot');
 const next=raw.slice(0,row.valueStart)+target+raw.slice(row.valueEnd);inspect(next,treeId,candidates);return next;
}

export function structuralFocusRelation(raw:string,treeId:string,id:string,kind:FocusRelationKind,target:string,operation:string,candidates:ExternalCandidates=[]){
 const {nodes,imports}=inspect(raw,treeId,candidates),selected=nodes.get(id);if(!selected||(!nodes.has(target)&&!imports.has(target)&&!(candidates==='provisional'&&imports.size&&symbol.test(target)))||target===id||!['prerequisite','mutually_exclusive'].includes(kind))throw Error('Invalid local focus relation');
 const root=tree(raw,treeId),focus=root.body.filter(n=>n.key==='focus').find(n=>value(raw,exact(block(raw,n),'id'))===id)!;
 const groups=block(raw,focus).filter(n=>n.key===kind),hits=selected.groups[kind].flatMap((g,gi)=>g.ids.flatMap((v,ri)=>v===target?[{gi,ri}]:[]));
 let next:string;
 if(operation==='add'){
  if(hits.length||focus.close===null)throw Error('Relation already exists');
  next=raw.slice(0,focus.close)+' '+kind+' = { focus = '+target+' } '+raw.slice(focus.close);
 }else if(operation.startsWith('add_or:')){
  const anchor=operation.slice(7);if(kind!=='prerequisite'||!symbol.test(anchor)||hits.length)throw Error('Invalid or duplicate alternative prerequisite');
  const matches=selected.groups.prerequisite.flatMap((g,i)=>g.ids.includes(anchor)?[i]:[]);
  if(matches.length!==1)throw Error('Unique existing prerequisite group required');
  const group=groups[matches[0]];if(group.close===null)throw Error('Missing prerequisite group end');
  next=raw.slice(0,group.close)+' focus = '+target+' '+raw.slice(group.close);
 }else if(operation==='remove'){
  if(hits.length!==1)throw Error('Unique relation target required');
  const {gi,ri}=hits[0],group=selected.groups[kind][gi],node=group.refs.length===1?groups[gi]:group.refs[ri];
  if(raw.slice(node.start,node.end).includes('#'))throw Error('Cannot remove a relation containing comments');
  next=raw.slice(0,node.start)+raw.slice(node.end);
 }else throw Error('Unsupported relation operation');
 inspect(next,treeId,candidates);return next;
}
