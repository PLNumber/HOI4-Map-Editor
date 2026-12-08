import test from 'node:test';
import assert from 'node:assert/strict';
import {previewCreateFocus,previewDuplicateFocus,previewRemoveFocus} from '../src/focus-structure-preview.ts';
const raw='\uFEFF# preserve\r\nfocus_tree={id=t focus={id=first x=0 y=0 icon=GFX_old cost=5 completion_reward={ add_political_power=10 }} focus={id=second x=1 y=1 cost=3 prerequisite={focus=first}}}\r\n';
test('create inserts a bounded new definition and preserves all original bytes',()=>{
 const next=previewCreateFocus(raw,'t','third',{x:2,y:2},'GFX_new','7.5');
 assert.equal(next,raw.replace('}}\r\n','}\r\n\tfocus = { id = third icon = GFX_new x = 2 y = 2 cost = 7.5 completion_reward = { } }\r\n}\r\n'));
 assert.throws(()=>previewCreateFocus(raw,'t','FIRST',{x:2,y:2},'GFX_new','7'));
 assert.throws(()=>previewCreateFocus(raw,'t','third',{x:1,y:1},'GFX_new','7'));
 assert.throws(()=>previewCreateFocus(raw,'t','third',{x:2,y:2},'GFX_new','7',['THIRD']));
 assert.throws(()=>previewCreateFocus(raw,'t','third',{x:2,y:2},'GFX_new','5 injected=yes'));
});
test('duplicate copies the original body without changing original or relation group',()=>{
 const next=previewDuplicateFocus(raw,'t','second','third',{x:2,y:2});
 assert.ok(next.includes('focus={id=third x=2 y=2 cost=3 prerequisite={focus=first}}'));
 assert.ok(next.includes('focus={id=second x=1 y=1 cost=3 prerequisite={focus=first}}'));
 assert.throws(()=>previewDuplicateFocus(raw,'t','second','third',{x:0,y:0}));
 assert.throws(()=>previewDuplicateFocus(raw.replace('cost=3','cost=3 available={has_completed_focus=second}'),'t','second','third',{x:2,y:2}));
 assert.throws(()=>previewDuplicateFocus(raw.replace('x=1 y=1','x=1 y=1 relative_position_id=first'),'t','second','third',{x:2,y:2}));
});
test('remove blocks prerequisite, relative and other known literal references',()=>{
 assert.throws(()=>previewRemoveFocus(raw,'t','first'));
 assert.throws(()=>previewRemoveFocus(raw,'t','second',['has_completed_focus = SECOND']));
 assert.throws(()=>previewRemoveFocus(raw.replace('id=second','id=second # note\n'),'t','second'));
 assert.equal(previewRemoveFocus(raw,'t','second'),raw.replace('focus={id=second x=1 y=1 cost=3 prerequisite={focus=first}}',''));
 assert.throws(()=>previewRemoveFocus('focus_tree={id=t focus={id=first x=0 y=0}}','t','first'));
});
