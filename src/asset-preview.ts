import {checkImageDimensions,decodeLocalImage} from './image-decode.ts';
export {checkImageDimensions,pngDimensions} from './image-decode.ts';
export function spriteFrameRect(width:number,height:number,frames:number,frame:number){
 checkImageDimensions(width,height);if(!Number.isInteger(frames)||frames<1||width%frames!==0||!Number.isInteger(frame)||frame<1||frame>frames)throw Error('Unsupported sprite frame geometry');
 return {x:(frame-1)*width/frames,y:0,width:width/frames,height};
}
export async function drawAssetPreview(canvas:HTMLCanvasElement,path:string,bytes:Uint8Array,frame?:{frames:number;index:number}):Promise<{width:number;height:number}>{
 const image=await decodeLocalImage(path,bytes);
 try{
  const {width,height,source}=image;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,canvas.width,canvas.height);const rect=frame?spriteFrameRect(width,height,frame.frames,frame.index):{x:0,y:0,width,height};const scale=Math.min(canvas.width/rect.width,canvas.height/rect.height);ctx.drawImage(source,rect.x,rect.y,rect.width,rect.height,(canvas.width-rect.width*scale)/2,(canvas.height-rect.height*scale)/2,rect.width*scale,rect.height*scale);
  return {width,height};
 }finally{image.release();}
}
