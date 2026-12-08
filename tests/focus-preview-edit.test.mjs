import test from 'node:test';
import assert from 'node:assert/strict';
import {previewFocusChange} from '../src/focus-preview-edit.ts';
import {focusLayout} from '../src/focus-layout.ts';
const source='focus_tree={id=t\r\n focus={id=a x=0 # preserve\r\n y=0 cost=5 completion_reward={add_political_power=10}}\r\n focus={id=b x=1 y=2 cost=4 relative_position_id=a}\r\n focus={id=c x=4 y=2 cost=1}}';
test('preview replaces only exact literal spans and recalculates dependent coordinates',()=>{
 const next=previewFocusChange(source,'a',{x:2,y:0,cost:'7.5'});
 assert.equal(next,source.replace('x=0 #','x=2 #').replace('cost=5','cost=7.5'));
 assert.deepEqual(focusLayout(next).positions.get(1),{x:3,y:2});
});
test('rejects collisions, dynamic costs, ambiguous identities and injected text',()=>{
 assert.throws(()=>previewFocusChange(source,'a',{x:3,y:0,cost:'7'}));
 assert.throws(()=>previewFocusChange(source,'a',{x:0,y:0,cost:'5 } foo={'}));
 assert.throws(()=>previewFocusChange(source.replace('cost=5','cost=@cost'),'a',{x:1,y:0,cost:'7'}));
 assert.throws(()=>previewFocusChange(source.replace('id=c','id=A'),'a',{x:0,y:0,cost:'7'}));
});
