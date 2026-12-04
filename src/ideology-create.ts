import {directNode,parseScript} from './script-document.ts';
import {ContentRegistry} from './content-registry.ts';
import {validateIdeologyRules,type IdeologyRule} from './ideology-rules.ts';
import {validateIdeologyModifiers,type IdeologyModifier} from './ideology-modifiers.ts';
import {validateIdeologyAttributes,type IdeologyAttribute} from './ideology-attributes.ts';
import {validCreationName} from './country-create.ts';
export type IdeologyTypeDraft={id:string;name:string;description:string};
export type IdeologyDraft={id:string;name:string;description:string;color:string;types:IdeologyTypeDraft[];rules?:IdeologyRule[];modifiers?:IdeologyModifier[];attributes?:IdeologyAttribute[]};
export type IdeologyTypeExtension={path:string;original:string;group:string;type:IdeologyTypeDraft};
export const MAX_IDEOLOGY_TYPES=256;
const ident=(s:string)=>/^[a-z][a-z0-9_]{0,63}$/.test(s);
export function sourceIdeologyIds(raws:readonly string[]):{groups:string[];types:string[]}{
 const groups:string[]=[],types:string[]=[];
 for(const raw of raws)for(const root of parseScript(raw)){if(root.key!=='ideologies')continue;if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported ideology root');for(const group of root.children){if(!group.key||!group.children||group.operator!=='=')throw Error('Unsupported ideology group');groups.push(group.key);for(const block of group.children.filter(n=>n.key==='types')){if(!block.children||block.operator!=='=')throw Error('Unsupported ideology types');for(const type of block.children){if(!type.key||!type.children||type.operator!=='=')throw Error('Unsupported ideology type');types.push(type.key);}}}}
 return {groups,types};
}
export function validateIdeologyDrafts(source:{groups:readonly string[];types:readonly string[]},drafts:readonly IdeologyDraft[],extensions:readonly IdeologyTypeExtension[]=[]):ContentRegistry{
 if(drafts.length>100)throw Error('Too many ideology drafts');const ids=new Set([...source.groups,...source.types].map(x=>x.toLowerCase()));
 const loc=new Set<string>([...source.groups.flatMap(id=>[id,id+'_noun',id+'_desc']),...source.types.flatMap(id=>[id,id+'_desc'])].map(k=>k.toLowerCase()));let total=0;
 for(const d of drafts){
  validateIdeologyRules(d.rules??[]);validateIdeologyModifiers(d.modifiers??[]);validateIdeologyAttributes(d.attributes??[]);
  if(!ident(d.id)||!validCreationName(d.name)||!validCreationName(d.description)||!/^#[0-9a-f]{6}$/.test(d.color)||!Array.isArray(d.types)||!d.types.length||d.types.length>MAX_IDEOLOGY_TYPES)throw Error('Invalid ideology fields');
  total+=d.types.length;if(total>2000)throw Error('Too many ideology types');
  for(const ty of d.types)if(!ident(ty.id)||!validCreationName(ty.name)||!validCreationName(ty.description))throw Error('Invalid ideology type fields');
  for(const id of [d.id,...d.types.map(t=>t.id)]){if(ids.has(id.toLowerCase()))throw Error('Ideology ID collision: '+id);ids.add(id.toLowerCase());}
  for(const key of [d.id,d.id+'_noun',d.id+'_desc',...d.types.flatMap(t=>[t.id,t.id+'_desc'])]){if(loc.has(key))throw Error('Duplicate generated ideology localisation key: '+key);loc.add(key);}
 }
 const counts=new Map<string,number>(),baselines=new Map<string,string>();
 for(const e of extensions){
  if(!/^common\/ideologies\/[^/\\:\x00-\x1f]+\.txt$/i.test(e.path)||source.groups.filter(g=>g.toLowerCase()===e.group.toLowerCase()).length!==1||!source.groups.includes(e.group))throw Error('Invalid original ideology group');
  if(baselines.has(e.path)&&baselines.get(e.path)!==e.original)throw Error('Conflicting ideology source');baselines.set(e.path,e.original);
  const block=directNode(e.original,['ideologies',e.group,'types']);if(!block?.children||e.original[block.valueStart]!=='{')throw Error('Existing plain types block required');
  const t=e.type;const n=(counts.get(e.group)??0)+1;counts.set(e.group,n);if(++total>2000||n>MAX_IDEOLOGY_TYPES||!ident(t.id)||!validCreationName(t.name)||!validCreationName(t.description)||ids.has(t.id))throw Error('Invalid or colliding ideology type');
  ids.add(t.id);for(const key of [t.id,t.id+'_desc']){if(loc.has(key))throw Error('Duplicate generated ideology localisation key: '+key);loc.add(key);}
 }
 return new ContentRegistry([...source.groups.filter((x,_i,a)=>a.filter(y=>y.toLowerCase()===x.toLowerCase()).length===1).map(id=>({domain:'ideology' as const,id,origin:'source' as const})),...source.types.filter((x,_i,a)=>a.filter(y=>y.toLowerCase()===x.toLowerCase()).length===1).map(id=>({domain:'ideology_type' as const,id,origin:'source' as const})),...drafts.flatMap(d=>[{domain:'ideology' as const,id:d.id,label:d.name,origin:'draft' as const},...d.types.map(t=>({domain:'ideology_type' as const,id:t.id,label:t.name,origin:'draft' as const}))]),...extensions.map(e=>({domain:'ideology_type' as const,id:e.type.id,label:e.type.name,origin:'draft' as const,path:e.path}))]);
}
