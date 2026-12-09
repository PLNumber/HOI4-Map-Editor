import {focusDirectImports,focusImportIndex} from './focus-import-index.ts';
import {focusLayout,focusLayoutNodes,FOCUS_NODE_LIMIT,type FocusImportedSource,type FocusOffsetAssumptions} from './focus-layout.ts';
import type {FocusTreeRecord} from './focus-country-catalog.ts';
// Static, directed prerequisite reachability from explicit roots only.
// This is a candidate source view, not evaluation of allow_branch or game state.
export function focusExpandedLayout(raw:string,records:readonly FocusTreeRecord[],assumptions:FocusOffsetAssumptions=new Map(),constants:ReadonlyMap<string,string>=new Map()){
 const index=focusImportIndex(records),direct=focusDirectImports(raw,index);
 const local=focusLayoutNodes(raw,constants);if(local.length>FOCUS_NODE_LIMIT)throw Error('Expanded focus preview exceeds '+FOCUS_NODE_LIMIT+' nodes');const localIds=new Set(local.map(n=>n.id.toLowerCase()));
 const candidates=new Map<string,{record:FocusTreeRecord;parents:string[]}>();
 const diagnostics:string[]=[];
 for(const record of records){
  if(record.kind==='tree')continue;
  const matches=index.get(record.id.toLowerCase());
  if(matches?.length!==1||matches[0].id!==record.id||record.issues.length||localIds.has(record.id.toLowerCase()))continue;
  const nodes=focusLayoutNodes(record.raw,record.constants);
  if(nodes.length!==1||nodes[0].id!==record.id){diagnostics.push('Unsupported definition: '+record.id);continue;}
  candidates.set(record.id,{record,parents:nodes[0].prerequisites.flat()});
 }
 const children=new Map<string,string[]>();
 for(const [id,{parents}] of candidates)for(const parent of new Set(parents)){const rows=children.get(parent)??[];rows.push(id);children.set(parent,rows);}
 const included=new Map<string,FocusImportedSource>(),queue:string[]=[];
 function add(id:string,root:string){if(included.has(id))return;const item=candidates.get(id);if(!item||item.record.kind==='tree')return;
  if(local.length+included.size>=FOCUS_NODE_LIMIT)throw Error('Expanded focus preview exceeds '+FOCUS_NODE_LIMIT+' nodes');
  included.set(id,{path:item.record.path,kind:item.record.kind,root});queue.push(id);
 }
 for(const row of direct){
  if(row.status==='resolved'&&row.definition&&candidates.has(row.id))add(row.id,row.id);
  else diagnostics.push(row.id+': '+(row.status==='resolved'?'ambiguous':row.status));
 }
 for(let i=0;i<queue.length;i++){
  const parent=queue[i],source=included.get(parent)!;
  for(const id of children.get(parent)??[]){
   // Vanilla has prerequisite edges in both definition kinds. Preserve actual kind
   // and show potential closure without claiming runtime membership.
   add(id,source.root);
  }
 }
 const layout=focusLayout(raw,[...included].map(([id,source])=>({raw:candidates.get(id)!.record.raw,constants:candidates.get(id)!.record.constants,source})),assumptions,constants);
 const exact=new Set(layout.nodes.map(n=>n.id));
 // Reachability is a potential closure, not proof of membership. Flag imported
 // nodes whose AND/OR groups have no available identity in the candidate view.
 for(const node of layout.nodes)if(node.imported){for(const [i,group] of node.prerequisites.entries())if(!group.length||!group.some(id=>exact.has(id)))diagnostics.push(node.id+' → prerequisite group '+(i+1)+' (no member in potential closure)');}
 for(const node of layout.nodes){
  for(const ref of new Set([...node.prerequisites.flat(),...node.exclusive.flat(),...(node.relative?[node.relative]:[])])){
   if(!exact.has(ref))diagnostics.push(node.id+' → '+ref+' (outside preview)');
  }
 }
 return {layout,diagnostics:[...new Set(diagnostics)],imported:included.size};
}
