import {parseScript,type ScriptNode} from './script-document.ts';
import {scanCatalogRecords,type CatalogSource} from './source-catalog-scan.ts';
import {literalReference,validImagePath} from './asset-catalog.ts';
const plain=(raw:string,n:ScriptNode)=>n.operator==='='&&!!n.children&&raw[n.valueStart]==='{';
const idPattern=/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u;
const scalar=(raw:string,n:ScriptNode)=>n.operator==='='&&!n.children?raw.slice(n.valueStart,n.valueEnd):undefined;
export type IdeaRecord={id:string;category:string;path:string;raw:string;picture?:string;candidate?:string;fields:{key:string;raw:string}[];issues:string[]};
export function ideaRecords(source:CatalogSource):IdeaRecord[]{
 const {raw,path}=source,roots=parseScript(raw).filter(n=>n.key==='ideas');if(!roots.length)return [];
 if(roots.length!==1||!plain(raw,roots[0]))throw Error('Ambiguous ideas root');
 const result:IdeaRecord[]=[];
 const metadata=new Set(['allowed','available','visible','modifier','ai_will_do','cancel','on_add','on_remove','allowed_civil_war','allowed_to_remove']);
 for(const group of roots[0].children!){
  if(!group.key||!idPattern.test(group.key)||!plain(raw,group))continue;
  for(const n of group.children!){
   if(!n.key||!idPattern.test(n.key)||!plain(raw,n)||metadata.has(n.key))continue;
   const fields=n.children!.filter(f=>f.key!==null).map(f=>({key:f.key!,raw:raw.slice(f.start,f.end)})),pictures=n.children!.filter(f=>f.key==='picture'),issues:string[]=[];
   const picture=pictures.length===1?scalar(raw,pictures[0]):undefined;
   if(pictures.length&&picture===undefined)issues.push('Ambiguous or dynamic idea picture');
   const token=picture===undefined?undefined:literalReference(picture);
   let candidate:string|undefined;
   if(token&&(/^GFX_[A-Za-z0-9_.:-]+$/i.test(token)||validImagePath(token)))candidate=token;
   else if((token===undefined&&pictures.length===0)||token&&/^[A-Za-z0-9_.:-]+$/.test(token)){const key=token??n.key;if(/^[A-Za-z0-9_.:-]+$/.test(key))candidate='GFX_idea_'+key;}
   if(picture!==undefined&&!candidate)issues.push('Unsupported image reference');
   result.push({id:n.key,category:group.key,path,raw:raw.slice(n.start,n.end),picture,candidate,fields,issues});
  }
 }
 return result;
}
export function scanIdeas(sources:readonly CatalogSource[]){
 const scan=scanCatalogRecords(sources,ideaRecords),counts=new Map<string,number>();
 for(const n of scan.value){const id=n.id.toLowerCase();counts.set(id,(counts.get(id)??0)+1);}
 for(const n of scan.value)if(counts.get(n.id.toLowerCase())!==1)n.issues.push('Duplicate idea identity');
 return scan;
}
export type IdeaRecruitment={id:string;tag:string;path:string};
export function directIdeaReferences(source:CatalogSource):IdeaRecruitment[]{
 const tag=source.path.match(/^history\/countries\/([A-Z0-9]{3})(?:[ -][^/]+)?\.txt$/i)?.[1].toUpperCase();
 if(!tag)return [];
 const out:IdeaRecruitment[]=[];
 for(const n of parseScript(source.raw)){
  if(n.key!=='add_ideas')continue;
  if(n.operator!=='=')throw Error('Unsupported initial idea reference');
  const values=n.children?(source.raw[n.valueStart]==='{'?n.children.map(c=>c.key===null&&!c.children?literalReference(source.raw.slice(c.valueStart,c.valueEnd)):''):['']):[literalReference(source.raw.slice(n.valueStart,n.valueEnd))];
  if(values.some(v=>!idPattern.test(v)))throw Error('Unsupported initial idea reference');
  for(const id of values)out.push({id,tag,path:source.path});
 }
 return out;
}
export function ideaCountryMatches(id:string,country:string,refs:ReadonlyMap<string,readonly IdeaRecruitment[]>){
 const matches=refs.get(id)??[];
 return !country|| (country==='none'?!matches.length:matches.some(r=>r.tag===country));
}
