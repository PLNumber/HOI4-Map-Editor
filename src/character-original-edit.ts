import {PORTRAIT_CATEGORIES,PORTRAIT_SIZES,portraitPath,validateCharacterPortraits,type PortraitCategory,type PortraitSize} from './character-portraits.ts';
import {directNode,editDirect} from './script-document.ts';
import {validCreationName} from './country-create.ts';
import {MILITARY_ROLES,militarySkillKeys} from './character-military.ts';
export type OriginalCharacterChange={id:string;field:string;value:string;bytes?:number[]};
export type OriginalCharacterDraft={path:string;original:string;modified:string;changes:OriginalCharacterChange[]};
const safeId=(id:string)=>/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id);
const safePath=(path:string)=>/^common\/characters\/[^/\\:\u0000]+\.txt$/i.test(path);
export function originalNameKey(id:string){if(!safeId(id))throw Error('Invalid original character ID');return 'EDITOR_EXISTING_CHARACTER_'+id;}
export function originalPortraitSlot(field:string):{category:PortraitCategory;size:PortraitSize}|undefined{
 const [prefix,category,size,...rest]=field.split('.');
 return prefix==='portraits'&&!rest.length&&PORTRAIT_CATEGORIES.includes(category as PortraitCategory)&&PORTRAIT_SIZES.includes(size as PortraitSize)?{category:category as PortraitCategory,size:size as PortraitSize}:undefined;
}
export const ORIGINAL_TRAIT_ROLES=['country_leader','advisor','corps_commander','field_marshal','navy_leader','scientist'] as const;
export type OriginalTraitRole=typeof ORIGINAL_TRAIT_ROLES[number];
export function originalTraitRole(field:string):OriginalTraitRole|undefined{return ORIGINAL_TRAIT_ROLES.find(r=>field===r+'.traits');}
export function originalTraitIds(value:string):string[]{
 const ids=value.trim()?value.trim().split(/\s+/):[];
 if(ids.length>64||ids.some(id=>!/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(id))||new Set(ids.map(id=>id.toLowerCase())).size!==ids.length)throw Error('Invalid or duplicate trait ID');
 return ids;
}
function fieldPath(id:string,field:string):string[]{
 if(!safeId(id))throw Error('Unsupported character ID');
 if(field==='name'||field==='gender')return ['characters',id,field];
 const role=originalTraitRole(field);if(role)return ['characters',id,role,'traits'];
 const slot=originalPortraitSlot(field);if(slot)return ['characters',id,'portraits',slot.category,slot.size];
 for(const role of MILITARY_ROLES)for(const skill of militarySkillKeys(role))if(field===role+'.'+skill)return ['characters',id,role,skill];
 throw Error('Unsupported character field');
}
function scalar(raw:string,id:string,field:string):string|undefined{
 const n=directNode(raw,fieldPath(id,field));if(!n)return undefined;
 if(originalTraitRole(field)){if(!n.children||raw[n.valueStart]!=='{'||n.close===null)return undefined;const body=raw.slice(n.valueStart+1,n.close);if(body.includes('#'))return undefined;return originalTraitIds(body).join(' ');}
 if(n.children)return undefined;
 const v=raw.slice(n.valueStart,n.valueEnd);
 if(originalPortraitSlot(field))return /^GFX_[A-Za-z0-9_.-]+$/.test(v)||/^"(?:GFX_[A-Za-z0-9_.-]+|gfx\/[A-Za-z0-9_./ -]+)"$/.test(v)?v:undefined;
 if(field==='name')return /^[A-Za-z0-9_.:-]+$/.test(v)||/^"[^"\r\n]*"$/.test(v)?v:undefined;
 if(field==='gender')return ['male','female','undefined'].includes(v)?v:undefined;
 return /^\d{1,2}$/.test(v)&&Number(v)>=1&&Number(v)<=10?v:undefined;
}
export function originalCharacterFields(raw:string,id:string):{field:string;value:string}[]{
 const fields=['name','gender',...PORTRAIT_CATEGORIES.flatMap(c=>PORTRAIT_SIZES.map(s=>'portraits.'+c+'.'+s)),...MILITARY_ROLES.flatMap(r=>militarySkillKeys(r).map(k=>r+'.'+k)),...ORIGINAL_TRAIT_ROLES.map(r=>r+'.traits')];
 return fields.flatMap(field=>{try{const value=scalar(raw,id,field);return value===undefined?[]:[{field,value}];}catch{return [];}});
}
export function patchOriginalCharacter(raw:string,changes:readonly OriginalCharacterChange[]):string{
 let next=raw;const seen=new Set<string>();
 for(const c of changes){const k=c.id.toLowerCase()+':'+c.field;if(seen.has(k)||scalar(next,c.id,c.field)===undefined)throw Error('Ambiguous or unsupported original field');seen.add(k);
  let value=c.value;const slot=originalPortraitSlot(c.field);
  if(slot){if(value!==''||!c.bytes)throw Error('Invalid portrait replacement');validateCharacterPortraits(c.id,[{...slot,bytes:c.bytes}]);value='"'+portraitPath(c.id,slot.category,slot.size)+'"';}
  else if(c.bytes!==undefined)throw Error('Unexpected portrait payload');
  else if(originalTraitRole(c.field)){const ids=originalTraitIds(value);value=ids.length?'{ '+ids.join(' ')+' }':'{ }';}
  else if(c.field==='name'){if(!validCreationName(value))throw Error('Invalid character name');value=originalNameKey(c.id);}
  else if(c.field==='gender'){if(!['male','female','undefined'].includes(value))throw Error('Invalid gender');}
  else if(!/^(?:[1-9]|10)$/.test(value))throw Error('Invalid military skill');
  next=editDirect(next,fieldPath(c.id,c.field),value);
 }
 return next;
}
export function stageOriginalCharacter(before:readonly OriginalCharacterDraft[],path:string,original:string,change:OriginalCharacterChange|null,id:string,field:string):OriginalCharacterDraft[]{
 if(!safePath(path)||!safeId(id)||change&&(change.id!==id||change.field!==field))throw Error('Invalid original character selection');
 const prior=before.find(d=>d.path===path);if(prior&&prior.original!==original)throw Error('Stale original character source');
 const changes=(prior?.changes??[]).filter(c=>c.id!==id||c.field!==field);if(change)changes.push({...change,bytes:change.bytes?.slice()});
 const modified=patchOriginalCharacter(original,changes);const rest=before.filter(d=>d.path!==path);
 return changes.length&&modified!==original?[...rest,{path,original,modified,changes}]:rest;
}
export function validateOriginalCharacterDrafts(drafts:readonly OriginalCharacterDraft[]):void{
 const paths=new Set<string>();let bytes=0,portraitBytes=0;for(const d of drafts){bytes+=d.original.length*2+d.modified.length*2;if(!safePath(d.path)||paths.has(d.path.toLowerCase())||!d.changes.length||d.changes.length>2000||bytes>40*1024*1024||patchOriginalCharacter(d.original,d.changes)!==d.modified||d.original===d.modified)throw Error('Invalid original character draft');paths.add(d.path.toLowerCase());portraitBytes+=d.changes.reduce((n,c)=>n+(c.bytes?.length??0),0);if(portraitBytes>16*1024*1024)throw Error('Portrait payload exceeds 16 MiB');}
}
