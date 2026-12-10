// Explicit two-root hypothetical file overlay, NOT game or launcher load resolution.
import {nativePath} from './project-files.ts';
import {inspectModDescriptor} from './mod-descriptor.ts';
import type {MapPhysicalEntry} from './map-source-settings.ts';
export type MapLayerStatus='vanilla-only'|'mod-only'|'override-candidate'|'masked'|'ambiguous';
export type MapLayerRow={path:string;vanilla:MapPhysicalEntry[];mod:MapPhysicalEntry[];status:MapLayerStatus;mask:string[]};
export type MapLayerComparison={rows:MapLayerRow[];diagnostics:string[];dependencies:string[];replacePaths:string[];complete:boolean};
function relevant(path:string){return /^(map\/|common\/terrain\/|history\/states\/)/i.test(path);}
export function compareMapLayers(vanilla:readonly MapPhysicalEntry[],mod:readonly MapPhysicalEntry[],descriptorRaw:string|undefined,warnings:readonly string[]=[]):MapLayerComparison{
 const diagnostics=[...warnings],descriptor=descriptorRaw===undefined?undefined:inspectModDescriptor(descriptorRaw),masks:string[]=[];
 if(!descriptor)diagnostics.push('Missing physical descriptor.mod; replacement declarations unknown');
 else{
  diagnostics.push(...descriptor.diagnostics);
  if(descriptor.dependencies.length)diagnostics.push('Unresolved declared dependencies: '+descriptor.dependencies.join(', '));
  if(descriptor.archive!==null)diagnostics.push('Archive contents not resolved');
  for(const path of descriptor.replacePaths){try{masks.push(nativePath(path));}catch(e){diagnostics.push('Unsupported replace_path: '+path);}}
 }
 const byKey=new Map<string,{vanilla:MapPhysicalEntry[];mod:MapPhysicalEntry[]}>();
 for(const [layer,entries] of [['vanilla',vanilla],['mod',mod]] as const){
  for(const entry of entries){if(!relevant(entry.path))continue;
   let path:string;try{path=nativePath(entry.path);if(!Number.isSafeInteger(entry.bytes)||entry.bytes<0)throw Error('Invalid size');}catch(e){diagnostics.push(layer+': '+String(e));continue;}
   const key=path.toLowerCase(),row=byKey.get(key)??{vanilla:[],mod:[]};row[layer].push(entry);byKey.set(key,row);
  }
 }
 const rows:MapLayerRow[]=[];
 for(const [key,p] of byKey){
  const path=p.mod[0]?.path??p.vanilla[0].path;
  const mask=masks.filter(m=>key.startsWith(m.toLowerCase()+'/'));
  const collision=p.mod.length>1||p.vanilla.length>1||(p.mod.length===1&&p.vanilla.length===1&&p.mod[0].path!==p.vanilla[0].path);
  const status:MapLayerStatus=collision?'ambiguous':p.mod.length?(p.vanilla.length?'override-candidate':'mod-only'):mask.length?'masked':'vanilla-only';
  if(collision)diagnostics.push('Case-colliding physical path: '+path);
  rows.push({path,...p,status,mask});
 }
 rows.sort((a,b)=>a.path.localeCompare(b.path));
 return {rows,diagnostics,dependencies:descriptor?.dependencies??[],replacePaths:masks,complete:!!descriptor&&descriptor.complete&&diagnostics.length===0};
}
// A candidate only under the explicit vanilla -> selected mod model. Do not
// synthesize a file for absent, masked, or ambiguous paths.
export function candidateMapFile(plan:MapLayerComparison,path:string):{layer:'vanilla'|'mod';file:MapPhysicalEntry}|undefined{
 if(!plan.complete)return undefined;
 const row=plan.rows.find(r=>r.path.toLowerCase()===nativePath(path).toLowerCase());
 if(!row||row.path!==path||row.status==='masked'||row.status==='ambiguous')return undefined;
 return row.mod.length?{layer:'mod',file:row.mod[0]}:{layer:'vanilla',file:row.vanilla[0]};
}
