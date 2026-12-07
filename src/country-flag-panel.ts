import {IMAGE_ACCEPT,prepareImageImport} from './image-import.ts';
import {FLAG_SIZES,decodeFlagTga,type FlagSet} from './country-flags.ts';
import {imageFitControls} from './image-fit-controls.ts';
import {flagVariantStatus,type FlagVariantSet} from './asset-variants.ts';
type Options={label:(key:string)=>string;onPreview?:(bytes:number[]|undefined,origin:'source'|'draft'|'prepared')=>void;list:(tag:string)=>Promise<string[]>;inventory:(tag:string)=>Promise<{sets:FlagVariantSet[];partial:boolean}>;readImage:(path:string)=>Promise<Uint8Array>;read:(tag:string,stem:string)=>Promise<number[][]>;draft:(stem:string)=>FlagSet|undefined;apply:(tag:string,stem:string,original:number[][],current:number[][],modified:number[][])=>void;restore:(stem:string)=>void;editable:()=>boolean};
export function countryFlagPanel(options:Options){
 const root=document.createElement('fieldset');root.hidden=true;
 const legend=document.createElement('legend');legend.textContent=options.label('Country flags');
 const variants=document.createElement('select');variants.setAttribute('aria-label',options.label('Flag variant'));
 const preview=document.createElement('div');preview.style.display='flex';preview.style.gap='12px';preview.style.alignItems='center';preview.style.flexWrap='wrap';
 const input=document.createElement('input');input.type='file';input.accept=IMAGE_ACCEPT;
 const apply=document.createElement('button');apply.type='button';apply.textContent=options.label('Apply flag');
 const restore=document.createElement('button');restore.type='button';restore.textContent=options.label('Restore original');
 const note=document.createElement('p');note.setAttribute('role','status');
 const fit=imageFitControls(options.label,'stretch',()=>{void prepare();});root.append(legend,variants,preview,input,fit.root,apply,restore,note);
 let tag='',request=0,loaded:{stem:string;original:number[][];current:number[][]}|undefined,prepared:number[][]|undefined,sets=new Map<string,FlagVariantSet>(),complete=new Set<string>(),partial=false;
 function controls(){fit.disabled(!loaded||!options.editable());input.disabled=!loaded||!options.editable();apply.disabled=!prepared||!loaded||!options.editable();restore.disabled=!loaded||!options.draft(loaded.stem)||!options.editable();}
 function drawSlot(index:number,bytes?:number[],status?:string){
  const size=FLAG_SIZES[index],figure=document.createElement('figure');figure.style.margin='0';const caption=document.createElement('figcaption');caption.textContent=size.width+'×'+size.height;figure.append(caption);
  if(bytes){try{const img=decodeFlagTga(Uint8Array.from(bytes)),canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;canvas.style.width=Math.min(164,img.width*2)+'px';canvas.style.height='auto';canvas.style.imageRendering='pixelated';const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),img.width,img.height),0,0);figure.append(canvas);if(img.width!==size.width||img.height!==size.height)status=options.label('Unexpected image dimensions')+' · '+img.width+'×'+img.height;}catch(e){status=String(e);}}
  if(status){const note=document.createElement('small');note.textContent=status;figure.append(note);}return figure;
 }
 function draw(images:number[][]){preview.replaceChildren(...images.map((b,i)=>drawSlot(i,b)));}
 function reset(){request++;options.onPreview?.(undefined,'source');tag='';sets.clear();complete.clear();partial=false;loaded=undefined;prepared=undefined;variants.replaceChildren();preview.replaceChildren();input.value='';fit.reset();root.hidden=true;note.textContent='';controls();}
 async function select(){const id=++request,selected=tag,stem=variants.value;loaded=undefined;prepared=undefined;input.value='';fit.reset();preview.replaceChildren();controls();options.onPreview?.(undefined,'source');if(!stem)return;note.textContent=options.label('Loading image…');
 const set=sets.get(stem);
 if(set&&(flagVariantStatus(set).some(x=>x!=='present')||!complete.has(stem))){
  const results=await Promise.all(set.slots.map(async(s,i)=>{
   if(s.paths.length!==1)return {figure:drawSlot(i,undefined,options.label(s.paths.length?'Ambiguous image slot':'Missing image'))};
   try{const bytes=Array.from(await options.readImage(s.paths[0]));return {figure:drawSlot(i,bytes),bytes};}catch(e){return {figure:drawSlot(i,undefined,String(e))};}
  }));
  if(id!==request)return;preview.replaceChildren(...results.map(r=>r.figure));const first=results[0];if('bytes' in first&&first.bytes)options.onPreview?.(first.bytes,'source');
  note.textContent=options.label('Incomplete or invalid flag set — read only')+(partial?' · '+options.label('Incomplete source inventory'):'');return;
 }
 try{const original=await options.read(selected,stem);if(id!==request)return;const existing=options.draft(stem),current=existing?.modified??original;if(original.length!==3||original.some((b,i)=>{const img=decodeFlagTga(Uint8Array.from(b));return img.width!==FLAG_SIZES[i].width||img.height!==FLAG_SIZES[i].height;}))throw Error('Unsupported original flag dimensions');draw(current);options.onPreview?.(current[0],existing?'draft':'source');loaded={stem,original:existing?.original??original,current};note.textContent=options.label(existing?'Session draft':'Original image')+(partial?' · '+options.label('Incomplete source inventory'):'');controls();}catch(e){if(id===request)note.textContent=String(e);}}
 async function show(nextTag:string){reset();tag=nextTag;root.hidden=false;const id=++request;note.textContent=options.label('Loading image inventory…');try{
  const [native,inventory]=await Promise.allSettled([options.list(nextTag),options.inventory(nextTag)]);if(id!==request)return;
  if(native.status==='rejected'&&inventory.status==='rejected')throw native.reason;
  complete=new Set(native.status==='fulfilled'?native.value:[]);partial=inventory.status==='rejected'||inventory.value.partial||native.status==='rejected';
  if(inventory.status==='fulfilled')sets=new Map(inventory.value.sets.map(s=>[s.stem,s]));
  const names=[...new Set([...complete,...sets.keys()])].sort();
  for(const stem of names){const set=sets.get(stem),o=new Option(stem+(!complete.has(stem)||set&&flagVariantStatus(set).some(x=>x!=='present')?' · ⚠':''),stem);variants.append(o);}
  if(!names.length){note.textContent=options.label('No flag variants')+(partial?' · '+options.label('Incomplete source inventory'):'');return;}
  if(names.includes(tag))variants.value=tag;await select();
 }catch(e){if(id===request)note.textContent=String(e);}}
 variants.addEventListener('change',()=>{void select();});
 async function prepare(){const file=input.files?.[0],target=loaded;if(!file||!target||!options.editable())return;const id=++request;prepared=undefined;controls();try{const policy=fit.read(),result=await prepareImageImport(file,FLAG_SIZES.map(s=>({width:s.width,height:s.height,...policy})));if(id!==request)return;draw(result);options.onPreview?.(result[0],'prepared');prepared=result;note.textContent=options.label('Preview only — Apply flag to commit.');controls();}catch(e){if(id===request){draw(target.current);options.onPreview?.(target.current[0],options.draft(target.stem)?'draft':'source');note.textContent=String(e);controls();}}}
 input.addEventListener('change',()=>{void prepare();});
 apply.addEventListener('click',()=>{if(!loaded||!prepared||!options.editable())return;try{options.apply(tag,loaded.stem,loaded.original,loaded.current,prepared);void select();}catch(e){note.textContent=String(e);}});
 restore.addEventListener('click',()=>{if(!loaded||!options.editable())return;try{options.restore(loaded.stem);void select();}catch(e){note.textContent=String(e);}});
 controls();return {root,show,reset};
}
