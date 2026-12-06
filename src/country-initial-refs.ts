import {directNode,parseScript,type ScriptNode} from './script-document.ts';
import {sourceCharacterIdentifier} from './character-catalog.ts';
import {scanSourceCatalog,type CatalogSource,type CatalogScan} from './source-catalog-scan.ts';
export const OOB_FIELDS=['oob','set_oob','set_naval_oob','set_air_oob'] as const;
export type RefKind='set_technology'|'add_ideas'|'recruit_character'|typeof OOB_FIELDS[number];
export const isOob=(kind:RefKind)=>OOB_FIELDS.some(k=>k===kind);
export type RefChange={kind:RefKind;key:string;enabled:boolean};
export type RefDraft={tag:string;path:string;original:string;modified:string;changes:RefChange[]};
const identifier=(s:string)=>/^[A-Za-z0-9_.-]{1,128}$/.test(s);
// Existing Unicode references can be displayed and preserved, but editing their identity remains a separate native compatibility gate.
export function editableReferenceId(kind:RefKind,key:string):boolean{return identifier(key)&&(kind!=='recruit_character'||sourceCharacterIdentifier(key));}
function plain(raw:string,n:ScriptNode){return n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';}
export function referenceCatalog(raws:readonly string[],kind:RefKind):Map<string,string>{
 if(isOob(kind))throw Error('OOB catalog requires file paths');
 const result=new Map<string,string>(),duplicates=new Set<string>(),folded=new Map<string,string>();
 function add(n:ScriptNode,raw:string,category:string){if(!n.key||!(kind==='recruit_character'?sourceCharacterIdentifier:identifier)(n.key)||!plain(raw,n))return;const identity=kind==='recruit_character'?n.key.toLowerCase():n.key;const previous=folded.get(identity);if(previous!==undefined){duplicates.add(previous);duplicates.add(n.key);}else folded.set(identity,n.key);result.set(n.key,category);}
 for(const raw of raws){const root=directNode(raw,[kind==='set_technology'?'technologies':kind==='recruit_character'?'characters':'ideas']);if(!root)continue;if(!plain(raw,root))throw Error('Unsupported definition root');
  if(kind==='set_technology'||kind==='recruit_character')for(const n of root.children!)add(n,raw,kind==='set_technology'?'technology':'character');else for(const group of root.children!){if(!group.key||!identifier(group.key)||!plain(raw,group))continue;for(const n of group.children!)add(n,raw,group.key);}
 }
 for(const k of duplicates)result.delete(k);return result;
}
// Only independently authored identities have a one-initial-country editor policy.
export function validateIndependentRecruitments(drafts:readonly {id:string}[],references:readonly RefDraft[],previous:readonly {id:string}[]=drafts):void{
 const ids=new Set(drafts.map(d=>d.id)), formerly=new Set(previous.map(d=>d.id)),assigned=new Map<string,string>();
 for(const d of references)for(const c of d.changes){if(c.kind!=='recruit_character'||!c.enabled)continue;
  if(formerly.has(c.key)&&!ids.has(c.key))throw Error('Character still recruited by '+d.tag+': '+c.key);
  if(!ids.has(c.key))continue;const old=assigned.get(c.key);if(old&&old!==d.tag)throw Error('Character already recruited by '+old+': '+c.key);assigned.set(c.key,d.tag);
 }
}
// Keep a staged assignment attached to exactly the generated history it was based on.
export function validateGeneratedRecruitmentBaseline(references:readonly RefDraft[],tag:string,next:Readonly<Record<string,string>>|undefined):void{
 for(const d of references)if(d.tag===tag&&next?.[d.path]!==d.original)throw Error('Remove initial character assignments before changing or deleting this country');
}
function block(raw:string,kind:RefKind){
 if(kind!=='set_technology'&&kind!=='add_ideas')throw Error('Invalid reference kind');
 const n=directNode(raw,[kind]);if(!n||!plain(raw,n)||n.close===null)throw Error('Existing unique direct block required: '+kind);
 const entries=new Map<string,ScriptNode>();
 for(const c of n.children!){const value=raw.slice(c.valueStart,c.valueEnd),key=kind==='set_technology'?c.key:value;
  if(!key||!identifier(key)||entries.has(key)||c.children||(kind==='set_technology'?(c.operator!=='='||value!=='1'):(c.key!==null||c.operator!==null)))throw Error('Unsupported or duplicate reference in '+kind);
  entries.set(key,c);
 }
 return {close:n.close,entries};
}
export function oobCatalog(paths:readonly string[]):Map<string,string>{
 const found=new Map<string,{key:string;path:string}|null>();for(const path of paths){const m=path.match(/^history\/units\/([A-Za-z0-9_.-]{1,128})\.txt$/);if(!m||m[1]==='.'||m[1]==='..')continue;const key=m[1].toLowerCase();found.set(key,found.has(key)?null:{key:m[1],path});}return new Map([...found.values()].filter((e):e is {key:string;path:string}=>e!==null).map(e=>[e.key,e.path]));
}
function recruitNodes(raw:string):Map<string,ScriptNode>{
 const nodes=new Map<string,ScriptNode>(),folded=new Set<string>();for(const n of parseScript(raw)){if(n.key!=='recruit_character')continue;const key=raw.slice(n.valueStart,n.valueEnd);if(n.operator!=='='||n.children||!sourceCharacterIdentifier(key)||folded.has(key.toLowerCase()))throw Error('Unsupported or duplicate direct recruitment');folded.add(key.toLowerCase());nodes.set(key,n);}return nodes;
}
function oobNode(raw:string,kind:RefKind){const n=directNode(raw,[kind]);if(!n||n.children)throw Error('Existing unique direct OOB required');const value=raw.slice(n.valueStart,n.valueEnd),key=value.startsWith('"')&&value.endsWith('"')?value.slice(1,-1):value;if(!identifier(key)||key==='.'||key==='..')throw Error('Unsupported OOB reference');return {n,key,quoted:value.startsWith('"')};}
export function initialReferences(raw:string,kind:RefKind):string[]{if(isOob(kind))return [oobNode(raw,kind).key];if(kind==='recruit_character')return [...recruitNodes(raw).keys()];return [...block(raw,kind).entries.keys()];}
export function patchInitialReferences(raw:string,changes:readonly RefChange[]):string{
 let next=raw;const seen=new Set<string>();for(const c of changes){const id=c.kind+':'+(isOob(c.kind)?'':c.key);if(!editableReferenceId(c.kind,c.key)||typeof c.enabled!=='boolean'||seen.has(id))throw Error('Invalid reference edit');seen.add(id);
  if(isOob(c.kind)){const {n,key,quoted}=oobNode(next,c.kind);if(!c.enabled||c.key===key||c.key==='.'||c.key==='..')throw Error('OOB replacement requires another file');next=next.slice(0,n.valueStart)+(quoted?'"'+c.key+'"':c.key)+next.slice(n.valueEnd);continue;}
  if(c.kind==='recruit_character'){const nodes=recruitNodes(next),old=nodes.get(c.key);if(c.enabled){if([...nodes.keys()].some(key=>key.toLowerCase()===c.key.toLowerCase()))throw Error('Character already recruited');const nl=next.includes('\r\n')?'\r\n':'\n';const politics=directNode(next,['set_politics']);if(politics&&!plain(next,politics))throw Error('Unsupported direct politics block');const at=politics?.start??next.length;next=next.slice(0,at)+nl+'recruit_character = '+c.key+nl+next.slice(at);}else{if(!old||next.slice(old.start,old.end).includes('#'))throw Error('Missing recruit or embedded comment');next=next.slice(0,old.start)+next.slice(old.end);}parseScript(next);continue;}
  const {entries,close}=block(next,c.kind),old=entries.get(c.key);
  if(c.enabled){if(old)throw Error('Reference already present');const nl=next.includes('\r\n')?'\r\n':'\n';next=next.slice(0,close)+nl+'\t'+c.key+(c.kind==='set_technology'?' = 1':'')+nl+next.slice(close);}
  else{if(!old||next.slice(old.start,old.end).includes('#'))throw Error('Missing reference or embedded comment');next=next.slice(0,old.start)+next.slice(old.end);}
  parseScript(next);
 }return next;
}
export function referenceDraft(tag:string,path:string,original:string,current:string,previous:RefDraft|undefined,change:RefChange,catalog:ReadonlyMap<string,string>):RefDraft|undefined{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!/^history\/countries\/[^/\\:\u0000]+\.txt$/.test(path)||!editableReferenceId(change.kind,change.key)||!catalog.has(change.key)||previous&&(previous.tag!==tag||previous.path!==path||previous.original!==original||previous.modified!==current)||!previous&&original!==current)throw Error('Invalid or stale reference draft');
 if(isOob(change.kind)&&!change.enabled)throw Error('OOB removal unsupported');
 const base=initialReferences(original,change.kind).includes(change.key),changes=(previous?.changes??[]).filter(c=>c.kind!==change.kind||!isOob(change.kind)&&c.key!==change.key);
 if(change.enabled!==base)changes.push({...change});if(!changes.length)return undefined;
 return {tag,path,original,modified:patchInitialReferences(original,changes),changes};
}

export function scanReferenceCatalog(sources:readonly CatalogSource[],kind:RefKind):CatalogScan<Map<string,string>>{return scanSourceCatalog(sources,raws=>referenceCatalog(raws,kind));}
export function scanIdeaCatalog(sources:readonly CatalogSource[]):CatalogScan<Map<string,string>>{return scanReferenceCatalog(sources,'add_ideas');}
