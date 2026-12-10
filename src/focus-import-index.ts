import {parseScript} from './script-document.ts';
import type {FocusTreeRecord} from './focus-country-catalog.ts';
export type FocusImportKind='shared'|'joint';
type Definition={record:FocusTreeRecord;id:string};
export type FocusImport={kind:FocusImportKind;id:string;status:'resolved'|'missing'|'ambiguous'|'wrong_kind'|'unsupported';definition?:FocusTreeRecord};
const literal=/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u;
// Index all definition identities, including ordinary nodes, to avoid false unique imports.
export function focusImportIndex(records:readonly FocusTreeRecord[]){
 const definitions=new Map<string,Definition[]>();
 for(const record of records)if(record.kind!=='continuous')for(const id of record.focusIds){
  const key=id.toLowerCase(),list=definitions.get(key)??[];
  list.push({record,id});definitions.set(key,list);
 }
 return definitions;
}
// Explicit direct imports only. No speculative closure, offset or trigger evaluation.
export function focusDirectImports(raw:string,index:ReturnType<typeof focusImportIndex>):FocusImport[]{
 const roots=parseScript(raw),root=roots[0];
 if(roots.length!==1||root?.key!=='focus_tree'||root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Expected one focus tree');
 const rows:FocusImport[]=[];
 for(const n of root.children){
  const key=n.key?.toLowerCase();if(key!=='shared_focus'&&key!=='joint_focus')continue;
  const kind:FocusImportKind=key==='shared_focus'?'shared':'joint';
  const id=raw.slice(n.valueStart,n.valueEnd);
  if(n.key!==key||n.operator!=='='||n.children||!literal.test(id)){rows.push({kind,id,status:'unsupported'});continue;}
  const matches=index.get(id.toLowerCase())??[];
  if(!matches.length){rows.push({kind,id,status:'missing'});continue;}
  if(matches.length!==1||matches[0].id!==id||matches[0].record.issues.length){rows.push({kind,id,status:'ambiguous'});continue;}
  const record=matches[0].record;
  // Vanilla shared_focus imports can point at joint_focus definitions.
  if(record.kind==='tree'||kind==='joint'&&record.kind!=='joint'){rows.push({kind,id,status:'wrong_kind'});continue;}
  rows.push({kind,id,status:'resolved',definition:record});
 }
 const counts=new Map<string,number>();for(const row of rows){const key=row.id.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 return rows.map(row=>counts.get(row.id.toLowerCase())!>1&&row.status==='resolved'?{kind:row.kind,id:row.id,status:'ambiguous'}:row);
}
