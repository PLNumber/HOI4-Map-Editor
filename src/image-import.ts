import {encodeFlagTga} from './country-flags.ts';
import {checkImageDimensions,decodeLocalImage} from './image-decode.ts';
export {jpegDimensions} from './image-decode.ts';
export const IMAGE_ACCEPT='.png,.jpg,.jpeg,.tga,.dds,image/png,image/jpeg';
export type ImageTarget={width:number;height:number;fit:'contain'|'stretch'};
export function imagePlacement(width:number,height:number,target:ImageTarget){
 checkImageDimensions(width,height);checkImageDimensions(target.width,target.height);
 if(target.fit==='stretch')return {x:0,y:0,width:target.width,height:target.height};
 if(target.fit!=='contain')throw Error('Invalid image fit');
 const scale=Math.min(target.width/width,target.height/height),w=width*scale,h=height*scale;
 return {x:(target.width-w)/2,y:(target.height-h)/2,width:w,height:h};
}
export async function prepareImageImport(file:File,targets:readonly ImageTarget[]):Promise<number[][]>{
 if(file.size>16*1024*1024||!targets.length||targets.length>6)throw Error('Invalid image import size or targets');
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
