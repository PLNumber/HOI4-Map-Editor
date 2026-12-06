import {directNode} from './script-document.ts';
import type {IdeologyDraft,IdeologyTypeExtension} from './ideology-create.ts';
export type IdeologyMember={id:string;name:string;origin:'source'|'draft';editable:boolean};
export function ideologyGroupMembers(group:string,raw:string|undefined,drafts:readonly IdeologyDraft[],extensions:readonly IdeologyTypeExtension[],displayName:(id:string)=>string|undefined=()=>undefined):IdeologyMember[]{
 const draft=drafts.find(d=>d.id===group);if(draft)return draft.types.map(t=>({id:t.id,name:t.name,origin:'draft',editable:true}));
 if(raw===undefined)return [];
 const n=directNode(raw,['ideologies',group,'types']);if(!n?.children)return [];
 const types=n.children.filter(t=>t.key&&t.children&&t.operator==='=').map(t=>({id:t.key!,name:displayName(t.key!)??'',origin:'source' as const,editable:false}));
 return [...types,...extensions.filter(e=>e.group===group).map(e=>({id:e.type.id,name:e.type.name,origin:'draft' as const,editable:true}))];
}
export function ideologyGroupSource(group:string,raw:string):string{const n=directNode(raw,['ideologies',group]);return n?raw.slice(n.start,n.end):'';}
export function ideologyIconMatches(group:string|undefined,memberIds:readonly string[],target:{domain:string;id:string}):boolean{return !group||(target.domain==='ideology'?target.id===group:target.domain==='ideology_type'&&memberIds.includes(target.id));}
export function ideologyValueRows(keys:readonly string[],original:(key:string)=>string|null,edited:(key:string)=>string|undefined){return keys.flatMap(key=>{const value=original(key);if(value===null)return [];const current=edited(key)??value;return [{key,original:value,current,changed:current!==value}];});}
