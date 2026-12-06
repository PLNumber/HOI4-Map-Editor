import {parseScript,type ScriptNode} from './script-document.ts';
import {ContentRegistry} from './content-registry.ts';
export const CHARACTER_ROLES=['country_leader','corps_commander','field_marshal','navy_leader','advisor','scientist'] as const;
export type CharacterRole=typeof CHARACTER_ROLES[number];
export type CharacterSource={path:string;raw:string;origin:'source'|'draft'};
export type CharacterRecord={id:string;path:string;origin:'source'|'draft';name:string|null;roles:Record<CharacterRole,number>;fields:string[];unknownFields:string[];portraits:string[];raw:string;issues:string[]};
export type CharacterRecruitment={id:string;path:string;count:number};
const identifier=(v:string)=>/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/.test(v);
// Existing game identifiers are not constrained by the editor's draft naming policy.
export const sourceCharacterIdentifier=(v:string)=>/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u.test(v);
const plain=(n:ScriptNode,raw:string)=>n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';
const value=(n:ScriptNode,raw:string)=>raw.slice(n.valueStart,n.valueEnd);
export function parseCharacterSource(source:CharacterSource):CharacterRecord[]{
 const {raw,path,origin}=source;const roots=parseScript(raw).filter(n=>n.key==='characters');if(roots.length!==1||!plain(roots[0],raw))throw Error('Expected one plain characters root');
 return roots[0].children!.map(n=>{
  if(!n.key||!(origin==='source'?sourceCharacterIdentifier:identifier)(n.key)||!plain(n,raw))throw Error('Unsupported character definition in '+path);
  const nodes=n.children!,issues:string[]=[],fields=nodes.map(c=>c.key??'<anonymous>');
  const names=nodes.filter(c=>c.key==='name');const name=names.length===1&&names[0].operator==='='&&!names[0].children?value(names[0],raw):null;
  if(names.length>1||names.length===1&&name===null)issues.push('Ambiguous or unsupported name');
  const roles=Object.fromEntries(CHARACTER_ROLES.map(k=>[k,0])) as Record<CharacterRole,number>;
  for(const role of CHARACTER_ROLES){const matches=nodes.filter(c=>c.key===role);roles[role]=matches.length;if(matches.some(c=>!plain(c,raw)))issues.push('Unsupported role block: '+role);}
  const portraits:string[]=[];for(const c of nodes.filter(c=>c.key==='portraits')){if(!plain(c,raw)){issues.push('Unsupported portraits block');continue;}for(const kind of c.children!){if(!plain(kind,raw)){issues.push('Unsupported portrait category');continue;}for(const p of kind.children!){if(p.operator==='='&&!p.children)portraits.push((kind.key??'?')+'.'+(p.key??'?')+' = '+value(p,raw));else issues.push('Unsupported portrait value');}}}
  const unknownFields=[...new Set(fields.filter(k=>k!=='name'&&k!=='portraits'&&!CHARACTER_ROLES.some(r=>r===k)))];
  return {id:n.key,path,origin,name,roles,fields,unknownFields,portraits,raw:raw.slice(n.start,n.end),issues};
 });
}
export function characterCatalog(sources:readonly CharacterSource[]):{records:CharacterRecord[];registry:ContentRegistry;diagnostics:string[]}{
 const records:CharacterRecord[]=[],diagnostics:string[]=[];const counts=new Map<string,number>();
 for(const s of sources){try{for(const r of parseCharacterSource(s)){records.push(r);const k=r.id.toLowerCase();counts.set(k,(counts.get(k)??0)+1);}}catch(err){diagnostics.push(s.path+': '+String(err));}}
 for(const r of records)if(counts.get(r.id.toLowerCase())!==1)r.issues.push('Duplicate character identity');
 const registry=new ContentRegistry(records.filter(r=>counts.get(r.id.toLowerCase())===1).map(r=>({domain:'character',id:r.id,origin:r.origin,path:r.path,label:r.name??undefined})));
 return {records,registry,diagnostics};
}
export function directCharacterRecruitments(path:string,raw:string):CharacterRecruitment[]{
 const counts=new Map<string,number>();for(const n of parseScript(raw)){if(n.key!=='recruit_character')continue;if(n.operator!=='='||n.children||!sourceCharacterIdentifier(value(n,raw)))throw Error('Unsupported direct recruitment in '+path);const id=value(n,raw);counts.set(id,(counts.get(id)??0)+1);}
 return [...counts].map(([id,count])=>({path,id,count}));
}
