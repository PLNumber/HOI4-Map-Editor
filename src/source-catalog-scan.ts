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
