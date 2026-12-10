import {IMAGE_ACCEPT,prepareImageImport} from './image-import.ts';
import {imageFitControls} from './image-fit-controls.ts';
import {importedGfxRequest,type ImportedSpriteKind} from './imported-gfx.ts';
import {drawAssetPreview} from './asset-preview.ts';
import type {GfxRequest} from './gfx-draft.ts';
type Options={label:(s:string)=>string;canStage:()=>boolean;stageGfx:(request:GfxRequest)=>Promise<void>;changed:()=>void};
export function importedGfxPanel(o:Options){
 const root=document.createElement('details'),summary=document.createElement('summary'),kind=document.createElement('select'),file=document.createElement('input'),id=document.createElement('input'),width=document.createElement('input'),height=document.createElement('input'),preview=document.createElement('button'),stage=document.createElement('button'),canvas=document.createElement('canvas'),status=document.createElement('p');
 summary.textContent=o.label('Import new image');kind.setAttribute('aria-label',o.label('Sprite purpose'));kind.append(new Option(o.label('General sprite'),'generic'),new Option(o.label('National spirit sprite'),'idea'));file.type='file';file.accept=IMAGE_ACCEPT;id.placeholder='my_sprite';id.setAttribute('aria-label',o.label('New sprite ID'));id.maxLength=64;canvas.width=canvas.height=160;
 for(const [input,key] of [[width,'Width'],[height,'Height']] as const){input.type='number';input.min='1';input.max='256';input.step='1';input.value='80';input.setAttribute('aria-label',o.label(key));}
 preview.type=stage.type='button';preview.textContent=o.label('Preview import');stage.textContent=o.label('Stage GFX in project');status.setAttribute('role','status');
 let ticket=0,busy=false,planned:GfxRequest|undefined;
 const fit=imageFitControls(o.label,'contain',invalidate);root.append(summary,kind,id,file,width,height,fit.root,preview,canvas,stage,status);
 function controls(){preview.disabled=busy||!file.files?.length;stage.disabled=busy||!planned||!o.canStage();file.disabled=id.disabled=width.disabled=height.disabled=kind.disabled=busy;fit.disabled(busy);}
 function invalidate(){ticket++;planned=undefined;status.textContent='';canvas.getContext('2d')?.clearRect(0,0,160,160);controls();}
 for(const field of [id,file,width,height])field.addEventListener('input',invalidate);kind.addEventListener('change',invalidate);
 preview.addEventListener('click',async()=>{const selected=file.files?.[0],w=Number(width.value),h=Number(height.value);if(!selected||busy)return;const n=++ticket;busy=true;planned=undefined;controls();try{if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>256||h>256)throw Error('Image dimensions must be 1–256');const [bytes]=await prepareImageImport(selected,[{width:w,height:h,...fit.read()}]);const request=importedGfxRequest(id.value.trim(),bytes,kind.value as ImportedSpriteKind);const temp=document.createElement('canvas');temp.width=temp.height=160;await drawAssetPreview(temp,request.texture,Uint8Array.from(bytes));if(n!==ticket)return;planned=request;canvas.getContext('2d')?.drawImage(temp,0,0);status.textContent=request.name+' · '+w+' × '+h+' TGA';}catch(e){if(n===ticket)status.textContent=String(e);}finally{busy=false;controls();}});
 stage.addEventListener('click',async()=>{if(!planned||busy||!o.canStage())return;const n=ticket,request=planned;busy=true;controls();try{await o.stageGfx(request);if(n!==ticket)return;o.changed();status.textContent=o.label('Imported sprite staged');planned=undefined;}catch(e){if(n===ticket)status.textContent=String(e);}finally{busy=false;controls();}});
 controls();return {root,refresh:controls,reset(){file.value=id.value='';kind.value='generic';width.value=height.value='80';fit.reset();invalidate();root.open=false;}};
}
