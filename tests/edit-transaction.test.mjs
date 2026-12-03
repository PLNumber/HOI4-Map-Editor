import test from 'node:test';
import assert from 'node:assert/strict';
import {TransactionJournal,prepareReplacements} from '../src/edit-transaction.ts';
function fixture(){
 const a={id:1,value:'a'},b={id:2,value:'b'},store=new Map([[1,a],[2,b]]),journal=new TransactionJournal();
 const apply=entries=>{const next=prepareReplacements(entries,id=>store.get(id),e=>{if(e.after.value==='bad')throw Error('projection failed');return e.after;});for(const value of next)store.set(value.id,value);};
 return {a,b,store,journal,apply};
}
test('two entities commit undo and redo together',()=>{
 const {a,b,store,journal,apply}=fixture(),aa={id:1,value:'A'},bb={id:2,value:'B'};
 assert.ok(journal.commit([{id:1,before:a,after:aa},{id:2,before:b,after:bb}],apply));
 assert.equal(store.get(1),aa);assert.equal(store.get(2),bb);assert.ok(journal.undo(apply));assert.equal(store.get(1),a);assert.equal(store.get(2),b);
 assert.ok(journal.redo(apply));assert.equal(store.get(1),aa);assert.equal(store.get(2),bb);
});
test('stale second entity blocks entire transaction',()=>{
 const {a,b,store,journal,apply}=fixture();store.set(2,{...b});
 assert.throws(()=>journal.commit([{id:1,before:a,after:{...a,value:'A'}},{id:2,before:b,after:{...b,value:'B'}}],apply),/Stale/);
 assert.equal(store.get(1),a);assert.equal(journal.canUndo,false);
});
test('projection failure changes neither entity nor journal',()=>{
 const {a,b,store,journal,apply}=fixture();
 assert.throws(()=>journal.commit([{id:1,before:a,after:{...a,value:'A'}},{id:2,before:b,after:{...b,value:'bad'}}],apply));
 assert.equal(store.get(1),a);assert.equal(store.get(2),b);assert.equal(journal.canUndo,false);
});
test('failed undo retains history; new commit after undo clears redo',()=>{
 const {a,store,journal,apply}=fixture(),aa={...a,value:'A'};
 journal.commit([{id:1,before:a,after:aa}],apply);
 store.set(1,{...aa});assert.throws(()=>journal.undo(apply));assert.ok(journal.canUndo);assert.equal(journal.canRedo,false);
 store.set(1,aa);journal.undo(apply);assert.ok(journal.canRedo);
 journal.commit([{id:1,before:a,after:{...a,value:'C'}}],apply);assert.equal(journal.canRedo,false);
});
test('empty and identical entries are no-ops; duplicate ids rejected',()=>{
 const {a,journal,apply}=fixture();
 assert.equal(journal.commit([],apply),false);assert.equal(journal.commit([{id:1,before:a,after:a}],apply),false);
 assert.throws(()=>journal.commit([{id:1,before:a,after:a},{id:1,before:a,after:a}],apply));
 assert.equal(journal.undo(apply),false);assert.equal(journal.redo(apply),false);
});
