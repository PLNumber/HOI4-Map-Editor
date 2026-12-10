// Physical file inventory, not an effective game load order or overlay.
import {nativePath} from './project-files.ts';
export type PhysicalFile={path:string;bytes:number};
export type PhysicalLayer={id:string;kind:'vanilla'|'reference'|'project';files:readonly PhysicalFile[]};
export type PhysicalRecord=Readonly<PhysicalFile & {layerId:string;kind:PhysicalLayer['kind']}>;
export function indexPhysicalSources(layers:readonly PhysicalLayer[]){
 const records:PhysicalRecord[]=[], diagnostics:string[]=[];
 const ids=new Set<string>(),byPath=new Map<string,PhysicalRecord[]>();
 for(const layer of layers){
  if(!layer.id.trim()||ids.has(layer.id))throw Error('Invalid or duplicate source layer ID');
  ids.add(layer.id);
  const seen=new Set<string>();
  for(const entry of layer.files){
   let path:string;
   try{path=nativePath(entry.path);if(!Number.isSafeInteger(entry.bytes)||entry.bytes<0)throw Error('Invalid size');}
   catch(error){diagnostics.push(layer.id+': '+entry.path+': '+String(error));continue;}
   const key=path.toLowerCase();
   if(seen.has(key))diagnostics.push(layer.id+': colliding physical path: '+path);
   seen.add(key);
   const record=Object.freeze({path,bytes:entry.bytes,layerId:layer.id,kind:layer.kind});
   records.push(record);
   const group=byPath.get(key)??[];group.push(record);byPath.set(key,group);
  }
 }
 return {records,diagnostics,complete:diagnostics.length===0,
  candidates(path:string):readonly PhysicalRecord[]{return [...(byPath.get(nativePath(path).toLowerCase())??[])];}};
}
