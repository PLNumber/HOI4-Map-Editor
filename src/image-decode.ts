import {decodeDds} from './dds-decode.ts';
import {decodeFlagTga} from './country-flags.ts';
const MAX_BYTES=16*1024*1024,MAX_PIXELS=4_194_304;
export function checkImageDimensions(width:number,height:number){if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>4096||height>4096||width*height>MAX_PIXELS)throw Error('Image dimensions exceed preview limit');}
export function pngDimensions(bytes:Uint8Array){
 if(bytes.length<33||[137,80,78,71,13,10,26,10].some((n,i)=>bytes[i]!==n)||bytes[12]!==73||bytes[13]!==72||bytes[14]!==68||bytes[15]!==82)throw Error('Invalid PNG header');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);if(v.getUint32(8)!==13)throw Error('Invalid PNG IHDR');const width=v.getUint32(16),height=v.getUint32(20);checkImageDimensions(width,height);return {width,height};
}
export function jpegDimensions(bytes:Uint8Array){
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216)throw Error('Invalid JPEG header');
 let at=2;
 while(at<bytes.length){
  if(bytes[at++]!==255)throw Error('Invalid JPEG marker');
  while(bytes[at]===255)at++;const marker=bytes[at++];
  if(marker===217||marker===218)break;
  if(marker===1||(marker>=208&&marker<=215))continue;
  if(at+2>bytes.length)break;const len=bytes[at]*256+bytes[at+1];
  if(len<2||at+len>bytes.length)throw Error('Truncated JPEG segment');
  if([192,193,194].includes(marker)){if(len<8)throw Error('Invalid JPEG frame');const height=bytes[at+3]*256+bytes[at+4],width=bytes[at+5]*256+bytes[at+6];checkImageDimensions(width,height);return {width,height};}
  at+=len;
 }
 throw Error('Unsupported JPEG frame');
}
export type DecodedImage={source:CanvasImageSource;width:number;height:number;release:()=>void};
// One bounded decoder for both original preview and replacement preparation.
export async function decodeLocalImage(path:string,bytes:Uint8Array):Promise<DecodedImage>{
 if(bytes.length>MAX_BYTES)throw Error('Image exceeds 16 MiB');
 if(/\.(dds|tga)$/i.test(path)){
  const img=/\.dds$/i.test(path)?decodeDds(bytes):decodeFlagTga(bytes);const {width,height}=img;checkImageDimensions(width,height);
  const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),width,height),0,0);
  return {source:canvas,width,height,release:()=>{canvas.width=canvas.height=0;}};
 }
 const png=/\.png$/i.test(path),jpeg=/\.jpe?g$/i.test(path);
 if(!png&&!jpeg)throw Error('Choose PNG, JPEG, TGA or DDS (DXT1/3/5)');
 if(png)pngDimensions(bytes);else jpegDimensions(bytes);
 const bitmap=await createImageBitmap(new Blob([new Uint8Array(bytes)],{type:png?'image/png':'image/jpeg'}));
 try{checkImageDimensions(bitmap.width,bitmap.height);return {source:bitmap,width:bitmap.width,height:bitmap.height,release:()=>bitmap.close()};}
 catch(error){bitmap.close();throw error;}
}
