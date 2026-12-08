import type {FocusPosition} from './focus-layout.ts';
// Vanilla nationalfocusview.gui: focus_spacing = 96 x 130; icon artwork 94 x 76.
// Compact labels are a presentation-only accommodation for adjacent columns.
export const FOCUS_GRID_X=96,FOCUS_GRID_Y=130,FOCUS_ICON_W=94,FOCUS_ICON_H=76,FOCUS_NODE_H=106,FOCUS_MARGIN_X=100,FOCUS_MARGIN_Y=16;
export type FocusPoint={x:number;y:number};
export type FocusNodeBox=FocusPoint&{width:number;height:number};
export type FocusLinkKind='required'|'alternative'|'exclusive';
export function focusBoard(positions:ReadonlyMap<number,FocusPosition>){
 const all=[...positions.values()];const boxes=new Map<number,FocusNodeBox>();
 if(!all.length)return {width:0,height:0,boxes};
 const left=Math.min(...all.map(p=>p.x)),top=Math.min(...all.map(p=>p.y));
 const dx=Math.max(...all.map(p=>p.x))-left,dy=Math.max(...all.map(p=>p.y))-top;
 const occupied=new Set(all.map(p=>p.x+','+p.y));
 for(const [i,p]of positions){
  const adjacent=occupied.has((p.x-1)+','+p.y)||occupied.has((p.x+1)+','+p.y);
  boxes.set(i,{x:FOCUS_MARGIN_X+(p.x-left)*FOCUS_GRID_X,y:FOCUS_MARGIN_Y+(p.y-top)*FOCUS_GRID_Y,width:adjacent?92:160,height:FOCUS_NODE_H});
 }
 return {width:dx*FOCUS_GRID_X+2*FOCUS_MARGIN_X,height:dy*FOCUS_GRID_Y+FOCUS_NODE_H+2*FOCUS_MARGIN_Y,boxes};
}
// Straight vertical runs and shared horizontal lanes. Cross-row reverse edges
// remain visible without pretending the engine has evaluated progression.
export function orthogonalFocusLink(a:FocusNodeBox,b:FocusNodeBox,kind:FocusLinkKind):FocusPoint[]{
 const side=(box:FocusNodeBox,dir:number)=>({x:box.x+dir*FOCUS_ICON_W/2,y:box.y+FOCUS_ICON_H/2});
 if(a.y===b.y){
  const dir=b.x>=a.x?1:-1;
  return [side(a,dir),side(b,-dir)];
 }
 if(kind==='exclusive'){
  const dir=b.x>=a.x?1:-1,start=side(a,dir),end=side(b,-dir);
  const lane=a.x===b.x?a.x+dir*FOCUS_GRID_X/2:(a.x+b.x)/2;
  return [start,{x:lane,y:start.y},{x:lane,y:end.y},end];
 }
 const down=b.y>a.y;
 const start={x:a.x,y:down?a.y+a.height:a.y},end={x:b.x,y:down?b.y:b.y+b.height};
 const exit=start.y+(down?1:-1)*(FOCUS_GRID_Y-FOCUS_NODE_H)/2;
 const entry=end.y+(down?-1:1)*(FOCUS_GRID_Y-FOCUS_NODE_H)/2;
 if(Math.abs(a.y-b.y)<=FOCUS_GRID_Y){
  const lane=(start.y+end.y)/2;
  return [start,{x:start.x,y:lane},{x:end.x,y:lane},end];
 }
 // For a long dependency, run along an inter-column lane rather than through
 // intermediate icons in the source column. The route is view-only.
 const lane=a.x+(b.x>=a.x?1:-1)*FOCUS_GRID_X/2;
 return [start,{x:start.x,y:exit},{x:lane,y:exit},{x:lane,y:entry},{x:end.x,y:entry},end];
}
export function focusLinkPath(points:readonly FocusPoint[]):string{
 if(!points.length)return '';
 let path='M '+points[0].x+' '+points[0].y;
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i];if(a.x===b.x&&a.y===b.y)continue;
  if(a.x===b.x)path+=' V '+b.y;else if(a.y===b.y)path+=' H '+b.x;else throw Error('Non-orthogonal focus connection');
 }
 return path;
}
export function focusLinkMidpoint(points:readonly FocusPoint[]):FocusPoint{
 let length=0;for(let i=1;i<points.length;i++)length+=Math.abs(points[i].x-points[i-1].x)+Math.abs(points[i].y-points[i-1].y);
 let left=length/2;
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],n=Math.abs(b.x-a.x)+Math.abs(b.y-a.y);if(n&&left<=n)return {x:a.x+(b.x-a.x)*left/n,y:a.y+(b.y-a.y)*left/n};left-=n;}
 return points[0]??{x:0,y:0};
}
