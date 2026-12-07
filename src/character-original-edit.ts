import {PORTRAIT_CATEGORIES,PORTRAIT_SIZES,portraitPath,validateCharacterPortraits,type PortraitCategory,type PortraitSize} from './character-portraits.ts';
import {directNode,editDirect,type ScriptNode} from './script-document.ts';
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
export function originalTraitRole(field:string):OriginalTraitRole|undefined{return ORIGINAL_TRAIT_ROLES.find(r=>field===r+'.traits')??(/^(country_leader|advisor)@[A-Za-z0-9_]{1,128}\.traits$/.exec(field)?.[1] as OriginalTraitRole|undefined);}
const identityKey=(role:string)=>role==='advisor'?'idea_token':'ideology';
const plain=(raw:string,n:ScriptNode)=>n.operator==='='&&!!n.children&&raw[n.valueStart]==='{';
function characterNode(raw:string,id:string):ScriptNode{if(!safeId(id))throw Error('Invalid character ID');const node=directNode(raw,['characters',id]);if(!node||!plain(raw,node))throw Error('Missing character block');return node;}
function roleNodes(raw:string,id:string,role:string):ScriptNode[]{const nodes=characterNode(raw,id).children!.filter(n=>n.key===role);if(nodes.some(n=>!plain(raw,n)))throw Error('Unsupported role block');return nodes;}
function roleIdentity(raw:string,n:ScriptNode,role:string):string|undefined{const keys=n.children!.filter(x=>x.key===identityKey(role));if(keys.length!==1||keys[0].operator!=='='||keys[0].children)return undefined;const value=raw.slice(keys[0].valueStart,keys[0].valueEnd);return /^[A-Za-z0-9_]{1,128}$/.test(value)?value:undefined;}
function traitNode(raw:string,id:string,field:string):ScriptNode|undefined{
 const role=originalTraitRole(field);if(!role)return undefined;
 const match=/@([A-Za-z0-9_]+)\.traits$/.exec(field);const nodes=roleNodes(raw,id,role);
 let selected:ScriptNode|undefined;
 if(match){const matches=nodes.filter(n=>roleIdentity(raw,n,role)?.toLowerCase()===match[1].toLowerCase());if(nodes.length<2||matches.length!==1||roleIdentity(raw,matches[0],role)!==match[1])throw Error('Ambiguous repeated role identity');selected=matches[0];}
 else{if(nodes.length!==1)return undefined;selected=nodes[0];}
 const traits=selected.children!.filter(n=>n.key==='traits');return traits.length===1&&plain(raw,traits[0])?traits[0]:undefined;
}
export type PoliticalRole='country_leader'|'advisor';
export function originalPoliticalRole(field:string):PoliticalRole|undefined{return field==='role.country_leader'?'country_leader':field==='role.advisor'?'advisor':undefined;}
export function originalAdvisorToken(id:string,slot:string):string{const token='EDITOR_ORIGINAL_ADV_'+id+'_'+slot;if(!safeId(id)||!/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(slot)||token.length>128)throw Error('Invalid original advisor token');return token;}
export function originalPoliticalAdd(id:string,role:PoliticalRole,value:string):{identity:string;ledger?:string;name?:string;token?:string}{
 if(role==='country_leader'){const m=/^add ([A-Za-z0-9_]{1,128})$/.exec(value);if(!m)throw Error('Use add IDEOLOGY_SUBTYPE');return {identity:m[1]};}
 const m=/^add ([A-Za-z][A-Za-z0-9_]{0,63}) (none|army|navy|air) (.+)$/.exec(value);
 if(!m||!validCreationName(m[3]))throw Error('Use add SLOT none|army|navy|air DISPLAY NAME');
 return {identity:m[1],ledger:m[2]==='none'?undefined:m[2],name:m[3],token:originalAdvisorToken(id,m[1])};
}
function simplePoliticalRole(raw:string,node:ScriptNode,role:PoliticalRole):boolean{
 if(raw.slice(node.start,node.end).includes('#')||!roleIdentity(raw,node,role))return false;
 const seen=new Set<string>();
 for(const n of node.children!){if(!n.key||n.operator!=='='||seen.has(n.key))return false;seen.add(n.key);
  if(n.key==='traits'){if(!plain(raw,n))return false;originalTraitIds(raw.slice(n.valueStart+1,n.close!));continue;}
  if(n.children)return false;const value=raw.slice(n.valueStart,n.valueEnd);
  if(n.key===identityKey(role)||role==='advisor'&&n.key==='slot'){if(!/^[A-Za-z0-9_]{1,128}$/.test(value))return false;}
  else if(role==='advisor'&&n.key==='ledger'){if(!['army','navy','air'].includes(value))return false;}
  else if(role==='advisor'&&n.key==='cost'){if(!/^\d{1,5}$/.test(value)||Number(value)>10000)return false;}
  else if(role==='advisor'&&n.key==='can_be_fired'){if(!['yes','no'].includes(value))return false;}
  else return false;
 }
 return role==='country_leader'||seen.has('slot');
}
function politicalValue(raw:string,id:string,role:PoliticalRole):string|undefined{
 const nodes=roleNodes(raw,id,role);if(!nodes.length)return role==='country_leader'?'add IDEOLOGY_SUBTYPE':'add SLOT none DISPLAY NAME';
 return nodes.length===1&&simplePoliticalRole(raw,nodes[0],role)?'remove':undefined;
}
function patchPolitical(raw:string,id:string,role:PoliticalRole,value:string):string{
 const option=politicalValue(raw,id,role);if(!option)throw Error('Unsupported political role lifecycle');
 if(option==='remove'){if(value!=='remove')throw Error('Enter remove');const n=roleNodes(raw,id,role)[0];return raw.slice(0,n.start)+raw.slice(n.end);}
 const d=originalPoliticalAdd(id,role,value);
 const block=role==='country_leader'?'{ ideology = '+d.identity+' }':'{ slot = '+d.identity+' idea_token = '+d.token+(d.ledger?' ledger = '+d.ledger:'')+' traits = { } }';
 return editDirect(raw,['characters',id,role],block);
}
const LIFECYCLE_ROLES=[...MILITARY_ROLES,'scientist'] as const;
type LifecycleRole=typeof LIFECYCLE_ROLES[number];
function lifecycleRole(field:string):LifecycleRole|undefined{return LIFECYCLE_ROLES.find(r=>field==='role.'+r);}
function simpleRole(raw:string,node:ScriptNode,role:LifecycleRole):boolean{
 if(raw.slice(node.start,node.end).includes('#'))return false;
 const keys=new Set<string>();
 for(const n of node.children!){if(!n.key||n.operator!=='='||keys.has(n.key))return false;keys.add(n.key);
  if(n.key==='traits'){if(!plain(raw,n))return false;originalTraitIds(raw.slice(n.valueStart+1,n.close!));}
  else if(role==='scientist'&&n.key==='skills'){if(!plain(raw,n))return false;const seen=new Set<string>();for(const s of n.children!){if(!s.key||!/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(s.key)||seen.has(s.key.toLowerCase())||s.operator!=='='||s.children||!/^(?:[1-9]|10)$/.test(raw.slice(s.valueStart,s.valueEnd)))return false;seen.add(s.key.toLowerCase());}}
  else if(role==='scientist'||!militarySkillKeys(role).some(k=>k===n.key)||n.children||!/^(?:[1-9]|10)$/.test(raw.slice(n.valueStart,n.valueEnd)))return false;
 }
 return true;
}
function lifecycleValue(raw:string,id:string,role:LifecycleRole):string|undefined{
 const nodes=roleNodes(raw,id,role);
 if(nodes.length===1)return simpleRole(raw,nodes[0],role)?'remove':undefined;
 if(nodes.length>1||role!=='scientist'&&MILITARY_ROLES.some(r=>roleNodes(raw,id,r).length))return undefined;
 return role==='scientist'?'add':'add 1 1 1 1 1';
}
function patchLifecycle(raw:string,id:string,role:LifecycleRole,value:string):string{
 const option=lifecycleValue(raw,id,role);if(!option)throw Error('Unsupported original role operation');
 if(option==='remove'){if(value!=='remove')throw Error('Enter remove to delete this simple role');const n=roleNodes(raw,id,role)[0];return raw.slice(0,n.start)+raw.slice(n.end);}
 const words=value.trim().split(/\s+/);
 if(words[0]!=='add'||(role==='scientist'?words.length!==1:words.length!==6||words.slice(1).some(x=>!/^(?:[1-9]|10)$/.test(x))))throw Error('Invalid role creation values');
 const block=role==='scientist'?'{ }':'{ '+militarySkillKeys(role).map((k,i)=>k+' = '+words[i+1]).join(' ')+' }';
 return editDirect(raw,['characters',id,role],block);
}
export function originalTraitIds(value:string):string[]{
 const ids=value.trim()?value.trim().split(/\s+/):[];
 if(ids.length>64||ids.some(id=>!/^[A-Za-z][A-Za-z0-9_-]{0,127}$/.test(id))||new Set(ids.map(id=>id.toLowerCase())).size!==ids.length)throw Error('Invalid or duplicate trait ID');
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
 const political=originalPoliticalRole(field);if(political)return politicalValue(raw,id,political);
 const lifecycle=lifecycleRole(field);if(lifecycle)return lifecycleValue(raw,id,lifecycle);
 const n=originalTraitRole(field)?traitNode(raw,id,field):directNode(raw,fieldPath(id,field));if(!n)return undefined;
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
 for(const role of ['country_leader','advisor'])try{const nodes=roleNodes(raw,id,role);if(nodes.length>1)for(const n of nodes){const key=roleIdentity(raw,n,role);if(key)fields.push(role+'@'+key+'.traits');}}catch{/* unsupported role */}
 fields.push(...LIFECYCLE_ROLES.map(r=>'role.'+r),'role.country_leader','role.advisor');
 return [...new Set(fields)].flatMap(field=>{try{const value=scalar(raw,id,field);return value===undefined?[]:[{field,value}];}catch{return [];}});
}
export function patchOriginalCharacter(raw:string,changes:readonly OriginalCharacterChange[]):string{
 let next=raw;const seen=new Set<string>();
 for(const c of changes){const political=originalPoliticalRole(c.field);if(political&&changes.some(x=>x.id.toLowerCase()===c.id.toLowerCase()&&originalTraitRole(x.field)===political))throw Error('Restore other edits to this political role first');}
 for(const c of changes){const role=lifecycleRole(c.field);if(role&&changes.some(x=>x.id.toLowerCase()===c.id.toLowerCase()&&x.field!==c.field&&(x.field.startsWith(role+'.')||role!=='scientist'&&!!lifecycleRole(x.field)&&lifecycleRole(x.field)!=='scientist')))throw Error('Restore other edits to this role before changing its lifecycle');}
 for(const c of changes){const k=c.id.toLowerCase()+':'+c.field;if(seen.has(k)||scalar(next,c.id,c.field)===undefined)throw Error('Ambiguous or unsupported original field');seen.add(k);
  let value=c.value;const slot=originalPortraitSlot(c.field);
  if(slot){if(value!==''||!c.bytes)throw Error('Invalid portrait replacement');validateCharacterPortraits(c.id,[{...slot,bytes:c.bytes}]);value='"'+portraitPath(c.id,slot.category,slot.size)+'"';}
  else if(c.bytes!==undefined)throw Error('Unexpected portrait payload');
  else if(originalPoliticalRole(c.field)){next=patchPolitical(next,c.id,originalPoliticalRole(c.field)!,value);continue;}
  else if(lifecycleRole(c.field)){next=patchLifecycle(next,c.id,lifecycleRole(c.field)!,value);continue;}
  else if(originalTraitRole(c.field)){const ids=originalTraitIds(value);value=ids.length?'{ '+ids.join(' ')+' }':'{ }';const node=traitNode(next,c.id,c.field)!;next=next.slice(0,node.valueStart)+value+next.slice(node.valueEnd);continue;}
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

export function stageOriginalPortraitBatch(before:readonly OriginalCharacterDraft[],path:string,original:string,id:string,changes:readonly OriginalCharacterChange[]):OriginalCharacterDraft[]{
 if(!changes.length||changes.length>6)throw Error('Invalid original portrait batch');
 const seen=new Set<string>();let next=[...before];
 for(const change of changes){if(change.id!==id||!originalPortraitSlot(change.field)||!change.bytes||seen.has(change.field))throw Error('Invalid or duplicate original portrait slot');seen.add(change.field);next=stageOriginalCharacter(next,path,original,change,id,change.field);}
 validateOriginalCharacterDrafts(next);return next;
}
