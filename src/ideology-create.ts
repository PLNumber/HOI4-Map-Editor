import {parseScript} from './script-document.ts';
import {ContentRegistry} from './content-registry.ts';
import {validCreationName} from './country-create.ts';
export type IdeologyDraft={id:string;name:string;description:string;color:string;typeId:string;typeName:string};
const ident=(s:string)=>/^[a-z][a-z0-9_]{0,63}$/.test(s);
export function sourceIdeologyIds(raws:readonly string[]):{groups:string[];types:string[]}{
 const groups:string[]=[],types:string[]=[];
 for(const raw of raws)for(const root of parseScript(raw)){if(root.key!=='ideologies')continue;if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported ideology root');for(const group of root.children){if(!group.key||!group.children||group.operator!=='=')throw Error('Unsupported ideology group');groups.push(group.key);for(const block of group.children.filter(n=>n.key==='types')){if(!block.children||block.operator!=='=')throw Error('Unsupported ideology types');for(const type of block.children){if(!type.key||!type.children||type.operator!=='=')throw Error('Unsupported ideology type');types.push(type.key);}}}}
 return {groups,types};
}
export function validateIdeologyDrafts(source:{groups:readonly string[];types:readonly string[]},drafts:readonly IdeologyDraft[]):ContentRegistry{
 if(drafts.length>100)throw Error('Too many ideology drafts');const ids=new Set([...source.groups,...source.types].map(x=>x.toLowerCase()));
 for(const d of drafts){if(!ident(d.id)||!ident(d.typeId)||!validCreationName(d.name)||!validCreationName(d.typeName)||!validCreationName(d.description)||!/^#[0-9a-f]{6}$/.test(d.color))throw Error('Invalid ideology fields');for(const id of [d.id,d.typeId]){if(ids.has(id.toLowerCase()))throw Error('Ideology ID collision: '+id);ids.add(id.toLowerCase());}}
 return new ContentRegistry([...source.groups.filter((x,_i,a)=>a.filter(y=>y.toLowerCase()===x.toLowerCase()).length===1).map(id=>({domain:'ideology' as const,id,origin:'source' as const})),...source.types.filter((x,_i,a)=>a.filter(y=>y.toLowerCase()===x.toLowerCase()).length===1).map(id=>({domain:'ideology_type' as const,id,origin:'source' as const})),...drafts.flatMap(d=>[{domain:'ideology' as const,id:d.id,label:d.name,origin:'draft' as const},{domain:'ideology_type' as const,id:d.typeId,label:d.typeName,origin:'draft' as const}])]);
}
