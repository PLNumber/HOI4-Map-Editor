import {parseScript,type ScriptNode} from './script-document.ts';
import {scanSourceCatalog,type CatalogSource,type CatalogScan} from './source-catalog-scan.ts';
export function focusDefinitionIds(raws:readonly string[]):string[]{return focusIds(raws,false);}
function focusIds(raws:readonly string[],sourceRead:boolean):string[]{
 const counts=new Map<string,{id:string,count:number}>();
 function add(raw:string,node:ScriptNode){if(node.operator!=='='||!node.children||raw[node.valueStart]!=='{')throw Error('Unsupported focus definition');const ids=node.children.filter(n=>n.key==='id');if(ids.length!==1||ids[0].operator!=='='||ids[0].children)throw Error('Missing or ambiguous focus ID');const id=raw.slice(ids[0].valueStart,ids[0].valueEnd);if(!(sourceRead?/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u:/^[A-Za-z][A-Za-z0-9_]{0,127}$/).test(id))throw Error('Unsupported focus ID');const key=id.toLowerCase(),old=counts.get(key);counts.set(key,{id,count:(old?.count??0)+1});}
 for(const raw of raws)for(const root of parseScript(raw)){
  if(root.key==='focus_tree'){if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported focus tree');for(const node of root.children)if(node.key==='focus')add(raw,node);}
  else if(root.key==='shared_focus'||root.key==='joint_focus')add(raw,root);
 }
 return [...counts.values()].filter(x=>x.count===1).map(x=>x.id).sort();
}

// Broader source IDs can be browsed, but cannot bypass the existing native authoring grammar.
export function scanFocusCatalog(sources:readonly CatalogSource[]):CatalogScan<string[]>{
 const scan=scanSourceCatalog(sources,raws=>focusIds(raws,true));
 for(const source of sources){try{focusIds([source.raw],false);}catch(error){const prefix=source.path+': ';if(!scan.diagnostics.some(d=>d.startsWith(prefix)))scan.diagnostics.push(prefix+'Authoring validation: '+String(error));}}
 return {...scan,complete:scan.complete&&scan.diagnostics.length===0};
}
