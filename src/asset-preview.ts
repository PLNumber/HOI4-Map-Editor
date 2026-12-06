import {decodeDds} from './dds-decode.ts';
import {decodeFlagTga} from './country-flags.ts';
const MAX_BYTES=16*1024*1024,MAX_PIXELS=4_194_304;
export function checkImageDimensions(width:number,height:number){if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>4096||height>4096||width*height>MAX_PIXELS)throw Error('Image dimensions exceed preview limit');}
export function pngDimensions(bytes:Uint8Array){
 if(bytes.length<33||[137,80,78,71,13,10,26,10].some((n,i)=>bytes[i]!==n)||bytes[12]!==73||bytes[13]!==72||bytes[14]!==68||bytes[15]!==82)throw Error('Invalid PNG header');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(v.getUint32(8)!==13)throw Error('Invalid PNG IHDR');const width=v.getUint32(16),height=v.getUint32(20);checkImageDimensions(width,height);return {width,height};
}
export async function drawAssetPreview(canvas:HTMLCanvasElement,path:string,bytes:Uint8Array):Promise<{width:number;height:number}>{
 if(bytes.length>MAX_BYTES)throw Error('Image exceeds 16 MiB');
 let width:number,height:number,bitmap:ImageBitmap|undefined;let source:CanvasImageSource;
 try{
  if(/\.(dds|tga)$/i.test(path)){const img=/\.dds$/i.test(path)?decodeDds(bytes):decodeFlagTga(bytes);width=img.width;height=img.height;checkImageDimensions(width,height);const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),width,height),0,0);source=c;}
  else if(/\.png$/i.test(path)){pngDimensions(bytes);bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:'image/png'}));width=bitmap.width;height=bitmap.height;checkImageDimensions(width,height);source=bitmap;}
  else throw Error('Preview supports PNG, TGA and legacy DDS DXT1/3/5');
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,canvas.width,canvas.height);const scale=Math.min(canvas.width/width,canvas.height/height);ctx.drawImage(source,(canvas.width-width*scale)/2,(canvas.height-height*scale)/2,width*scale,height*scale);
  return {width,height};
 }finally{bitmap?.close();}
}
