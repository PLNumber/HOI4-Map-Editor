import {encodeFlagTga} from './country-flags.ts';
import {checkImageDimensions,decodeLocalImage} from './image-decode.ts';
export {jpegDimensions} from './image-decode.ts';
export const IMAGE_ACCEPT='.png,.jpg,.jpeg,.tga,.dds,image/png,image/jpeg';
export type ImageFit={fit:'contain'|'stretch'|'cover';anchorX?:number;anchorY?:number};
export type ImageTarget={width:number;height:number}&ImageFit;
export function imagePlacement(width:number,height:number,target:ImageTarget){
 checkImageDimensions(width,height);checkImageDimensions(target.width,target.height);
 if(target.fit==='stretch')return {x:0,y:0,width:target.width,height:target.height};
 if(target.fit!=='contain'&&target.fit!=='cover')throw Error('Invalid image fit');
 const ax=target.anchorX??0.5,ay=target.anchorY??0.5;
 if(!Number.isFinite(ax)||!Number.isFinite(ay)||ax<0||ax>1||ay<0||ay>1)throw Error('Invalid image anchor');
 const scale=(target.fit==='cover'?Math.max:Math.min)(target.width/width,target.height/height),w=width*scale,h=height*scale;
 return {x:(target.width-w)*ax||0,y:(target.height-h)*ay||0,width:w,height:h};
}
export async function prepareImageImport(file:File,targets:readonly ImageTarget[]):Promise<number[][]>{
 if(file.size>16*1024*1024||!targets.length||targets.length>6)throw Error('Invalid image import size or targets');
 let pixels=0;for(const t of targets){checkImageDimensions(t.width,t.height);pixels+=t.width*t.height;}if(pixels>4_194_304)throw Error('Combined image targets exceed pixel limit');
 const image=await decodeLocalImage(file.name,new Uint8Array(await file.arrayBuffer()));
 try{
  const {width,height,source}=image;
  return targets.map(target=>{
   const p=imagePlacement(width,height,target),c=document.createElement('canvas');c.width=target.width;c.height=target.height;const ctx=c.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
   ctx.imageSmoothingQuality='high';ctx.drawImage(source,p.x,p.y,p.width,p.height);
   return Array.from(encodeFlagTga({width:c.width,height:c.height,rgba:ctx.getImageData(0,0,c.width,c.height).data}));
  });
 }finally{image.release();}
}
