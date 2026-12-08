import {FOCUS_GRID_X,FOCUS_GRID_Y} from './focus-board.ts';
// Screen-space pointer deltas (including viewport scroll) to source-grid deltas.
export function focusDragDelta(dx:number,dy:number,zoom:number){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||!Number.isFinite(zoom)||zoom<=0)throw Error('Invalid focus drag geometry');
 const snap=(n:number)=>Math.sign(n)*Math.round(Math.abs(n))||0;
 return {x:snap(dx/(FOCUS_GRID_X*zoom)),y:snap(dy/(FOCUS_GRID_Y*zoom))};
}
