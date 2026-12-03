import {directNode,parseScript,type ScriptNode} from './script-document.ts';
export type RefKind='set_technology'|'add_ideas';
export type RefChange={kind:RefKind;key:string;enabled:boolean};
export type RefDraft={tag:string;path:string;original:string;modified:string;changes:RefChange[]};
const identifier=(s:string)=>/^[A-Za-z0-9_.-]{1,128}$/.test(s);
function plain(raw:string,n:ScriptNode){return n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';}
export function referenceCatalog(raws:readonly string[],kind:RefKind):Map<string,string>{
 const result=new Map<string,string>(),duplicates=new Set<string>();
 function add(n:ScriptNode,raw:string,category:string){if(!n.key||!identifier(n.key)||!plain(raw,n))return;if(result.has(n.key))duplicates.add(n.key);result.set(n.key,category);}
 for(const raw of raws){const root=directNode(raw,[kind==='set_technology'?'technologies':'ideas']);if(!root)continue;if(!plain(raw,root))throw Error('Unsupported definition root');
  if(kind==='set_technology')for(const n of root.children!)add(n,raw,'technology');else for(const group of root.children!){if(!group.key||!identifier(group.key)||!plain(raw,group))continue;for(const n of group.children!)add(n,raw,group.key);}
 }
 for(const k of duplicates)result.delete(k);return result;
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
export function initialReferences(raw:string,kind:RefKind):string[]{return [...block(raw,kind).entries.keys()];}
export function patchInitialReferences(raw:string,changes:readonly RefChange[]):string{
 let next=raw;const seen=new Set<string>();for(const c of changes){const id=c.kind+':'+c.key;if(!identifier(c.key)||typeof c.enabled!=='boolean'||seen.has(id))throw Error('Invalid reference edit');seen.add(id);
  const {entries,close}=block(next,c.kind),old=entries.get(c.key);
  if(c.enabled){if(old)throw Error('Reference already present');const nl=next.includes('\r\n')?'\r\n':'\n';next=next.slice(0,close)+nl+'\t'+c.key+(c.kind==='set_technology'?' = 1':'')+nl+next.slice(close);}
  else{if(!old||next.slice(old.start,old.end).includes('#'))throw Error('Missing reference or embedded comment');next=next.slice(0,old.start)+next.slice(old.end);}
  parseScript(next);
 }return next;
}
export function referenceDraft(tag:string,path:string,original:string,current:string,previous:RefDraft|undefined,change:RefChange,catalog:ReadonlyMap<string,string>):RefDraft|undefined{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!/^history\/countries\/[^/\\:\u0000]+\.txt$/.test(path)||!catalog.has(change.key)||previous&&(previous.tag!==tag||previous.path!==path||previous.original!==original||previous.modified!==current)||!previous&&original!==current)throw Error('Invalid or stale reference draft');
 const base=initialReferences(original,change.kind).includes(change.key),changes=(previous?.changes??[]).filter(c=>c.kind!==change.kind||c.key!==change.key);
 if(change.enabled!==base)changes.push({...change});if(!changes.length)return undefined;
 return {tag,path,original,modified:patchInitialReferences(original,changes),changes};
}
