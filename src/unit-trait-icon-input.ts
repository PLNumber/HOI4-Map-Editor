import {IMAGE_ACCEPT,prepareImageImport} from './image-import.ts';
import {decodeFlagTga} from './country-flags.ts';
import {TRAIT_ICON_SIZE,validateTraitIcon} from './unit-trait-icons.ts';
export function traitIconInput(label:(s:string)=>string){
 const root=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label('Custom unit trait icon');
 const n=TRAIT_ICON_SIZE,canvas=document.createElement('canvas');canvas.width=canvas.height=n;canvas.style.width=canvas.style.height='96px';canvas.style.imageRendering='pixelated';
 const input=document.createElement('input');input.type='file';input.accept=IMAGE_ACCEPT;
 const clear=document.createElement('button');clear.type='button';clear.textContent=label('Remove icon');const note=document.createElement('p');note.setAttribute('role','status');root.append(legend,canvas,input,clear,note);
 let bytes:number[]|undefined,ticket=0,busy=false,failed=false;
 function draw(){const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,n,n);if(bytes){const image=decodeFlagTga(Uint8Array.from(bytes));ctx.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),n,n),0,0);}clear.disabled=!bytes&&!busy&&!failed;}
 function reset(value?:readonly number[]){ticket++;busy=false;failed=false;bytes=value?[...value]:undefined;input.value='';note.textContent='';draw();}
 input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;const id=++ticket;busy=true;failed=false;clear.disabled=false;note.textContent=label('Preparing icon…');try{const [next]=await prepareImageImport(file,[{width:n,height:n,fit:'contain'}]);if(id!==ticket)return;validateTraitIcon('preview',next);bytes=next;note.textContent=label('Icon preview only — apply to stage');}
 catch(e){if(id===ticket){failed=true;note.textContent=String(e);}}finally{if(id===ticket){busy=false;draw();}}
 });
 clear.addEventListener('click',()=>reset());
 return {root,reset,read(){if(busy||failed)throw Error('Icon processing incomplete or failed; choose again or remove');return bytes?.slice();}};
}
