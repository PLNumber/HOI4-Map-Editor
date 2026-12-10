import test from 'node:test';
import assert from 'node:assert/strict';
import {focusDragDelta} from '../src/focus-drag.ts';
import {patchContent} from '../src/content-draft.ts';
import {focusLayout} from '../src/focus-layout.ts';
test('screen drag snaps to source grid at different zooms and symmetric negative half cells',()=>{
 assert.deepEqual(focusDragDelta(96,-130,1),{x:1,y:-1});
 assert.deepEqual(focusDragDelta(48,-65,.5),{x:1,y:-1});
 assert.deepEqual(focusDragDelta(-48,65,1),{x:-1,y:1});
 assert.deepEqual(focusDragDelta(2,3,1),{x:0,y:0});
 assert.throws(()=>focusDragDelta(10,10,0));
});
test('drag uses relative source coordinates and existing strict position patch, preserving descendants',()=>{
 const raw='focus_tree={id=t focus={id=a x=0 y=0 cost=5} focus={id=b x=2 y=1 relative_position_id=a cost=5} focus={id=c x=0 y=1 relative_position_id=b cost=5}}';
 const delta=focusDragDelta(96,0,1);
 const next=patchContent(raw,{kind:'focus',container:'t',id:'b',field:'position',value:(2+delta.x)+',1'});
 assert.equal(next,raw.replace('x=2 y=1','x=3 y=1'));
 assert.deepEqual(focusLayout(next).positions.get(2),{x:3,y:2});
 assert.throws(()=>patchContent(raw,{kind:'focus',container:'t',id:'b',field:'position',value:'0,0'}));
});
