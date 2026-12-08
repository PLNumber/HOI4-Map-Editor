// Bounded generic GFX drafts per project; only existing textures are referenced.
import {verifyImportedGfx} from './imported-gfx.ts';
export type GfxRequest={name:string;texture:string;expected:string;imported?:number[];replacement?:{path:string;original:string}};
export type GfxDraft=GfxRequest&{digest:string};
export function validateGfxDraft(value:unknown):GfxDraft{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid GFX draft');
 const d=value as GfxDraft;
 const fields=Object.keys(d);
 if(fields.some(k=>!['name','texture','expected','replacement','digest','imported'].includes(k))||typeof d.name!=='string'||!/^GFX_[A-Za-z0-9_]{1,120}$/.test(d.name)||/^GFX_(ideology_|trait_)/i.test(d.name)||typeof d.texture!=='string'||!/^gfx\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+\.(dds|tga|png)$/i.test(d.texture)||d.texture.split('/').some(x=>x==='.'||x==='..'||/[. ]$/.test(x))||typeof d.expected!=='string'||!d.expected.length||d.expected.length>8*1024*1024||typeof d.digest!=='string'||!/^[0-9a-f]{64}$/.test(d.digest))throw Error('Invalid GFX draft');
 if(d.replacement!==undefined){const b=d.replacement;if(!b||typeof b!=='object'||Object.keys(b).length!==2||typeof b.path!=='string'||!/^interface\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+\.gfx$/i.test(b.path)||b.path.split('/').some(x=>x==='.'||x==='..'||/[. ]$/.test(x))||typeof b.original!=='string'||!b.original.length||b.original.length>8*1024*1024||b.original===d.expected)throw Error('Invalid GFX replacement draft');}
 verifyImportedGfx(d);return d;
}
export function validateGfxDrafts(values:readonly unknown[]):GfxDraft[]{
 if(values.length>16)throw Error('Too many GFX edits');
 const result=values.map(validateGfxDraft),seen=new Set<string>(),sources=new Map<string,{path:string;raw:string}>();let bytes=0;
 for(const d of result){const name=d.name.toLowerCase();if(seen.has(name))throw Error('Duplicate GFX name');seen.add(name);bytes+=new TextEncoder().encode(d.expected).length+(d.imported?.length??0);
  if(d.replacement){const {path,original}=d.replacement,key=path.toLowerCase(),old=sources.get(key);if(old&&(old.path!==path||old.raw!==original))throw Error('Conflicting GFX baseline');sources.set(key,{path,raw:original});bytes+=new TextEncoder().encode(original).length;}
  if(bytes>24*1024*1024)throw Error('GFX draft byte limit exceeded');
 }
 return result;
}
export function upsertGfxDraft(before:readonly GfxDraft[],draft:GfxDraft):GfxDraft[]{
 const old=before.find(d=>d.name.toLowerCase()===draft.name.toLowerCase());
 if(old&&old.name!==draft.name)throw Error('Conflicting GFX name case');
 return validateGfxDrafts([...before.filter(d=>d.name!==draft.name),draft]);
}
export function gfxDraftFromPayload(raw:string):GfxDraft[]|undefined{
 const v=JSON.parse(raw) as Record<string,unknown>;
 if(!Object.prototype.hasOwnProperty.call(v,'gfxEdits'))return undefined;
 if(!Array.isArray(v.gfxEdits)||!v.gfxEdits.length)throw Error('Nonempty GFX drafts required');
 return validateGfxDrafts(v.gfxEdits);
}
