import {decodeFlagTga,encodeFlagTga} from './country-flags.ts';
import {TRAIT_ICON_SIZE,validateTraitIcon} from './unit-trait-icons.ts';
export function traitIconInput(label:(s:string)=>string){
 const root=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label('Custom unit trait icon');
 const n=TRAIT_ICON_SIZE,canvas=document.createElement('canvas');canvas.width=canvas.height=n;canvas.style.width=canvas.style.height='96px';canvas.style.imageRendering='pixelated';
 const input=document.createElement('input');input.type='file';input.accept='.png,.jpg,.jpeg,.tga,image/png,image/jpeg';
 const clear=document.createElement('button');clear.type='button';clear.textContent=label('Remove icon');const note=document.createElement('p');note.setAttribute('role','status');root.append(legend,canvas,input,clear,note);
 let bytes:number[]|undefined,ticket=0,busy=false,failed=false;
 function draw(){const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,n,n);if(bytes){const image=decodeFlagTga(Uint8Array.from(bytes));ctx.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),n,n),0,0);}clear.disabled=!bytes&&!busy&&!failed;}
 function reset(value?:readonly number[]){ticket++;busy=false;failed=false;bytes=value?[...value]:undefined;input.value='';note.textContent='';draw();}
 input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;const id=++ticket;busy=true;failed=false;clear.disabled=false;note.textContent=label('Preparing icon…');let bitmap:ImageBitmap|undefined;
 try{if(file.size>16*1024*1024)throw Error('Image exceeds 16 MiB');let source:CanvasImageSource,w:number,h:number;
 if(/\.tga$/i.test(file.name)){const image=decodeFlagTga(new Uint8Array(await file.arrayBuffer()));w=image.width;h=image.height;const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),w,h),0,0);source=c;}
 else{if(!/\.(png|jpe?g)$/i.test(file.name))throw Error('Choose PNG, JPEG or TGA');bitmap=await createImageBitmap(file);w=bitmap.width;h=bitmap.height;source=bitmap;}
 if(w<=0||h<=0||w*h>16_777_216)throw Error('Image exceeds pixel limit');if(id!==ticket)return;
 const c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');const scale=Math.min(n/w,n/h),dw=w*scale,dh=h*scale;ctx.imageSmoothingQuality='high';ctx.drawImage(source,(n-dw)/2,(n-dh)/2,dw,dh);const next=Array.from(encodeFlagTga({width:n,height:n,rgba:ctx.getImageData(0,0,n,n).data}));validateTraitIcon('preview',next);bytes=next;note.textContent=label('Icon preview only — apply to stage');}
 catch(e){if(id===ticket){failed=true;note.textContent=String(e);}}finally{bitmap?.close();if(id===ticket){busy=false;draw();}}
 });
 clear.addEventListener('click',()=>reset());
 return {root,reset,read(){if(busy||failed)throw Error('Icon processing incomplete or failed; choose again or remove');return bytes?.slice();}};
}
