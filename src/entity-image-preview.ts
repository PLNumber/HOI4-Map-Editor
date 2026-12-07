import {AssetCatalog,spriteBindings,type AssetInventory,type SpriteBinding} from './asset-catalog.ts';
import {drawAssetPreview} from './asset-preview.ts';
import {entityAssetLinks,imageMetadata,slotDiagnosticCounts,countryFlagVariants,type SlotLink} from './asset-variants.ts';
export type ImageReference={label:string;reference:string;bytes?:number[];original?:string;frame?:number;expectedFrames?:number};
export type PreviewAsset={path:string;bytes:Uint8Array;origin:'source'|'draft';warning?:string;frames?:number|null};
type Loader={images:()=>Promise<AssetInventory>;sprites:()=>Promise<AssetInventory>;readSprite:(path:string)=>Promise<string>;readImage:(path:string)=>Promise<ArrayBuffer|number[]>};
export function entityAssetLoader(o:Loader){
 let images:Promise<AssetInventory>|undefined,sprites:Promise<{bindings:SpriteBinding[];partial:boolean}>|undefined;
 let directCatalog:AssetCatalog|undefined,spriteCatalog:AssetCatalog|undefined;
 function imageInventory(){if(!images)images=o.images().catch(e=>{images=undefined;throw e;});return images;}
 function spriteInventory(){
  if(!sprites)sprites=(async()=>{
   const data=await o.sprites(),bindings:SpriteBinding[]=[];let partial=!!data.warnings.length,total=0;const files=data.files.filter(f=>{total+=f.bytes;if(total>64*1024*1024){partial=true;return false;}return true;}).slice(0,2000);partial||=files.length!==data.files.length;
   let cursor=0;await Promise.all(Array.from({length:4},async()=>{while(cursor<files.length){const file=files[cursor++];try{const result=spriteBindings(await o.readSprite(file.path),file.path);bindings.push(...result.bindings);partial||=result.issues.length>0;}catch{partial=true;}}}));return {bindings,partial};
  })().catch(e=>{sprites=undefined;throw e;});return sprites;
 }
 async function catalogFor(usesSprite:boolean){
  const data=await imageInventory();
  const resolved=usesSprite?await spriteInventory():{bindings:[],partial:false};
  const catalog=usesSprite?(spriteCatalog??=new AssetCatalog(data.files,resolved.bindings)):(directCatalog??=new AssetCatalog(data.files));
  return {data,resolved,catalog};
 }
 const load=async(reference:string):Promise<PreviewAsset>=>{
  const {data,resolved,catalog}=await catalogFor(/^"?GFX_/i.test(reference.trim()));
  const hit=catalog.resolve(reference);
  if(hit.state!=='resolved')throw Error(hit.state+': '+reference+(resolved.partial?' (incomplete sprite inventory)':''));
  const raw=await o.readImage(hit.path);
  return {path:hit.path,bytes:new Uint8Array(raw),origin:'source',frames:hit.binding?.frames,warning:resolved.partial||data.warnings.length?'Incomplete source inventory':hit.binding&&hit.binding.frames!==1?'Texture sheet (not a cropped sprite)':undefined};
 };
 return Object.assign(load,{flagVariants:async(tag:string)=>{const data=await imageInventory();return {sets:countryFlagVariants(data.files,tag),partial:data.warnings.length>0};},links:async(items:readonly ImageReference[])=>{
  const {data,resolved,catalog}=await catalogFor(items.some(x=>!x.bytes&&/^"?GFX_/i.test(x.reference.trim())));
  return {slots:entityAssetLinks(items,reference=>catalog.resolve(reference)),partial:resolved.partial||data.warnings.length>0};
 }});
}
export function portraitReferences(rows:readonly string[]):ImageReference[]{
 return rows.flatMap(row=>{const index=row.indexOf(' = ');return index>0?[{label:row.slice(0,index),reference:row.slice(index+3)}]:[];});
}
export function entityImagePreview(label:(s:string)=>string,load:((reference:string)=>Promise<PreviewAsset>)&{links?:(items:readonly ImageReference[])=>Promise<{slots:SlotLink[];partial:boolean}>},width=156,height=210){
 const root=document.createElement('div');root.className='entity-image-preview';root.hidden=true;
 const select=document.createElement('select');select.setAttribute('aria-label',label('Image reference'));
 const pictures=document.createElement('div');pictures.className='entity-image-pictures';
 const note=document.createElement('small');note.setAttribute('role','status');const diagnostics=document.createElement('details'),summary=document.createElement('summary'),diagnosticList=document.createElement('ul');diagnostics.hidden=true;diagnostics.append(summary,diagnosticList);root.append(select,pictures,note,diagnostics);
 let refs:ImageReference[]=[],ticket=0,selection=0,links:SlotLink[]=[];
 function reset(){ticket++;selection++;links=[];refs=[];diagnostics.hidden=true;diagnostics.open=false;summary.textContent='';diagnosticList.replaceChildren();select.replaceChildren();pictures.replaceChildren();note.textContent='';root.hidden=true;}
 async function show(){
  const id=++ticket,index=Number(select.value),item=refs[index];pictures.replaceChildren();note.textContent='';if(!item)return;
  if(refs.filter(x=>x.label===item.label&&x.frame===item.frame).length!==1){note.textContent=label('Ambiguous image slot');return;}
  const render=async(reference:string,bytes?:number[])=>{
   const image=bytes?{path:'gfx/editor_preview.tga',bytes:Uint8Array.from(bytes),origin:'draft' as const}:await load(reference);
   const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
   const frame=item.frame===undefined?undefined:{frames:'frames' in image&&typeof image.frames==='number'&&image.frames===item.expectedFrames?image.frames:0,index:item.frame};
   const dimensions=await drawAssetPreview(canvas,image.path,image.bytes,frame);
   let metadata='';try{const m=imageMetadata(image.path,image.bytes);metadata=' · '+m.format+(m.mipLevels>1?' · mip '+m.mipLevels:'');}catch{/* successful preview remains authoritative */}
   const card=document.createElement('figure'),caption=document.createElement('figcaption');caption.textContent=label(image.origin==='draft'?'Session draft':'Original image')+' · '+dimensions.width+'×'+dimensions.height;caption.title=caption.textContent+metadata;card.title=image.path;card.append(canvas,caption);return {card,warning:'warning' in image&&(!frame||image.warning!=='Texture sheet (not a cropped sprite)')?image.warning:undefined};
  };
  note.textContent=label('Loading image…');
  const results=await Promise.allSettled([...(item.original?[render(item.original)]:[]),render(item.reference,item.bytes)]);
  if(id!==ticket)return;const messages:string[]=[];
  for(const result of results){if(result.status==='fulfilled'){pictures.append(result.value.card);if(result.value.warning)messages.push(label(result.value.warning));}else messages.push(label('Image preview unavailable')+': '+String(result.reason));}
  const shared=links[index]?.sharedSlots.length??0;if(shared)messages.push(label('Shared image slots')+': '+(shared+1));
  note.textContent=[...new Set(messages)].join(' · ');note.title=note.textContent;
 }
 function set(items:readonly ImageReference[],preferred?:string){
  reset();refs=items.map(x=>({...x}));if(!refs.length)return;root.hidden=false;
  refs.forEach((r,i)=>{const opt=new Option(label(r.label),String(i));select.append(opt);});
  const i=refs.findIndex(r=>r.label===preferred);select.selectedIndex=i>=0?i:0;select.hidden=refs.length===1;void show();
  const generation=selection;if(load.links)void load.links(refs).then(result=>{if(generation!==selection)return;links=result.slots;const counts=slotDiagnosticCounts(links);const issues=counts.missing+counts.ambiguous+counts.unsupported;diagnostics.hidden=!issues&&!counts.shared&&!result.partial;summary.textContent=label('Image references')+' · '+(counts.resolved+counts.draft)+'/'+links.length+(issues?' · ⚠ '+issues:'')+(result.partial?' · '+label('Incomplete source inventory'):'');for(const link of links){const option=select.options[link.index];const status=link.state==='resolved'||link.state==='draft'?'':label(link.state==='missing'?'Missing image':link.state==='ambiguous'?'Ambiguous image slot':'Unsupported image reference');if(option){option.textContent=label(link.label)+(status?' · ⚠ '+status:'')+(link.sharedSlots.length?' · '+(link.sharedSlots.length+1)+'×':'');}if(status||link.sharedSlots.length){const li=document.createElement('li');li.textContent=label(link.label)+' · '+(status||label('Shared image slots')+': '+(link.sharedSlots.length+1));li.title=link.reference+(link.path?' → '+link.path:'');diagnosticList.append(li);}}const selected=links[Number(select.value)];if(selected?.sharedSlots.length){const message=label('Shared image slots')+': '+(selected.sharedSlots.length+1);if(!note.textContent?.includes(message)){note.textContent=[note.textContent,message].filter(Boolean).join(' · ');note.title=note.textContent;}}}).catch(()=>{/* normal per-slot preview still reports errors */});
 }
 select.addEventListener('change',()=>void show());return {root,set,reset};
}
