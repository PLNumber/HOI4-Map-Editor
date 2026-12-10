import {parseScript,type ScriptNode} from './script-document.ts';
export type AssetSource={path:string;bytes:number};
export type AssetInventory={files:AssetSource[];warnings:string[]};
export type SpriteBinding={name:string;texture:string;source:string;frames:number|null};
export type AssetResolution={state:'resolved';path:string;origin:'source'|'draft';binding?:SpriteBinding}|{state:'missing'|'ambiguous'|'unsupported';reference:string};
export const validImagePath=(p:string)=>/^gfx\/[^\\:\x00-\x1f]+\.(dds|tga|png|jpe?g)$/i.test(p)&&p.split('/').every(s=>s&&s!=='.'&&s!=='..'&&!/[. ]$/.test(s));
export function literalReference(raw:string):string{
 const s=raw.trim();return s.startsWith('"')&&s.endsWith('"')?s.slice(1,-1):s;
}
function scalar(nodes:ScriptNode[],key:string,raw:string):string|undefined{
 const matches=nodes.filter(n=>n.key===key);if(matches.length!==1||matches[0].operator!=='='||matches[0].children)return undefined;
 return literalReference(raw.slice(matches[0].valueStart,matches[0].valueEnd));
}
export function spriteBindings(raw:string,source:string):{bindings:SpriteBinding[];issues:string[]}{
 const bindings:SpriteBinding[]=[],issues:string[]=[];
 for(const root of parseScript(raw)){
  if(root.key?.toLowerCase()!=='spritetypes'||!root.children)continue;
  for(const n of root.children){
   if(n.key?.toLowerCase()!=='spritetype'||!n.children)continue;
   const name=scalar(n.children,'name',raw),texture=scalar(n.children,'texturefile',raw);
   if(!name||!/^GFX_[A-Za-z0-9_.:-]+$/i.test(name)||!texture||!validImagePath(texture)){issues.push(source+': unsupported sprite '+(name??'?'));continue;}
   const frame=scalar(n.children,'noOfFrames',raw);
   const frames=frame===undefined?(n.children.some(c=>c.key==='noOfFrames')?null:1):/^[1-9]\d*$/.test(frame)&&Number.isSafeInteger(Number(frame))?Number(frame):null;
   bindings.push({name,texture,source,frames});
  }
 }
 return {bindings,issues};
}
export class AssetCatalog{
 private images=new Map<string,string[]>();private sprites=new Map<string,SpriteBinding[]>();
 constructor(sources:readonly AssetSource[],bindings:readonly SpriteBinding[]=[]){
  for(const source of sources){if(!validImagePath(source.path))continue;const k=source.path.toLowerCase();this.images.set(k,[...(this.images.get(k)??[]),source.path]);}
  for(const binding of bindings){const k=binding.name.toLowerCase();this.sprites.set(k,[...(this.sprites.get(k)??[]),binding]);}
 }
 resolve(raw:string,drafts:ReadonlySet<string>=new Set()):AssetResolution{
  const reference=literalReference(raw);
  let texture=reference,binding:SpriteBinding|undefined;
  if(/^GFX_/i.test(reference)){const entries=this.sprites.get(reference.toLowerCase())??[];if(entries.length!==1)return {state:entries.length?'ambiguous':'missing',reference};binding=entries[0];texture=binding.texture;}
  if(!validImagePath(texture))return {state:'unsupported',reference};
  const matches=this.images.get(texture.toLowerCase())??[],draftPaths=[...drafts].filter(p=>p.toLowerCase()===texture.toLowerCase());
  if(draftPaths.length>1||matches.length>1)return {state:'ambiguous',reference};
  if(draftPaths.length===1)return {state:'resolved',path:draftPaths[0],origin:'draft',binding};
  if(matches.length!==1)return {state:'missing',reference};
  return {state:'resolved',path:matches[0],origin:'source',binding};
 }
}
