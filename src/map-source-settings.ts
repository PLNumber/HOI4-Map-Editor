// Physical source evidence only; no engine precedence, defaults or file writes.
import {parseScript} from './script-document.ts';
import {nativePath} from './project-files.ts';
export type MapPhysicalEntry={path:string;bytes:number;text:boolean};
const fileKeys=new Set(['definitions','provinces','positions','terrain','rivers','heightmap','tree_definition','continent','adjacency_rules','adjacencies','climate','ambient_object','seasons']);
export function mapSourceEntries(files:readonly MapPhysicalEntry[]):MapPhysicalEntry[]{
 return files.filter(f=>/^(map\/|common\/terrain\/)/i.test(f.path)).sort((a,b)=>a.path.localeCompare(b.path));
}
export type MapSourceReference={key:string;value:string;path?:string;status:'present'|'missing'|'ambiguous'|'unsupported'};
export function mapConfigReferences(raw:string,files:readonly MapPhysicalEntry[]):MapSourceReference[]{
 const nodes=parseScript(raw),out:MapSourceReference[]=[];
 for(const n of nodes){
  if(!n.key||!fileKeys.has(n.key))continue;
  const value=raw.slice(n.valueStart,n.valueEnd),row:MapSourceReference={key:n.key,value,status:'unsupported'};
  if(nodes.filter(x=>x.key===n.key).length!==1){row.status='ambiguous';out.push(row);continue;}
  // Only a simple filename under map/ is resolved; no guessed paths or layer fallback.
  const name=/^"([^"\\/]+)"$/.exec(value)?.[1]??(/^[A-Za-z0-9_.-]+$/.test(value)?value:undefined);
  if(n.operator==='='&&!n.children&&name){
   try{row.path=nativePath('map/'+name);const candidates=files.filter(f=>f.path.toLowerCase()===row.path!.toLowerCase());row.status=candidates.length>1?'ambiguous':candidates.some(f=>f.path===row.path)?'present':'missing';}catch{/* unsupported */}
  }
  out.push(row);
 }
 return out;
}
export function orderedContinents(raw:string):string[]{
 const roots=parseScript(raw),matches=roots.filter(n=>n.key==='continents');
 if(matches.length!==1||matches[0].operator!=='='||!matches[0].children||raw[matches[0].valueStart]!=='{')throw Error('Expected one continents block');
 const names=matches[0].children.map(n=>{const value=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!/^[A-Za-z0-9_.-]+$/.test(value))throw Error('Unsupported continent value');return value;});
 if(new Set(names.map(x=>x.toLowerCase())).size!==names.length)throw Error('Ambiguous continent names');
 return names;
}
