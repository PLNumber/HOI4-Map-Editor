import {decodeDds} from './dds-decode.ts';
import {decodeFlagTga,encodeFlagTga} from './country-flags.ts';
import {checkImageDimensions,pngDimensions} from './asset-preview.ts';
export const IMAGE_ACCEPT='.png,.jpg,.jpeg,.tga,.dds,image/png,image/jpeg';
export type ImageTarget={width:number;height:number;fit:'contain'|'stretch'};
export function imagePlacement(width:number,height:number,target:ImageTarget){
 checkImageDimensions(width,height);checkImageDimensions(target.width,target.height);
 if(target.fit==='stretch')return {x:0,y:0,width:target.width,height:target.height};
 if(target.fit!=='contain')throw Error('Invalid image fit');
 const scale=Math.min(target.width/width,target.height/height),w=width*scale,h=height*scale;
 return {x:(target.width-w)/2,y:(target.height-h)/2,width:w,height:h};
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
// Pure conversion into isolated native TGA candidates. The domain still owns
// validation, commit, undo/redo and export. No writes or state mutation here.
export async function prepareImageImport(file:File,targets:readonly ImageTarget[]):Promise<number[][]>{
 if(file.size>16*1024*1024||!targets.length||targets.length>6)throw Error('Invalid image import size or targets');
 const data=new Uint8Array(await file.arrayBuffer());let bitmap:ImageBitmap|undefined;
 try{
  let source:CanvasImageSource,width:number,height:number;
  if(/\.(tga|dds)$/i.test(file.name)){
   const img=/\.dds$/i.test(file.name)?decodeDds(data):decodeFlagTga(data);width=img.width;height=img.height;checkImageDimensions(width,height);
   const c=document.createElement('canvas');c.width=width;c.height=height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   ctx.putImageData(new ImageData(new Uint8ClampedArray(img.rgba),width,height),0,0);source=c;
  }else{
   const png=/\.png$/i.test(file.name),jpeg=/\.jpe?g$/i.test(file.name);if(!png&&!jpeg)throw Error('Choose PNG, JPEG, TGA or DDS (DXT1/3/5)');
   if(png)pngDimensions(data);else jpegDimensions(data);
   bitmap=await createImageBitmap(new Blob([data],{type:png?'image/png':'image/jpeg'}));width=bitmap.width;height=bitmap.height;checkImageDimensions(width,height);source=bitmap;
  }
  return targets.map(target=>{
   const p=imagePlacement(width,height,target),c=document.createElement('canvas');c.width=target.width;c.height=target.height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   ctx.imageSmoothingQuality='high';ctx.drawImage(source,p.x,p.y,p.width,p.height);
   return Array.from(encodeFlagTga({width:c.width,height:c.height,rgba:ctx.getImageData(0,0,c.width,c.height).data}));
  });
 }finally{bitmap?.close();}
}
