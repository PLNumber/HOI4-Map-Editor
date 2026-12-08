import test from 'node:test';
import assert from 'node:assert/strict';
import {focusBoard,orthogonalFocusLink,focusLinkPath,focusLinkMidpoint,routeFocusLink,focusRouteClear,FOCUS_GRID_X,FOCUS_GRID_Y} from '../src/focus-board.ts';
test('vanilla grid uses 96 x 130 and adjacent label widths do not overlap',()=>{
 const source=new Map([[0,{x:-2,y:3}],[1,{x:-1,y:3}],[2,{x:0,y:4}]]);
 const {boxes,width,height}=focusBoard(source),a=boxes.get(0),b=boxes.get(1),c=boxes.get(2);
 assert.equal(b.x-a.x,FOCUS_GRID_X);assert.equal(c.y-a.y,FOCUS_GRID_Y);
 assert.ok(a.x+a.width/2<b.x-b.width/2);assert.equal(c.width,160);
 assert.equal(width,392);assert.equal(height,268);assert.deepEqual(source.get(0),{x:-2,y:3});
});
test('all link kinds and directions use only horizontal and vertical segments',()=>{
 const {boxes}=focusBoard(new Map([[0,{x:0,y:0}],[1,{x:0,y:1}],[2,{x:3,y:1}],[3,{x:-2,y:4}],[4,{x:3,y:0}]]));
 for(const kind of ['required','alternative','exclusive'])for(const a of boxes.values())for(const b of boxes.values()){
  if(a===b)continue;
  const points=orthogonalFocusLink(a,b,kind),path=focusLinkPath(points);
  assert.match(path,/^M /);assert.doesNotMatch(path,/[LQC]/);
  for(let i=1;i<points.length;i++)assert.ok(points[i].x===points[i-1].x||points[i].y===points[i-1].y);
  assert.ok(Number.isFinite(focusLinkMidpoint(points).x));
 }
 assert.throws(()=>focusLinkPath([{x:0,y:0},{x:1,y:1}]));
});
test('adjacent-row fork shares a horizontal lane; long same-column link uses an inter-column lane',()=>{
 const {boxes}=focusBoard(new Map([[0,{x:0,y:0}],[1,{x:-2,y:1}],[2,{x:2,y:1}],[3,{x:0,y:3}]]));
 const a=boxes.get(0),l=orthogonalFocusLink(a,boxes.get(1),'required'),r=orthogonalFocusLink(a,boxes.get(2),'required'),long=orthogonalFocusLink(a,boxes.get(3),'required');
 assert.equal(l[1].y,r[1].y);assert.equal(l[2].y,r[2].y);assert.equal(long[2].x,a.x+FOCUS_GRID_X/2);
});

test('long same-column dependency avoids intermediate wide captions and icons',()=>{
 const {boxes}=focusBoard(new Map([[0,{x:0,y:0}],[1,{x:0,y:1}],[2,{x:0,y:2}],[3,{x:0,y:3}]]));
 const route=routeFocusLink(boxes,0,3,'required');
 assert.equal(route.clear,true);assert.ok(focusRouteClear(route.points,[boxes.get(1),boxes.get(2)]));
 assert.doesNotMatch(focusLinkPath(route.points),/[LQC]/);
});
test('same-row exclusion routes around intervening focus instead of crossing its icon',()=>{
 const {boxes}=focusBoard(new Map([[0,{x:0,y:0}],[1,{x:1,y:0}],[2,{x:2,y:0}]]));
 assert.equal(focusRouteClear(orthogonalFocusLink(boxes.get(0),boxes.get(2),'exclusive'),[boxes.get(1)]),false);
 const route=routeFocusLink(boxes,0,2,'exclusive');
 assert.equal(route.clear,true);assert.ok(focusRouteClear(route.points,[boxes.get(1)]));
});
test('clear adjacent-row fork remains unchanged',()=>{
 const {boxes}=focusBoard(new Map([[0,{x:0,y:0}],[1,{x:2,y:1}],[2,{x:-2,y:1}]]));
 assert.deepEqual(routeFocusLink(boxes,0,1,'alternative').points,orthogonalFocusLink(boxes.get(0),boxes.get(1),'alternative'));
});
