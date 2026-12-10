// Descriptor declarations are evidence, not resolved engine dependencies.
import {parseScript,type ScriptNode} from './script-document.ts';
export type DescriptorDeclaration={key:string|null;raw:string;start:number;end:number};
export type ModDescriptor={raw:string;name:string|null;version:string|null;supportedVersion:string|null;remoteId:string|null;declaredPath:string|null;archive:string|null;replacePaths:string[];dependencies:string[];tags:string[];declarations:DescriptorDeclaration[];diagnostics:string[];complete:boolean};
function literal(raw:string,node:ScriptNode):string|null{
 if(node.children!==null)return null;
 const v=raw.slice(node.valueStart,node.valueEnd);
 // Preserve escaped/complex values verbatim in declarations until their semantics are researched.
 return /^"[^"\\]*"$/.test(v)?v.slice(1,-1):/^[^\s"{}\\]+$/.test(v)?v:null;
}
export function inspectModDescriptor(raw:string):ModDescriptor{
 const out:ModDescriptor={raw,name:null,version:null,supportedVersion:null,remoteId:null,declaredPath:null,archive:null,replacePaths:[],dependencies:[],tags:[],declarations:[],diagnostics:[],complete:false};
 let nodes:ScriptNode[];
 try{nodes=parseScript(raw);}catch(error){out.diagnostics.push(String(error));return out;}
 const scalar={name:'name',version:'version',supported_version:'supportedVersion',remote_file_id:'remoteId',path:'declaredPath',archive:'archive'} as const;
 const seen=new Set<string>();
 for(const node of nodes){
  const key=node.key;
  out.declarations.push({key,raw:raw.slice(node.start,node.end),start:node.start,end:node.end});
  if(!key||node.operator!=='='){out.diagnostics.push('Unclassified descriptor entry at '+node.start);continue;}
  if(Object.prototype.hasOwnProperty.call(scalar,key)){
   const prop=scalar[key as keyof typeof scalar];
   if(seen.has(key)){out[prop]=null;out.diagnostics.push('Repeated scalar: '+key);continue;}
   seen.add(key);const v=literal(raw,node);out[prop]=v;
   if(v===null)out.diagnostics.push('Unsupported scalar: '+key);
  }else if(key==='replace_path'){
   const v=literal(raw,node);if(v===null)out.diagnostics.push('Unsupported replace_path');else out.replacePaths.push(v);
  }else if(key==='dependencies'||key==='tags'){
   if(!node.children||raw[node.valueStart]!=='{'){out.diagnostics.push('Unsupported list: '+key);continue;}
   for(const item of node.children){
    const v=item.key===null?literal(raw,item):null;
    if(v===null)out.diagnostics.push('Unsupported list item: '+key);else out[key].push(v);
   }
  }
 }
 out.complete=out.diagnostics.length===0;return out;
}
export function dependencyCandidates(descriptor:ModDescriptor,available:readonly {id:string;descriptor:ModDescriptor}[]){
 return descriptor.dependencies.map(name=>({name,candidates:available.filter(item=>item.descriptor.complete&&item.descriptor.name===name).map(item=>item.id)}));
}
