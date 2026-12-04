import {decodeDds} from './dds-decode.ts';
import {decodeFlagTga,encodeFlagTga} from './country-flags.ts';
import {PORTRAIT_CATEGORIES,PORTRAIT_SIZES,portraitDimensions,validateCharacterPortraits,type CharacterPortrait,type PortraitCategory,type PortraitSize} from './character-portraits.ts';
export function characterPortraitInput(label:(s:string)=>string){
 const root=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=label('Character portraits');root.append(legend);
 const slots:{category:PortraitCategory;size:PortraitSize;row:HTMLElement;reset:(bytes?:number[])=>void;read:()=>number[]|undefined}[]=[];
 for(const category of PORTRAIT_CATEGORIES)for(const size of PORTRAIT_SIZES){
  const {width,height}=portraitDimensions(size),row=document.createElement('div'),caption=document.createElement('span');caption.textContent=label(category)+' / '+label(size)+' ('+width+'×'+height+') ';
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;canvas.style.width=size==='large'?'78px':'65px';canvas.style.height='auto';
  const input=document.createElement('input');input.type='file';input.accept='.png,.jpg,.jpeg,.tga,.dds,image/png,image/jpeg';input.setAttribute('aria-label',caption.textContent);
  const clear=document.createElement('button');clear.type='button';clear.textContent=label('Remove icon');const note=document.createElement('span');note.setAttribute('role','status');row.append(caption,canvas,input,clear,note);root.append(row);
  let bytes:number[]|undefined,ticket=0,busy=false,failed=false;
  function draw(){const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,width,height);if(bytes){const image=decodeFlagTga(Uint8Array.from(bytes));ctx.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),width,height),0,0);}clear.disabled=!bytes&&!busy&&!failed;}
  function reset(value?:number[]){ticket++;busy=false;failed=false;bytes=value?.slice();input.value='';note.textContent='';draw();}
  input.addEventListener('change',async()=>{const file=input.files?.[0];if(!file)return;const id=++ticket;busy=true;failed=false;clear.disabled=false;let bitmap:ImageBitmap|undefined;
   try{if(file.size>16*1024*1024)throw Error('Image exceeds 16 MiB');let source:CanvasImageSource,w:number,h:number;
    if(/\.(tga|dds)$/i.test(file.name)){const data=new Uint8Array(await file.arrayBuffer());const img=/\.dds$/i.test(file.name)?decodeDds(data):decodeFlagTga(data);w=img.width;h=img.height;const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),w,h),0,0);source=c;}
    else{if(!/\.(png|jpe?g)$/i.test(file.name))throw Error('Choose PNG, JPEG, TGA or DDS (DXT1/3/5)');bitmap=await createImageBitmap(file);w=bitmap.width;h=bitmap.height;source=bitmap;}
    if(w<=0||h<=0||w*h>16_777_216)throw Error('Image exceeds pixel limit');if(id!==ticket)return;
    const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');const scale=Math.min(width/w,height/h),dw=w*scale,dh=h*scale;ctx.imageSmoothingQuality='high';ctx.drawImage(source,(width-dw)/2,(height-dh)/2,dw,dh);
    const next=Array.from(encodeFlagTga({width,height,rgba:ctx.getImageData(0,0,width,height).data}));validateCharacterPortraits('preview',[{category,size,bytes:next}]);bytes=next;note.textContent=label('Icon preview only — apply to stage');
   }catch(err){if(id===ticket){failed=true;note.textContent=String(err);}}finally{bitmap?.close();if(id===ticket){busy=false;draw();}}
  });clear.addEventListener('click',()=>reset());slots.push({category,size,row,reset,read(){if(busy||failed)throw Error('Portrait processing incomplete or failed');return bytes?.slice();}});reset();
 }
 return {root,restrict(category?:PortraitCategory,size?:PortraitSize){for(const s of slots)s.row.hidden=!!category&&(s.category!==category||s.size!==size);},reset(value:readonly CharacterPortrait[]=[]){for(const slot of slots)slot.reset(value.find(p=>p.category===slot.category&&p.size===slot.size)?.bytes);},read():CharacterPortrait[]{return slots.flatMap(slot=>{const bytes=slot.read();return bytes?[{category:slot.category,size:slot.size,bytes}]:[];});}};
}
