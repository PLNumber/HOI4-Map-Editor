// Partial results are for browsing only. A skipped file could conceal a duplicate ID.
export type CatalogSource={path:string;raw:string};
export type CatalogScan<T>={value:T;diagnostics:string[];complete:boolean};
export function scanSourceCatalog<T>(sources:readonly CatalogSource[],parse:(raws:readonly string[])=>T):CatalogScan<T>{
 const accepted:string[]=[],diagnostics:string[]=[];
 for(const source of sources){try{parse([source.raw]);accepted.push(source.raw);}catch(error){diagnostics.push(source.path+': '+String(error));}}
 // Recompute across all accepted sources, rather than merging locally deduplicated IDs.
 const value=parse(accepted);
 return {value,diagnostics,complete:sources.length>0&&diagnostics.length===0};
}

// Read errors are not empty files. Keep the exact path and retain successful reads.
// Hard resource limits are not recoverable partial scans.
export async function readCatalogSources(paths:readonly string[],read:(path:string)=>Promise<string>,maxBytes:number,active:()=>boolean=()=>true):Promise<CatalogScan<CatalogSource[]>>{
 const value:CatalogSource[]=[],diagnostics:string[]=[];let bytes=0;
 if(new Set(paths.map(p=>p.toLowerCase())).size!==paths.length)throw Error('Ambiguous catalog source paths');
 for(const path of paths){
  if(!active())throw Error('Catalog read cancelled');
  let raw:string;try{raw=await read(path);}catch(error){diagnostics.push(path+': '+String(error));continue;}
  if(!active())throw Error('Catalog read cancelled');
  bytes+=raw.length*2;if(bytes>maxBytes)throw Error('Catalog source size exceeds limit');
  value.push({path,raw});
 }
 return {value,diagnostics,complete:paths.length>0&&diagnostics.length===0};
}
export function scanCatalogRecords<T>(sources:readonly CatalogSource[],parse:(source:CatalogSource)=>readonly T[]):CatalogScan<T[]>{
 const value:T[]=[],diagnostics:string[]=[];
 for(const source of sources){try{value.push(...parse(source));}catch(error){diagnostics.push(source.path+': '+String(error));}}
 // Preserve duplicates for the domain's collision validation.
 return {value,diagnostics,complete:sources.length>0&&diagnostics.length===0};
}
export function combineCatalogScan<T>(read:CatalogScan<unknown>,parsed:CatalogScan<T>):CatalogScan<T>{
 return {value:parsed.value,diagnostics:[...read.diagnostics,...parsed.diagnostics],complete:read.complete&&parsed.complete};
}
