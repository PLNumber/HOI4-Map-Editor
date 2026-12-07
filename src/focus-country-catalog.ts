import {parseScript,type ScriptNode} from './script-document.ts';
import {scanCatalogRecords,type CatalogSource} from './source-catalog-scan.ts';
export type FocusTreeRecord={id:string;path:string;kind:'tree'|'shared'|'joint';tags:string[];complex:boolean;focusIds:string[];raw:string;issues:string[]};
const scalar=(raw:string,n:ScriptNode|undefined)=>n&&n.operator==='='&&!n.children?raw.slice(n.valueStart,n.valueEnd):undefined;
const exact=(raw:string,nodes:ScriptNode[],key:string)=>{const hits=nodes.filter(n=>n.key===key);return hits.length===1?scalar(raw,hits[0]):undefined;};
const tagPattern=/^[A-Z0-9]{3}$/;
// Only direct positive-selection modifier tag tests are attributed. This is
// evidence of selection preference, not an evaluation of the game's triggers.
function selection(raw:string,nodes:ScriptNode[]){
 const country=nodes.filter(n=>n.key==='country');const tags=new Set<string>();let complex=false;
 if(country.length!==1||!country[0].children||country[0].operator!=='=')return {tags:[],complex:country.length>0};
 for(const n of country[0].children){
  if(n.key==='base'&&scalar(raw,n)!==undefined)continue;
  if(n.key!=='modifier'||!n.children||n.operator!=='='){complex=true;continue;}
  const value=exact(raw,n.children,'tag'),add=exact(raw,n.children,'add');
  if(value&&tagPattern.test(value)&&add&&/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/.test(add)&&Number(add)>0&&n.children.length===2){tags.add(value);}else complex=true;
 }
 return {tags:[...tags].sort(),complex};
}
export function focusCountryRecords(source:CatalogSource):FocusTreeRecord[]{
 const {path,raw}=source,records:FocusTreeRecord[]=[];
 for(const n of parseScript(raw)){
  if(!['focus_tree','shared_focus','joint_focus'].includes(n.key??''))continue;
  if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported focus root');
  const id=exact(raw,n.children,'id');if(!id||! /^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u.test(id))throw Error('Invalid focus root ID');
  const kind=n.key==='focus_tree'?'tree':n.key==='shared_focus'?'shared':'joint';
  const {tags,complex}=kind==='tree'?selection(raw,n.children):{tags:[],complex:false};
  const focusIds:string[]=[],issues:string[]=[];
  if(kind==='tree')for(const f of n.children.filter(x=>x.key==='focus')){const key=f.children&&exact(raw,f.children,'id');if(key)focusIds.push(key);else issues.push('Missing or ambiguous focus ID');}
  else focusIds.push(id);
  if(new Set(focusIds.map(s=>s.toLowerCase())).size!==focusIds.length)issues.push('Duplicate focus IDs');
  records.push({id,path,kind,tags,complex,focusIds,raw:raw.slice(n.start,n.end),issues});
 }
 return records;
}
export function scanFocusCountries(sources:readonly CatalogSource[]){
 const scan=scanCatalogRecords(sources,focusCountryRecords),counts=new Map<string,number>();
 for(const r of scan.value){const key=r.kind+'\0'+r.id.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 for(const r of scan.value)if(counts.get(r.kind+'\0'+r.id.toLowerCase())!==1)r.issues.push('Duplicate root ID');
 return scan;
}
export function focusCountryMatches(row:FocusTreeRecord,country:string){return !country||country==='shared'&&row.kind!=='tree'||country==='unresolved'&&row.kind==='tree'&&(row.complex||!row.tags.length)||row.tags.includes(country);}
