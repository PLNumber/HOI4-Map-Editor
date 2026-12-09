import {parseScript,recoverScriptTrailingBrace,type ScriptNode} from './script-document.ts';
import {scanCatalogRecords,type CatalogSource} from './source-catalog-scan.ts';
export type FocusTreeRecord={id:string;path:string;kind:'tree'|'shared'|'joint'|'continuous';tags:string[];originalTags:string[];complex:boolean;focusIds:string[];raw:string;issues:string[];constants?:ReadonlyMap<string,string>;recovered?:boolean};
const scalar=(raw:string,n:ScriptNode|undefined)=>n&&n.operator==='='&&!n.children?raw.slice(n.valueStart,n.valueEnd):undefined;
const exact=(raw:string,nodes:ScriptNode[],key:string)=>{const hits=nodes.filter(n=>n.key===key);return hits.length===1?scalar(raw,hits[0]):undefined;};
const tagPattern=/^[A-Z0-9]{3}$/;
// Positive country-tag evidence under same-scope AND/OR only. Never walk
// NOT, NOR, scoped effects or arbitrary trigger blocks. Conditions remain unevaluated.
function selection(raw:string,nodes:ScriptNode[]){
 const country=nodes.filter(n=>n.key==='country'),tags=new Set<string>(),originalTags=new Set<string>();let complex=false;
 if(country.length!==1||!country[0].children||country[0].operator!=='=')return {tags:[],originalTags:[],complex:country.length>0};
 function evidence(nodes:ScriptNode[]){
  for(const n of nodes){
   if(n.key==='tag'||n.key==='original_tag'){const v=scalar(raw,n);if(v&&tagPattern.test(v))(n.key==='tag'?tags:originalTags).add(v);else complex=true;}
   else if((n.key==='AND'||n.key==='OR')&&n.operator==='='&&n.children&&raw[n.valueStart]==='{'){complex=true;evidence(n.children);}
   else complex=true;
  }
 }
 for(const n of country[0].children){
  if(n.key==='base'&&scalar(raw,n)!==undefined)continue;
  if(n.key!=='modifier'||!n.children||n.operator!=='='){complex=true;continue;}
  const add=exact(raw,n.children,'add');
  if(!add||!/^\+?(?:\d+(?:\.\d+)?|\.\d+)$/.test(add)||Number(add)<=0){complex=true;continue;}
  const clauses=n.children.filter(x=>x.key!=='add');if(clauses.length!==1)complex=true;
  evidence(clauses);
 }
 return {tags:[...tags].sort(),originalTags:[...originalTags].sort(),complex};
}
export function focusCountryRecords(source:CatalogSource):FocusTreeRecord[]{return recordsFromRoots(source,parseScript(source.raw));}
function recordsFromRoots(source:CatalogSource,roots:ScriptNode[],recovered=false):FocusTreeRecord[]{
 const {path,raw}=source,records:FocusTreeRecord[]=[];
 const counts=new Map<string,number>(),constants=new Map<string,string>();
 for(const n of roots)if(n.key?.startsWith('@')){const key=n.key.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 for(const n of roots){
  // Only unique, preceding literal file constants. No expression evaluation.
  if(n.key?.startsWith('@')){const v=scalar(raw,n);if(counts.get(n.key.toLowerCase())===1&&/^@[A-Za-z0-9_]+$/.test(n.key)&&v!==undefined&&/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v)))constants.set(n.key,v);continue;}
  if(!['focus_tree','shared_focus','joint_focus','continuous_focus_palette'].includes(n.key??''))continue;
  if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported focus root');
  const id=exact(raw,n.children,'id');if(!id||! /^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u.test(id))throw Error('Invalid focus root ID');
  const kind=n.key==='focus_tree'?'tree':n.key==='shared_focus'?'shared':n.key==='joint_focus'?'joint':'continuous';
  const {tags,originalTags,complex}=kind==='tree'||kind==='continuous'?selection(raw,n.children):{tags:[],originalTags:[],complex:false};
  const focusIds:string[]=[],issues:string[]=[];
  if(kind==='tree'||kind==='continuous')for(const f of n.children.filter(x=>x.key==='focus')){const key=f.children&&exact(raw,f.children,'id');if(key)focusIds.push(key);else issues.push('Missing or ambiguous focus ID');}
  else focusIds.push(id);
  if(new Set(focusIds.map(s=>s.toLowerCase())).size!==focusIds.length)issues.push('Duplicate focus IDs');
  if(recovered)issues.push('Recovered source — read only');
  records.push({id,path,kind,tags,originalTags,complex,focusIds,raw:raw.slice(n.start,n.end),issues,...(constants.size?{constants:new Map(constants)}:{}),...(recovered?{recovered:true}:{})});
 }
 return records;
}
export function scanFocusCountries(sources:readonly CatalogSource[]){
 const recoveryDiagnostics:string[]=[];
 const scan=scanCatalogRecords(sources,source=>{try{return focusCountryRecords(source);}catch(error){
  // Recovery is limited to one trailing brace; the original source stays invalid.
  if(!(error instanceof Error)||error.message!=='Unexpected closing brace')throw error;
  const records=recordsFromRoots(source,recoverScriptTrailingBrace(source.raw),true);
  if(!records.length)throw error;
  recoveryDiagnostics.push(source.path+': Recovered source — read only (extra closing brace)');return records;
 }}),counts=new Map<string,number>();
 scan.diagnostics.push(...recoveryDiagnostics);if(recoveryDiagnostics.length)scan.complete=false;
 for(const r of scan.value){const key=r.kind+'\0'+r.id.toLowerCase();counts.set(key,(counts.get(key)??0)+1);}
 for(const r of scan.value)if(counts.get(r.kind+'\0'+r.id.toLowerCase())!==1)r.issues.push('Duplicate root ID');
 return scan;
}
export function focusCountryMatches(row:FocusTreeRecord,country:string){return !country||country==='shared'&&(row.kind==='shared'||row.kind==='joint')||country==='continuous'&&row.kind==='continuous'||country==='unresolved'&&row.kind==='tree'&&(row.complex||(!row.tags.length&&!row.originalTags.length))||row.tags.includes(country)||row.originalTags.includes(country);}
