import {parseScript,type ScriptNode} from './script-document.ts';
import {literalReference,validImagePath,spriteBindings} from './asset-catalog.ts';
export type GfxSource={path:string;raw:string};
export type GfxEditRequest={name:string;texture:string;mode:'create'|'replace';expected?:{path:string;texture:string}};
export type GfxEditPlan={path:string;before:string|null;after:string;name:string;texture:string;sharedTextureNames:string[];skippedSources:string[]};
// Deliberately limited to literal, single-frame spriteType declarations. No file writes.
const spriteName=(s:string)=>/^GFX_[A-Za-z0-9_]{1,120}$/.test(s);
const texturePath=(s:string)=>validImagePath(s)&&/^gfx\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+\.(tga|dds|png)$/i.test(s)&&!s.includes('"');
const gfxPath=(s:string)=>/^interface\/(?:[A-Za-z0-9_. -]+\/)*[A-Za-z0-9_. -]+\.gfx$/i.test(s)&&s.split('/').every(x=>x!=='.'&&x!=='..'&&!/[. ]$/.test(x));
const key=(s:string)=>s.toLowerCase();
// A malformed unrelated source cannot be edited. A conservative raw name match
// blocks the requested operation even if a parser cannot establish its identity.
function rootsForName(source:GfxSource,name:string,skipped?:string[]):ScriptNode[]{try{return parseScript(source.raw);}catch(error){if(key(source.raw).includes(key(name)))throw Error('Requested GFX name occurs in malformed source: '+source.path);skipped?.push(source.path);return [];}}
function uniqueScalar(nodes:ScriptNode[],name:string,raw:string){
 const list=nodes.filter(n=>n.key===name);
 if(list.length!==1||list[0].operator!=='='||list[0].children)throw Error('Unsupported or ambiguous GFX field: '+name);
 const node=list[0];return {node,value:literalReference(raw.slice(node.valueStart,node.valueEnd))};
}
export function planGfxEdit(sources:readonly GfxSource[],request:GfxEditRequest,inventoryComplete:boolean,output='interface/hoi4_editor_generated.gfx'):GfxEditPlan{
 if(!inventoryComplete)throw Error('Incomplete GFX inventory');
 if(!spriteName(request.name)||!texturePath(request.texture)||!gfxPath(output)||!['create','replace'].includes(request.mode))throw Error('Invalid GFX edit identity');
 if(sources.length>2000||sources.reduce((n,s)=>n+s.raw.length,0)>64*1024*1024)throw Error('GFX planning limit exceeded');
 const seen=new Set<string>(),hits:{source:GfxSource;texture:string;node:ScriptNode;plain:boolean}[]=[],shared=new Set<string>(),skippedSources:string[]=[];
 for(const source of sources){
  if(!gfxPath(source.path)||seen.has(key(source.path)))throw Error('Invalid or duplicate GFX source');
  seen.add(key(source.path));
  // Inspect all named blocks in spriteTypes, including unsupported sprite kinds, to detect collisions.
  for(const root of rootsForName(source,request.name,skippedSources)){
   if(key(root.key??'')!=='spritetypes')continue;
   if(!root.children||root.operator!=='='||source.raw[root.valueStart]!=='{')throw Error('Unsupported spriteTypes root');
   for(const block of root.children){
    if(!block.children)continue;
    const names=block.children.filter(n=>key(n.key??'')==='name');
    if(!names.length)continue;
    if(names.length!==1||names[0].key!=='name')throw Error('Ambiguous GFX name');
    const name=uniqueScalar(block.children,'name',source.raw).value;
    const textures=block.children.filter(n=>key(n.key??'')==='texturefile');
    let t:{node:ScriptNode;value:string}|undefined;
    if(textures.length===1&&textures[0].key==='texturefile'&&textures[0].operator==='='&&!textures[0].children)t=uniqueScalar(block.children,'texturefile',source.raw);
    if(t&&key(t.value)===key(request.texture)&&key(name)!==key(request.name))shared.add(name);
    if(key(name)!==key(request.name))continue;
    if(!t)throw Error('Unsupported target texture binding');
    const frames=block.children.filter(n=>key(n.key??'')==='noofframes');
    const plain=key(block.key??'')==='spritetype'&&block.operator==='='&&source.raw[block.valueStart]==='{'&&(frames.length===0||frames.length===1&&frames[0].key==='noOfFrames'&&uniqueScalar(block.children,'noOfFrames',source.raw).value==='1');
    hits.push({source,texture:t.value,node:t.node,plain});
   }
  }
 }
 const sharedTextureNames=[...shared].sort();
 if(request.mode==='create'){
  if(hits.length||seen.has(key(output))||request.expected)throw Error('GFX name or output path collision');
  const after='spriteTypes = {\n\tspriteType = {\n\t\tname = "'+request.name+'"\n\t\ttexturefile = "'+request.texture+'"\n\t}\n}\n';
  parseScript(after);return {path:output,before:null,after,name:request.name,texture:request.texture,sharedTextureNames,skippedSources};
 }
 if(hits.length!==1||!hits[0].plain||!request.expected)throw Error('Missing, ambiguous or unsupported GFX replacement');
 const hit=hits[0];
 if(hit.source.path!==request.expected.path||hit.texture!==request.expected.texture)throw Error('Stale GFX binding');
 const before=hit.source.raw,after=before.slice(0,hit.node.valueStart)+'"'+request.texture+'"'+before.slice(hit.node.valueEnd);
 parseScript(after);return {path:hit.source.path,before,after,name:request.name,texture:request.texture,sharedTextureNames,skippedSources};
}

export function planGfxForExistingTexture(sources:readonly GfxSource[],images:readonly {path:string}[],request:GfxEditRequest,complete:boolean):GfxEditPlan{
 if(!complete)throw Error('Incomplete source inventory');
 const matches=images.filter(x=>key(x.path)===key(request.texture));
 if(matches.length!==1||matches[0].path!==request.texture)throw Error('Missing or ambiguous exact texture path');
 return planGfxEdit(sources,request,true);
}

export function planExistingGfxReplacement(sources:readonly GfxSource[],images:readonly {path:string}[],name:string,texture:string,complete:boolean):GfxEditPlan{
 if(!complete)throw Error('Incomplete source inventory');
 const hits=sources.flatMap(s=>{try{return spriteBindings(s.raw,s.path).bindings;}catch{rootsForName(s,name);return [];}}).filter(b=>key(b.name)===key(name));
 if(hits.length!==1||hits[0].name!==name||hits[0].frames!==1||hits[0].texture===texture)throw Error('Missing, ambiguous, unchanged or unsupported GFX replacement');
 // Match the native conservative replacement grammar, not the broader preview parser.
 const source=sources.find(s=>s.path===hits[0].source)!;
 const blocks=parseScript(source.raw).filter(n=>key(n.key??'')==='spritetypes').flatMap(n=>n.children??[]).filter(n=>key(n.key??'')==='spritetype'&&n.children&&scalarName(n.children,source.raw)===name);
 if(blocks.length!==1||blocks[0].children!.some(n=>!['name','texturefile','noOfFrames'].includes(n.key??''))||!uniqueScalar(blocks[0].children!,'texturefile',source.raw).node||!source.raw.slice(uniqueScalar(blocks[0].children!,'texturefile',source.raw).node.valueStart,uniqueScalar(blocks[0].children!,'texturefile',source.raw).node.valueEnd).startsWith('"'))throw Error('Unsupported replacement fields');
 return planGfxForExistingTexture(sources,images,{mode:'replace',name,texture,expected:{path:hits[0].source,texture:hits[0].texture}},true);
}
function scalarName(nodes:ScriptNode[],raw:string):string|undefined{try{return uniqueScalar(nodes,'name',raw).value;}catch{return undefined;}}
