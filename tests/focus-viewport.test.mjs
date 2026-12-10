import test from 'node:test';
import assert from 'node:assert/strict';
import {clampFocusZoom,fitFocusZoom,focusZoomScroll,focusVisibleScroll} from '../src/focus-viewport.ts';
test('focus tree overview fits both axes without changing original geometry',()=>{
 assert.equal(fitFocusZoom(4000,1000,800,400),0.2);
 assert.equal(fitFocusZoom(100,100,800,400),1);
 assert.equal(clampFocusZoom(0),0.08);
 assert.equal(clampFocusZoom(100),1.5);
});
test('zoom keeps the viewport center in source space and locating changes only needed axes',()=>{
 assert.equal(focusZoomScroll(200,400,1,0.5),0);
 assert.equal(focusZoomScroll(200,400,1,1.5),400);
 assert.equal(focusVisibleScroll(120,50,100,300,1000),100);
 assert.equal(focusVisibleScroll(600,100,100,300,1000),500);
 assert.equal(focusVisibleScroll(950,50,100,300,1000),700);
});
