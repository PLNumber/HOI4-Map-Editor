import type {Grid} from './spatial-audit.ts';
export type SplitRect={x:number;y:number;width:number;height:number};
export function rectangleFromPoints(a:{x:number;y:number},b:{x:number;y:number}):SplitRect{
 return {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),width:Math.abs(a.x-b.x)+1,height:Math.abs(a.y-b.y)+1};
}
// Preview-only validation. Native export independently verifies source connectivity.
export function validateSplitRectangle(grid:Grid,source:number,area:number,land:ReadonlySet<number>,r:SplitRect):number{
 const {width:w,height:h,ids}=grid,{x,y,width,height}=r;
 if(!land.has(source)||![x,y,width,height].every(Number.isSafeInteger)||width<2||height<2||x<1||y<1||x+width>=w||y+height>=h||width*height>50000||width*height>=area)throw Error('Choose a 2x2 or larger inland rectangle that leaves original pixels');
 for(let row=y;row<y+height;row++)for(let col=x;col<x+width;col++){
  const i=row*w+col;
  if(ids[i]!==source||[i-1,i+1,i-w,i+w].some(j=>!land.has(ids[j])))throw Error('Selection must contain only inland pixels of the original province');
 }
 return width*height;
}
