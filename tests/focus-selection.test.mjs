import test from 'node:test';
import assert from 'node:assert/strict';
import {retainedFocusIndex} from '../src/focus-selection.ts';
test('refreshing a tree retains the selected ID after reordering or insertion',()=>{
 assert.equal(retainedFocusIndex('a','a','focus_b',[{id:'new'},{id:'focus_a'},{id:'focus_b'}]),2);
});
test('removed, ambiguous or different-tree selection falls back safely',()=>{
 assert.equal(retainedFocusIndex('a','a','missing',[{id:'a'}]),0);
 assert.equal(retainedFocusIndex('a','a','b',[{id:'a'},{id:'b'},{id:'b'}]),0);
 assert.equal(retainedFocusIndex('a','b','b',[{id:'a'},{id:'b'}]),0);
 assert.equal(retainedFocusIndex('a','a','b',[]),-1);
});
