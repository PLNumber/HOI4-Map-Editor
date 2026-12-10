// Read-only native script evidence. No trigger/effect evaluation, merging or authoring.
import {parseScript,type ScriptNode} from './script-document.ts';
import {nativePath} from './project-files.ts';
export type SharedScriptDomain='scripted_effects'|'scripted_triggers'|'dynamic_modifiers'|'on_actions';
export type SharedScriptSource={layerId:string;path:string;raw:string};
export type SharedScriptRecord={domain:SharedScriptDomain;layerId:string;path:string;id:string;start:number;end:number;raw:string;fields:readonly ScriptNode[]};
const domains=new Set<string>(['scripted_effects','scripted_triggers','dynamic_modifiers','on_actions']);
export function sharedScriptDomain(path:string):SharedScriptDomain|undefined{
 const parts=nativePath(path).split('/');
 return parts.length>=3&&parts[0]==='common'&&domains.has(parts[1])&&parts[parts.length-1].toLowerCase().endsWith('.txt')?parts[1] as SharedScriptDomain:undefined;
}
export function scanSharedScripts(sources:readonly SharedScriptSource[]){
 const records:SharedScriptRecord[]=[],diagnostics:string[]=[];
 let recognizedFiles=0;
 const sourceKeys=new Set<string>();
 for(const source of sources){
  const where=source.layerId+':'+source.path;
  try{
   const domain=sharedScriptDomain(source.path);
   if(!domain)continue;
   recognizedFiles++;
   if(!source.layerId.trim())throw Error('Missing source layer');
   const key=JSON.stringify([source.layerId,source.path.toLowerCase()]);
   if(sourceKeys.has(key))diagnostics.push(where+': duplicate physical source');
   sourceKeys.add(key);
   const nodes=parseScript(source.raw);
   const collect=(items:readonly ScriptNode[])=>{
    for(const n of items){
     if(n.key===null||n.operator!=='='||!n.children||source.raw[n.valueStart]!=='{'){
      diagnostics.push(where+': unclassified record at '+n.start);continue;
     }
     records.push({domain,layerId:source.layerId,path:source.path,id:n.key,start:n.start,end:n.end,raw:source.raw.slice(n.start,n.end),fields:n.children});
    }
   };
   if(domain==='on_actions'){
    for(const n of nodes){
     if(n.key==='on_actions'&&n.operator==='='&&n.children&&source.raw[n.valueStart]==='{')collect(n.children);
     else diagnostics.push(where+': unclassified on_actions root at '+n.start);
    }
   }else{
    // File-level constants are retained in the source, not mistaken for definitions.
    collect(nodes.filter(n=>!(n.key?.startsWith('@')&&n.operator==='='&&n.children===null)));
   }
  }catch(error){diagnostics.push(where+': '+String(error));}
 }
 const index=new Map<string,SharedScriptRecord[]>();
 for(const record of records){
  const key=JSON.stringify([record.domain,record.id]);
  const group=index.get(key)??[];group.push(record);index.set(key,group);
 }
 // Repeated on_action hooks and competing definitions are evidence, not merged values.
 return {records,diagnostics,recognizedFiles,complete:recognizedFiles>0&&diagnostics.length===0,
  candidates(domain:SharedScriptDomain,id:string):readonly SharedScriptRecord[]{return [...(index.get(JSON.stringify([domain,id]))??[])];}};
}
