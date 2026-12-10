// Exact textual candidates only. No scope, runtime or effective-definition resolution.
import {parseScript,type ScriptNode} from './script-document.ts';
import type {SharedScriptDomain,SharedScriptRecord} from './shared-script-catalog.ts';
export type SharedReference={domain:SharedScriptDomain;id:string;kind:'call-key'|'modifier-field';offset:number;candidates:readonly SharedScriptRecord[]};
export function sharedReferenceCandidates(raw:string,records:readonly SharedScriptRecord[],offset=0):SharedReference[]{
 const index=new Map<string,SharedScriptRecord[]>();
 const key=(domain:SharedScriptDomain,id:string)=>JSON.stringify([domain,id]);
 for(const r of records){const k=key(r.domain,r.id),list=index.get(k)??[];list.push(r);index.set(k,list);}
 const result:SharedReference[]=[];
 function add(domain:SharedScriptDomain,id:string,kind:SharedReference['kind'],at:number,knownOnly:boolean){
  const candidates=index.get(key(domain,id))??[];
  if(candidates.length||!knownOnly)result.push({domain,id,kind,offset:offset+at,candidates});
 }
 function visit(nodes:readonly ScriptNode[]){
  for(const node of nodes){
   if(node.key&&node.operator==='='){
    for(const domain of ['scripted_effects','scripted_triggers'] as const)add(domain,node.key,'call-key',node.start,true);
    if(['add_dynamic_modifier','remove_dynamic_modifier','has_dynamic_modifier'].includes(node.key)&&node.children){
     for(const field of node.children){
      if(field.key!=='modifier'||field.operator!=='='||field.children!==null)continue;
      const value=raw.slice(field.valueStart,field.valueEnd);
      const id=/^"[^"\\]+"$/.test(value)?value.slice(1,-1):value;
      if(/^[A-Za-z0-9_.-]+$/.test(id))add('dynamic_modifiers',id,'modifier-field',field.valueStart,false);
     }
    }
   }
   if(node.children)visit(node.children);
  }
 }
 visit(parseScript(raw));
 return result;
}
// A preview may replace exactly one named block; never writes to disk.
export function previewSharedRecord(source:string,record:SharedScriptRecord,replacement:string):string{
 if(source.slice(record.start,record.end)!==record.raw)throw Error('Stale source record');
 const roots=parseScript(replacement);
 const root=roots[0];
 if(roots.length!==1||root.key!==record.id||root.operator!=='='||!root.children||replacement[root.valueStart]!=='{')throw Error('Expected one block with unchanged identity');
 if(root.start!==0||root.end!==replacement.length)throw Error('Replacement must contain exactly the selected block');
 const next=source.slice(0,record.start)+replacement+source.slice(record.end);
 parseScript(next);
 return next;
}
