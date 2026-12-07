import {FLAG_SIZES,flagStem} from './country-flags.ts';
import {literalReference,type AssetSource,type AssetResolution} from './asset-catalog.ts';
import {pngDimensions,jpegDimensions} from './image-decode.ts';

export type ImageMetadata={width:number;height:number;format:string;mipLevels:number};
// Header metadata is descriptive, not a successful decode or an export validator.
export function imageMetadata(path:string,bytes:Uint8Array):ImageMetadata{
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const u=(n:number)=>v.getUint32(n,true);
 let width:number,height:number,format:string,mipLevels=1;
 if(/\.dds$/i.test(path)){
  if(bytes.length<128||u(0)!==0x20534444||u(4)!==124||u(76)!==32)throw Error('Invalid DDS header');
  width=u(16);height=u(12);mipLevels=Math.max(1,u(28));
  if(u(80)&4){
   const four=String.fromCharCode(...bytes.subarray(84,88));
   if(four==='DX10'){if(bytes.length<148)throw Error('Truncated DX10 header');format='DDS DXGI '+u(128);}
   else format='DDS '+four.replace(/[^\x20-\x7e]/g,'?');
  }else format='DDS '+u(88)+'-bit';
 }else if(/\.tga$/i.test(path)){
  if(bytes.length<18||![2,10].includes(bytes[2])||bytes[1]!==0)throw Error('Unsupported TGA header');
  width=v.getUint16(12,true);height=v.getUint16(14,true);format='TGA '+bytes[16]+'-bit';
 }else if(/\.png$/i.test(path)){({width,height}=pngDimensions(bytes));format='PNG';}
 else if(/\.jpe?g$/i.test(path)){({width,height}=jpegDimensions(bytes));format='JPEG';}
 else throw Error('Unsupported image extension');
 if(!width||!height||!Number.isSafeInteger(width*height)||mipLevels>1+Math.floor(Math.log2(Math.max(width,height))))throw Error('Invalid image metadata');
 return {width,height,format,mipLevels};
}

export type FlagVariant={size:'large'|'medium'|'small';width:number;height:number;paths:string[]};
export type FlagVariantSet={stem:string;slots:FlagVariant[]};
// Match only the documented flag folders and exact stem. Never strip ideology/cosmetic suffixes.
export function flagVariantSets(sources:readonly AssetSource[]):FlagVariantSet[]{
 const sets=new Map<string,FlagVariantSet>();
 for(const {path} of sources){
  const m=/^gfx\/flags\/(?:(medium|small)\/)?([A-Za-z0-9_]+)\.tga$/i.exec(path);
  if(!m)continue;
  const key=m[2].toLowerCase();
  let set=sets.get(key);
  if(!set){set={stem:m[2],slots:FLAG_SIZES.map((s,i)=>({size:(['large','medium','small'] as const)[i],width:s.width,height:s.height,paths:[]}))};sets.set(key,set);}
  set.slots[m[1]?.toLowerCase()==='small'?2:m[1]?1:0].paths.push(path);
 }
 return [...sets.values()].sort((a,b)=>a.stem.localeCompare(b.stem));
}
export type AssetSlot={label:string;reference:string;bytes?:readonly number[];frame?:number};
export type SlotLink={index:number;label:string;reference:string;state:'resolved'|'missing'|'ambiguous'|'unsupported'|'draft';path?:string;sharedSlots:number[]};
// Entity-local graph, not a global usage scan. Distinct roles can share a texture without sharing edit identity.
export function entityAssetLinks(slots:readonly AssetSlot[],resolve:(reference:string)=>AssetResolution):SlotLink[]{
 const counts=new Map<string,number>();
 // Frame selectors can legitimately share a label, but not a label/frame pair.
 const key=(s:AssetSlot)=>s.label+'\u0000'+(s.frame??'');
 for(const s of slots)counts.set(key(s),(counts.get(key(s))??0)+1);
 const links:SlotLink[]=slots.map((s,index)=>{
  const base={index,label:s.label,reference:literalReference(s.reference),sharedSlots:[] as number[]};
  if(counts.get(key(s))!==1)return {...base,state:'ambiguous'};
  if(s.bytes)return {...base,state:'draft'};
  const hit=resolve(s.reference);
  return hit.state==='resolved'?{...base,state:'resolved',path:hit.path}:{...base,state:hit.state};
 });
 const paths=new Map<string,number[]>();
 for(const link of links)if(link.path){const k=link.path.toLowerCase();const list=paths.get(k)??[];list.push(link.index);paths.set(k,list);}
 for(const link of links)if(link.path)link.sharedSlots=(paths.get(link.path.toLowerCase())??[]).filter(i=>i!==link.index);
 return links;
}

// Source path evidence only. The native complete-set validator remains authoritative for edits.
export function countryFlagVariants(sources:readonly AssetSource[],tag:string):FlagVariantSet[]{
 return flagVariantSets(sources).filter(set=>flagStem(tag,set.stem));
}
export function flagVariantStatus(set:FlagVariantSet):('present'|'missing'|'ambiguous')[]{
 return set.slots.map(s=>s.paths.length===1?'present':s.paths.length===0?'missing':'ambiguous');
}
export function slotDiagnosticCounts(links:readonly SlotLink[]){
 return {resolved:links.filter(x=>x.state==='resolved').length,draft:links.filter(x=>x.state==='draft').length,missing:links.filter(x=>x.state==='missing').length,ambiguous:links.filter(x=>x.state==='ambiguous').length,unsupported:links.filter(x=>x.state==='unsupported').length,shared:links.filter(x=>x.sharedSlots.length>0).length};
}

export type FlagMatrixRow={stem:string;kind:'base'|'ideology'|'variant';ideology?:string;set?:FlagVariantSet};
// Classify only exact country+registered ideology group identities. Unknown suffixes
// remain literal variants, not inferred cosmetic tags or ideology subtypes.
export function flagMatrixRows(tag:string,sets:readonly FlagVariantSet[],groups:readonly string[]):FlagMatrixRow[]{
 const source=new Map(sets.filter(s=>flagStem(tag,s.stem)).map(s=>[s.stem,s]));
 const expected=[...new Set(groups.filter(g=>/^[A-Za-z0-9_]+$/.test(g)&&flagStem(tag,tag+'_'+g)))].sort();
 const rows:FlagMatrixRow[]=[{stem:tag,kind:'base',set:source.get(tag)}];source.delete(tag);
 for(const ideology of expected){const stem=tag+'_'+ideology;rows.push({stem,kind:'ideology',ideology,set:source.get(stem)});source.delete(stem);}
 for(const [stem,set] of [...source].sort(([a],[b])=>a.localeCompare(b)))rows.push({stem,kind:'variant',set});
 return rows;
}
