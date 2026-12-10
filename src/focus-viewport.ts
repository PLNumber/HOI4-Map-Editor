// Viewport math only: source coordinates and content IDs are unchanged.
export const FOCUS_ZOOM_MIN=0.08,FOCUS_ZOOM_MAX=1.5;
export function clampFocusZoom(z:number){return Math.max(FOCUS_ZOOM_MIN,Math.min(FOCUS_ZOOM_MAX,Number.isFinite(z)?z:1));}
export function fitFocusZoom(width:number,height:number,viewportWidth:number,viewportHeight:number){
 if(width<=0||height<=0||viewportWidth<=0||viewportHeight<=0)return 1;
 return clampFocusZoom(Math.min(1,viewportWidth/width,viewportHeight/height));
}
export function focusZoomScroll(scroll:number,viewport:number,before:number,after:number){
 return Math.max(0,(scroll+viewport/2)*clampFocusZoom(after)/clampFocusZoom(before)-viewport/2);
}
export function focusVisibleScroll(start:number,size:number,scroll:number,viewport:number,total:number){
 if(start>=scroll&&start+size<=scroll+viewport)return scroll;
 return Math.max(0,Math.min(Math.max(0,total-viewport),start+size/2-viewport/2));
}
