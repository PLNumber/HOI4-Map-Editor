// Physical categories and graphical palette mappings are distinct native records.
import {parseScript,type ScriptNode} from './script-document.ts';
import type {CatalogSource} from './source-catalog-scan.ts';
export type TerrainRecord={kind:'category'|'palette';id:string;path:string;raw:string;offset:number;color?:string;indices?:number[];type?:string};
export type TerrainCatalog={records:TerrainRecord[];diagnostics:string[];complete:boolean};
function direct(nodes:ScriptNode[],key:string){const rows=nodes.filter(n=>n.key===key);if(rows.length!==1||rows[0].operator!=='=')return undefined;return rows[0];}
function integers(raw:string,node:ScriptNode|undefined){if(!node?.children||raw[node.valueStart]!=='{')return undefined;const values=node.children.map(n=>n.key===null&&!n.children&&/^\d+$/.test(raw.slice(n.valueStart,n.valueEnd))?Number(raw.slice(n.valueStart,n.valueEnd)):NaN);return values.length&&values.every(x=>Number.isInteger(x)&&x>=0&&x<=255)?values:undefined;}
export function terrainCatalog(sources:readonly CatalogSource[]):TerrainCatalog{
 const records:TerrainRecord[]=[],diagnostics:string[]=[];
 for(const s of sources){try{
  for(const root of parseScript(s.raw)){if(root.key!=='categories'&&root.key!=='terrain')continue;
   if(root.operator!=='='||!root.children||s.raw[root.valueStart]!=='{'){diagnostics.push(s.path+': unsupported '+root.key);continue;}
   for(const n of root.children){
    if(!n.key||n.operator!=='='||!n.children||s.raw[n.valueStart]!=='{'){diagnostics.push(s.path+': unsupported '+root.key+' entry at '+n.start);continue;}
    const row:TerrainRecord={kind:root.key==='categories'?'category':'palette',id:n.key,path:s.path,raw:s.raw.slice(n.start,n.end),offset:n.start};
    const colors=integers(s.raw,direct(n.children,'color'));
    if(row.kind==='category'&&colors?.length===3)row.color='#'+colors.map(x=>x.toString(16).padStart(2,'0')).join('');
    if(row.kind==='palette'){
     row.indices=colors;const t=direct(n.children,'type');if(t&&!t.children)row.type=s.raw.slice(t.valueStart,t.valueEnd);
    }
    records.push(row);
   }
  }
 }catch(e){diagnostics.push(s.path+': '+String(e));}}
 const categories=new Map<string,number>(),indices=new Map<number,number>();
 for(const r of records){if(r.kind==='category'){const key=r.id.toLowerCase();categories.set(key,(categories.get(key)??0)+1);}else for(const i of new Set(r.indices??[]))indices.set(i,(indices.get(i)??0)+1);}
 for(const [id,count] of categories)if(count>1)diagnostics.push('Ambiguous terrain category: '+id+' ('+count+')');
 for(const [id,count] of indices)if(count>1)diagnostics.push('Ambiguous graphical palette index: '+id+' ('+count+')');
 return {records,diagnostics,complete:sources.length>0&&diagnostics.length===0};
}
export function terrainCandidates(catalog:TerrainCatalog,id:string):TerrainRecord[]{return catalog.records.filter(r=>r.kind==='category'&&r.id.toLowerCase()===id.toLowerCase());}
export function terrainColor(catalog:TerrainCatalog,id:string):string|undefined{const candidates=terrainCandidates(catalog,id);return candidates.length===1&&candidates[0].id===id?candidates[0].color:undefined;}
export function continentName(names:readonly string[],id:string):string|undefined{if(!/^[1-9]\d*$/.test(id))return undefined;const n=Number(id);return Number.isSafeInteger(n)?names[n-1]:undefined;}
