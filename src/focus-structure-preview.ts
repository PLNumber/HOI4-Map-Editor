// Structural focus source-span previews. Removal is preview-only until complete
// external-reference checks and native deletion replay exist.
import {parseScript,type ScriptNode} from './script-document.ts';
import {focusLayout,FOCUS_NODE_LIMIT} from './focus-layout.ts';
import {focusRelationSlots} from './focus-relations.ts';

const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
const sprite=/^GFX_[A-Za-z0-9_]{1,120}$/;
type Point={x:number;y:number};
function block(raw:string,n:ScriptNode){
 if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{'||n.close===null)throw Error('Expected plain focus block');
 return n.children;
}
function exact(nodes:readonly ScriptNode[],key:string){
 const hits=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());
 if(hits.length!==1||hits[0].key!==key||hits[0].operator!=='=')throw Error('Unique exact focus field required: '+key);
 return hits[0];
}
function literal(raw:string,n:ScriptNode){
 if(n.children||n.operator!=='=')throw Error('Expected literal focus field');
 return raw.slice(n.valueStart,n.valueEnd);
}
function identity(raw:string,n:ScriptNode){
 const id=literal(raw,exact(block(raw,n),'id'));
 if(!symbol.test(id))throw Error('Unsupported focus ID');
 return id;
}
function inspect(raw:string,treeId:string){
 const roots=parseScript(raw);
 const trees=roots.filter(n=>n.key?.toLowerCase()==='focus_tree').map(n=>{
  if(n.key!=='focus_tree')throw Error('Unsupported focus tree');
  return {node:n,id:identity(raw,n)};
 });
 const matched=trees.filter(t=>t.id.toLowerCase()===treeId.toLowerCase());
 if(matched.length!==1||matched[0].id!==treeId)throw Error('Unique exact focus tree required');
 const root=matched[0].node,children=block(raw,root);
 const nodes=new Map<string,ScriptNode>(),folded=new Set<string>();
 for(const n of children.filter(n=>n.key?.toLowerCase()==='focus')){
  if(n.key!=='focus')throw Error('Unsupported focus definition');
  const id=identity(raw,n);
  if(folded.has(id.toLowerCase()))throw Error('Duplicate focus ID');
  folded.add(id.toLowerCase());nodes.set(id,n);
  for(const k of ['x','y'])literal(raw,exact(block(raw,n),k));
  if(block(raw,n).some(f=>f.key?.toLowerCase()==='relative_position_id'))literal(raw,exact(block(raw,n),'relative_position_id'));
 }
 if(!nodes.size||nodes.size>FOCUS_NODE_LIMIT)throw Error('Unsupported focus tree size');
 const layout=focusLayout(raw.slice(root.start,root.end));
 if(layout.nodes.length!==nodes.size||layout.positions.size!==nodes.size||layout.nodes.some(n=>n.issues.length))throw Error('Complete non-overlapping focus layout required');
 // The existing relation validator checks all local nodes, not just this ID.
 focusRelationSlots(raw,treeId,nodes.keys().next().value!);
 return {root,nodes};
}
function checkPoint(p:Point){
 if(!Number.isSafeInteger(p.x)||!Number.isSafeInteger(p.y)||Math.abs(p.x)>10000||Math.abs(p.y)>10000)throw Error('Invalid focus coordinates');
}
function checkNewId(raw:string,id:string,knownIds:readonly string[]){
 if(!symbol.test(id))throw Error('Invalid focus ID');
 const folded=id.toLowerCase();
 if(knownIds.some(s=>s.toLowerCase()===folded))throw Error('Focus ID already exists');
 // Check every regular/shared/joint focus definition in the supplied file.
 for(const n of parseScript(raw)){
  const key=n.key?.toLowerCase();
  const defs=key==='focus_tree'?block(raw,n).filter(f=>f.key?.toLowerCase()==='focus'):key==='shared_focus'||key==='joint_focus'?[n]:[];
  if(defs.some(d=>identity(raw,d).toLowerCase()===folded))throw Error('Focus ID already exists');
 }
}
function insert(raw:string,root:ScriptNode,text:string){
 const nl=raw.includes('\r\n')?'\r\n':'\n';
 return raw.slice(0,root.close!)+nl+'\t'+text+nl+raw.slice(root.close!);
}
function references(text:string,id:string){
 const escaped=id.replace(/[.*+?^$\x7b\x7d()|[\]\\]/g,'\\$&');
 return new RegExp('(^|[^A-Za-z0-9_.:-])'+escaped+'(?=$|[^A-Za-z0-9_.:-])','i').test(text);
}
export function previewCreateFocus(raw:string,treeId:string,id:string,position:Point,icon:string,cost:string,knownIds:readonly string[]=[]){
 const {root}=inspect(raw,treeId);checkNewId(raw,id,knownIds);checkPoint(position);
 if(!sprite.test(icon)||!/^[+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(cost)||!Number.isFinite(Number(cost))||Number(cost)<=0||Number(cost)>10000||cost.length>32)throw Error('Invalid focus icon or cost');
 const next=insert(raw,root,'focus = { id = '+id+' icon = '+icon+' x = '+position.x+' y = '+position.y+' cost = '+cost+' completion_reward = { } }');
 inspect(next,treeId);return next;
}
export function previewDuplicateFocus(raw:string,treeId:string,sourceId:string,id:string,position:Point,knownIds:readonly string[]=[]){
 const {root,nodes}=inspect(raw,treeId),source=nodes.get(sourceId);if(!source)throw Error('Missing exact source focus');
 checkNewId(raw,id,knownIds);checkPoint(position);
 const fields=block(raw,source);
 if(fields.some(f=>f.key?.toLowerCase()==='relative_position_id'))throw Error('Relative source focus requires explicit migration');
 const idField=exact(fields,'id');
 // Never silently retarget references in a copied script, even in comments.
 const remainder=raw.slice(source.start,idField.valueStart)+raw.slice(idField.valueEnd,source.end);
 if(references(remainder,sourceId))throw Error('Source focus contains a self reference');
 const edits=[{node:idField,value:id},{node:exact(fields,'x'),value:String(position.x)},{node:exact(fields,'y'),value:String(position.y)}];
 let copy=raw.slice(source.start,source.end);
 for(const {node,value} of edits.sort((a,b)=>b.node.valueStart-a.node.valueStart))copy=copy.slice(0,node.valueStart-source.start)+value+copy.slice(node.valueEnd-source.start);
 const next=insert(raw,root,copy);inspect(next,treeId);return next;
}
// Local preview only: the caller must supply all other relevant source texts
// for a useful external-reference scan. Dynamic references remain unsupported.
export function previewRemoveFocus(raw:string,treeId:string,id:string,otherSources:readonly string[]=[]){
 const {nodes}=inspect(raw,treeId),node=nodes.get(id);if(!node)throw Error('Missing exact focus');
 if(nodes.size===1)throw Error('Cannot remove last focus');
 const next=raw.slice(0,node.start)+raw.slice(node.end);
 if(raw.slice(node.start,node.end).includes('#'))throw Error('Cannot remove focus containing comments');
 if([next,...otherSources].some(s=>references(s,id)))throw Error('Focus is still referenced');
 inspect(next,treeId);return next;
}

// Creation and duplication use this exact literal icon slot for sprite dependency tracking.
export function structuralFocusIcon(raw:string,treeId:string,id:string){
 const {nodes}=inspect(raw,treeId),node=nodes.get(id);if(!node)throw Error('Missing exact focus');
 const icon=literal(raw,exact(block(raw,node),'icon'));
 if(!sprite.test(icon))throw Error('Structural authoring requires a literal focus sprite');
 return icon;
}
