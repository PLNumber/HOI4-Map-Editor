import {directNode} from './script-document.ts';
import {validCreationName} from './country-create.ts';
import type {ContentRegistry} from './content-registry.ts';
export type FactionNameDraft={group:string;path:string|null;original:string|null;names:string[]};
export function factionNameKeys(raw:string,group:string):string[]|null{
 try{const n=directNode(raw,['ideologies',group,'dynamic_faction_names']);if(!n?.children||raw[n.valueStart]!=='{')return null;const keys=n.children.map(c=>c.key===null&&!c.children?raw.slice(c.valueStart,c.valueEnd):'');if(keys.some(k=>!/^"[A-Za-z0-9_]{1,256}"$/.test(k)))return null;return keys.map(k=>k.slice(1,-1));}catch{return null;}
}
export function factionNameKey(group:string,index:number):string{return 'EDITOR_DYNAMIC_FACTION_'+group+'_'+(index+1);}
export function validateFactionNames(registry:ContentRegistry,drafts:readonly FactionNameDraft[]):void{
 if(drafts.length>100)throw Error('Too many faction name drafts');const seen=new Set<string>();let total=0;
 for(const d of drafts){const origin=registry.resolve('ideology',d.group)?.origin;if(!/^[a-z][a-z0-9_]{0,63}$/.test(d.group)||!origin||seen.has(d.group)||!Array.isArray(d.names)||!d.names.length||d.names.length>32||d.names.some(n=>!validCreationName(n))||new Set(d.names).size!==d.names.length)throw Error('Invalid faction name draft');
  if(origin==='draft'?(d.path!==null||d.original!==null):(!d.path||!/^common\/ideologies\/[^/\\:\x00-\x1f]+\.txt$/i.test(d.path)||d.original===null||factionNameKeys(d.original,d.group)===null))throw Error('Invalid faction name source');
  total+=d.names.length;if(total>1000)throw Error('Too many faction names');seen.add(d.group);
 }
}
export function stageFactionNames(registry:ContentRegistry,before:readonly FactionNameDraft[],draft:FactionNameDraft):FactionNameDraft[]{
 const previous=before.find(e=>e.group===draft.group);if(previous&&(previous.path!==draft.path||previous.original!==draft.original))throw Error('Stale faction name source');
 const next=before.filter(e=>e.group!==draft.group);if(draft.names.length)next.push({...draft,names:draft.names.slice()});validateFactionNames(registry,next);return next;
}
