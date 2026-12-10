import {parseScript,type ScriptNode} from './script-document.ts';
import {previewIdeaChange} from './idea-preview-edit.ts';
import {patchContentScript,patchContentGroup,patchConditionalEffect,patchConditionalGroup,structuralModifierKeys} from './content-script-edit.ts';
import {previewCreateIdea,previewDuplicateIdea} from './idea-structure.ts';
import {focusLayout,FOCUS_NODE_LIMIT} from './focus-layout.ts';
import {patchFocusTransition} from './focus-transition.ts';
import {previewCreateFocus,previewDuplicateFocus,structuralFocusIcon} from './focus-structure-preview.ts';
import {previewFocusRelation,structuralFocusRelation,type FocusRelationKind} from './focus-relations.ts';
import {validateContentSpriteChange} from './content-icon.ts';
import {isContentLoc,contentLocPath,contentLocKey,upsertContentLoc} from './content-localisation.ts';
import {patchOriginalTrait,type OriginalTraitKind} from './original-trait-edit.ts';
export type ContentChange={kind:'focus'|'idea'|OriginalTraitKind;container:string;id:string;field:string;value:string};
export type ContentDraft={path:string;original:string;modified:string;changes:ContentChange[]};
const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
const number=(s:string,positive:boolean)=>/^[+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(s)&&Number.isFinite(Number(s))&&Number(s)<=10000&&(!positive||Number(s)>0);
export function contentPath(path:string,kind:ContentChange['kind'],field='',container=''){
 if(kind==='country_trait'||kind==='unit_trait')return container==='leader_traits'&&(kind==='country_trait'?/^common\/country_leader\/[A-Za-z0-9_. -]+\.txt$/:/^common\/unit_leader\/[A-Za-z0-9_. -]+\.txt$/).test(path);
 if(isContentLoc(field))return contentLocPath(path,kind,container);
 return (kind==='focus'?/^common\/national_focus\/[A-Za-z0-9_. -]+\.txt$/:/^common\/ideas\/[A-Za-z0-9_. -]+\.txt$/).test(path)&&!path.split('/').some(p=>p==='.'||p==='..'||/[. ]$/.test(p));
}
function unique(raw:string,nodes:ScriptNode[],key:string,value?:string):ScriptNode{
 const matches=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase()&&(value===undefined||n.children?.some(c=>c.key?.toLowerCase()==='id'&&raw.slice(c.valueStart,c.valueEnd).toLowerCase()===value.toLowerCase())));
 if(matches.length!==1||matches[0].key!==key||matches[0].operator!=='=')throw Error('Unique direct content field required: '+key);
 const n=matches[0];
 if(value!==undefined){const id=unique(raw,n.children??[],'id');if(id.children||raw.slice(id.valueStart,id.valueEnd)!==value)throw Error('Exact content identity required');}
 return n;
}
function plain(raw:string,n:ScriptNode){if(!n.children||raw[n.valueStart]!=='{')throw Error('Expected plain content block');return n.children;}
export function patchFocusCost(raw:string,tree:string,id:string,value:string){
 if(!number(value,true))throw Error('Invalid focus cost');
 const root=unique(raw,parseScript(raw),'focus_tree',tree),focus=unique(raw,plain(raw,root),'focus',id),cost=unique(raw,plain(raw,focus),'cost');
 if(cost.children||!number(raw.slice(cost.valueStart,cost.valueEnd),true))throw Error('Existing literal focus cost required');
 return raw.slice(0,cost.valueStart)+value+raw.slice(cost.valueEnd);
}
function coordinatePair(value:string):[string,string]{
 const parts=value.split(',');if(parts.length!==2||parts.some(p=>!/^[-+]?\d+$/.test(p)||!Number.isSafeInteger(Number(p))||Math.abs(Number(p))>10000))throw Error('Invalid focus coordinate pair');
 return [parts[0],parts[1]];
}
function completeLayout(raw:string){
 const layout=focusLayout(raw);if(!layout.nodes.length||layout.nodes.length>FOCUS_NODE_LIMIT||layout.positions.size!==layout.nodes.length||layout.nodes.some(n=>n.issues.length))throw Error('Complete unambiguous focus layout required');
 return layout;
}
export function patchFocusPosition(raw:string,tree:string,id:string,value:string){
 const [x,y]=coordinatePair(value),root=unique(raw,parseScript(raw),'focus_tree',tree),children=plain(raw,root),focus=unique(raw,children,'focus',id),fields=plain(raw,focus),xs=unique(raw,fields,'x'),ys=unique(raw,fields,'y');
 if(xs.children||ys.children)throw Error('Existing literal coordinate pair required');
 coordinatePair(raw.slice(xs.valueStart,xs.valueEnd)+','+raw.slice(ys.valueStart,ys.valueEnd));
 // All nodes must be supported direct focus definitions; do not infer external/shared placement.
 const check=(text:string)=>{const layout=completeLayout(text);const roots=parseScript(text),nodes=roots[0].children!.filter(n=>n.key?.toLowerCase()==='focus');if(nodes.length!==layout.nodes.length||nodes.some(n=>n.key!=='focus'||!n.children||n.operator!=='='))throw Error('Unsupported focus definition');for(const n of nodes){const f=plain(text,n);for(const k of ['id','x','y']){const field=unique(text,f,k);if(field.children)throw Error('Unsupported focus field');}if(f.some(c=>c.key?.toLowerCase()==='relative_position_id')){const rel=unique(text,f,'relative_position_id');if(rel.children)throw Error('Unsupported relative position');}}return layout;};
 const oldTree=raw.slice(root.start,root.end);check(oldTree);
 let next=raw;
 for(const [n,v] of ([[xs,x],[ys,y]] as [ScriptNode,string][]).sort((a,b)=>b[0].valueStart-a[0].valueStart))next=next.slice(0,n.valueStart)+v+next.slice(n.valueEnd);
 const nextRoot=unique(next,parseScript(next),'focus_tree',tree);check(next.slice(nextRoot.start,nextRoot.end));return next;
}
function patchFocusIcon(raw:string,tree:string,id:string,value:string){
 const root=unique(raw,parseScript(raw),'focus_tree',tree),focus=unique(raw,plain(raw,root),'focus',id),icon=unique(raw,plain(raw,focus),'icon');
 if(icon.children)throw Error('Existing literal focus icon required');
 validateContentSpriteChange('focus',raw.slice(icon.valueStart,icon.valueEnd),value);
 return raw.slice(0,icon.valueStart)+value+raw.slice(icon.valueEnd);
}
export function isIdeaInsertion(c:ContentChange){return c.kind==='idea'&&['idea_create','idea_duplicate'].includes(c.field);}
export function isContentInsertion(c:ContentChange){return isFocusInsertion(c)||isIdeaInsertion(c);}
export function isFocusInsertion(c:ContentChange){return c.kind==='focus'&&['focus_create','focus_duplicate'].includes(c.field);}
function patchFocusInsertion(raw:string,c:ContentChange){
 if(!symbol.test(c.container)||!symbol.test(c.id)||c.value.length>320)throw Error('Invalid structural focus identity');
 const parts=c.value.split(',');
 if(c.field==='focus_create'&&parts.length===4){
  const [x,y]=coordinatePair(parts[0]+','+parts[1]);
  return previewCreateFocus(raw,c.container,c.id,{x:Number(x),y:Number(y)},parts[3],parts[2]);
 }
 if(c.field==='focus_duplicate'&&parts.length===3&&symbol.test(parts[0])){
  const [x,y]=coordinatePair(parts[1]+','+parts[2]);
  structuralFocusIcon(raw,c.container,parts[0]);
  return previewDuplicateFocus(raw,c.container,parts[0],c.id,{x:Number(x),y:Number(y)});
 }
 throw Error('Invalid structural focus operation');
}
export function patchContent(raw:string,change:ContentChange){
 if(change.kind==='focus'&&change.field.startsWith('transition.'))return patchFocusTransition(raw,change.container,change.id,change.field.slice(11),change.value);
 if(isFocusInsertion(change))return patchFocusInsertion(raw,change);
 if(isIdeaInsertion(change)){
  if(change.container!=='country'||change.value.length>128)throw Error('Unsupported national spirit operation');
  return change.field==='idea_create'?previewCreateIdea(raw,change.id,change.value):previewDuplicateIdea(raw,change.value,change.id);
 }
 if(change.kind==='country_trait'||change.kind==='unit_trait'){if(change.container!=='leader_traits')throw Error('Invalid trait root');return patchOriginalTrait(raw,change.kind,change.id,change.field,change.value);}
 if(isContentLoc(change.field))return upsertContentLoc(raw,change.container,change.id,change.field,change.value);
 if(change.kind==='idea'&&change.container==='country'&&change.field.startsWith('modifier.')&&structuralModifierKeys.includes(change.field.slice(9)))return patchContentScript(raw,change.kind,change.container,change.id,change.field,change.value);
 if(change.field.startsWith('script_if_group.'))return patchConditionalGroup(raw,change.kind,change.container,change.id,change.field,change.value);
 if(change.field.startsWith('script_if.'))return patchConditionalEffect(raw,change.kind,change.container,change.id,change.field,change.value);
 if(change.field.startsWith('script_group.'))return patchContentGroup(raw,change.kind,change.container,change.id,change.field,change.value);
 if(change.field.startsWith('script.modifier.'))throw Error('Use canonical modifier field identity');
 if(change.field.startsWith('script.'))return patchContentScript(raw,change.kind,change.container,change.id,change.field,change.value);
 if(!symbol.test(change.container)||!symbol.test(change.id)||change.value.length>(change.kind==='focus'&&change.field.startsWith('relation_structure.')?135:['icon','picture'].includes(change.field)||change.field.startsWith('relation.')?128:32))throw Error('Invalid content change');
 if(change.kind==='focus'&&change.field.startsWith('relation_structure.')){
  const match=/^relation_structure\.(prerequisite|mutually_exclusive)\.([A-Za-z0-9_][A-Za-z0-9_.:-]{0,127})$/.exec(change.field);
  if(!match)throw Error('Invalid structural relation identity');
  return structuralFocusRelation(raw,change.container,change.id,match[1] as FocusRelationKind,match[2],change.value,'provisional');
 }
 if(change.kind==='focus'&&change.field.startsWith('relation.')){
  const match=/^relation\.(prerequisite|mutually_exclusive)\.(0|[1-9]\d?)\.(0|[1-9]\d?)$/.exec(change.field);
  if(!match||Number(match[2])>=64||Number(match[3])>=64)throw Error('Invalid focus relation slot');
  return previewFocusRelation(raw,change.container,change.id,match[1] as FocusRelationKind,Number(match[2]),Number(match[3]),change.value,'provisional');
 }
 if(change.kind==='focus'&&change.field==='icon')return patchFocusIcon(raw,change.container,change.id,change.value);
 if(change.kind==='focus'&&change.field==='position')return patchFocusPosition(raw,change.container,change.id,change.value);
 if(change.kind==='focus'&&change.field==='cost')return patchFocusCost(raw,change.container,change.id,change.value);
 if(change.kind==='idea'&&/^(?:cost|removal_cost|picture|modifier\.[A-Za-z0-9_]+)$/.test(change.field))return previewIdeaChange(raw,change.container,change.id,change.field,change.value);
 throw Error('Unsupported content change');
}
function relationFamily(c:ContentChange){const match=/^(relation|relation_structure)\.(prerequisite|mutually_exclusive)\./.exec(c.field);return c.kind==='focus'&&match?{key:[c.container,c.id,match[2]].map(x=>x.toLowerCase()).join('\0'),mode:match[1]}:undefined;}
const identity=(c:ContentChange)=>[c.kind,c.container,c.id,c.field].map(s=>s.toLowerCase()).join('\0');
export function validateContentDrafts(input:readonly ContentDraft[]):ContentDraft[]{
 if(!Array.isArray(input)||input.length>32)throw Error('Too many content files');const paths=new Set<string>(),locKeys=new Set<string>(),newFocusIds=new Set<string>();let size=0;
 for(const d of input){
  if(!d||typeof d.path!=='string'||typeof d.original!=='string'||typeof d.modified!=='string'||!Array.isArray(d.changes)||!d.changes.length||d.changes.length>128||paths.has(d.path.toLowerCase())||d.original===d.modified)throw Error('Invalid content draft');
  paths.add(d.path.toLowerCase());size+=new TextEncoder().encode(d.original).length+new TextEncoder().encode(d.modified).length;if(size>32*1024*1024)throw Error('Content draft size limit');
  let raw=d.original;const seen=new Set<string>(),relationModes=new Map<string,string>();
  for(const c of d.changes){if(!c||Object.keys(c).length!==5||!['focus','idea','country_trait','unit_trait'].includes(c.kind)||!contentPath(d.path,c.kind,c.field,c.container)||[c.container,c.id,c.field,c.value].some(s=>typeof s!=='string')||seen.has(identity(c)))throw Error('Invalid or duplicate content change');seen.add(identity(c));if(isContentInsertion(c)){const id=c.kind+'\0'+c.id.toLowerCase();if(newFocusIds.has(id))throw Error('Duplicate project content ID');newFocusIds.add(id);}const family=relationFamily(c);if(family){const prior=relationModes.get(family.key);if(prior&&prior!==family.mode)throw Error('Restore slot edits before structural relation changes');relationModes.set(family.key,family.mode);}if(c.kind!==d.changes[0].kind)throw Error('Mixed content domain');if(isContentLoc(c.field)){const key=c.container+'\0'+contentLocKey(c.id,c.field).toLowerCase();if(locKeys.has(key))throw Error('Duplicate localisation key');locKeys.add(key);}const next=patchContent(raw,c);if(next===raw)throw Error('Unchanged content field');raw=next;}
  if(raw!==d.modified)throw Error('Content draft replay mismatch');
 }
 return [...input];
}
// Removing a project-only definition is a journal restoration, not deletion of vanilla.
export function stagedContentInsertion(drafts:readonly ContentDraft[],path:string,kind:'focus'|'idea',container:string,id:string){
 return drafts.find(d=>d.path===path)?.changes.find(c=>isContentInsertion(c)&&c.kind===kind&&c.container===container&&c.id===id);
}
function containsContentIdentity(text:string,id:string){
 const target=id.toLowerCase();
 return text.split(/[^A-Za-z0-9_.:-]+/).some(token=>token.toLowerCase()===target||token.toLowerCase()===target+'_desc');
}
export function stageContentChange(before:readonly ContentDraft[],path:string,original:string,change:ContentChange,restore=false):ContentDraft[]{
 if(!contentPath(path,change.kind,change.field,change.container))throw Error('Unsupported content path');
 const old=before.find(d=>d.path.toLowerCase()===path.toLowerCase());
 if(old&&(old.path!==path||old.original!==original))throw Error('Stale content baseline');
 const prior=old?.changes??[],index=prior.findIndex(c=>identity(c)===identity(change));
 // Update in the original replay position: descendants must follow their parents.
 const at=index<0?prior.length:index;
 const changes=prior.slice(0,at);
 const baseline=changes.reduce((raw,c)=>patchContent(raw,c),original);
 if(!restore&&patchContent(baseline,change)!==baseline)changes.push({...change});
 changes.push(...prior.slice(index<0?at:at+1));
 const modified=changes.reduce((raw,c)=>patchContent(raw,c),original);
 if(restore&&isContentInsertion(change)&&old?.changes.some(c=>identity(c)===identity(change))){
  const target=change.id.toLowerCase();
  if(before.some(d=>d.changes.some(c=>identity(c)!==identity(change)&&c.kind===change.kind&&c.id.toLowerCase()===target)))throw Error('Restore dependent project fields and localisation first');
  if(containsContentIdentity(modified,change.id)||before.some(d=>d!==old&&containsContentIdentity(d.modified,change.id)))throw Error('Project content still references this ID');
 }
 const next=modified===original?undefined:{path,original,modified,changes};
 return validateContentDrafts(old?before.flatMap(d=>d===old?(next?[next]:[]):[d]):[...before,...(next?[next]:[])]);
}
export function contentDraftFromPayload(raw:string):ContentDraft[]|undefined{
 const value=JSON.parse(raw) as Record<string,unknown>;if(!Object.prototype.hasOwnProperty.call(value,'contentEdits'))return undefined;
 if(!Array.isArray(value.contentEdits)||!value.contentEdits.length)throw Error('Nonempty content drafts required');return validateContentDrafts(value.contentEdits as ContentDraft[]);
}
