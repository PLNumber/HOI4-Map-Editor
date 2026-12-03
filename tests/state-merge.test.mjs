import test from 'node:test';
import assert from 'node:assert/strict';
import {splitState,mergeStates,requireHighestState,topologyChanges} from '../src/state-transfer.ts';
import {TransactionJournal,prepareReplacements} from '../src/edit-transaction.ts';
const a={id:1,members:[10,11,12],raw:'state={id=1 provinces={10 11 12} manpower=100 history={owner=AAA victory_points={10 5} buildings={10={bunker=1} factory=2}}}'};
const b={id:2,members:[20],raw:'state={id=2 provinces={20} manpower=50 history={owner=BBB victory_points={20 8}}}'};
const options={id:3,owner:'AAA',category:'town',manpower:'0'};
test('split multiple provinces without changing source totals',()=>{
 const r=splitState(a,[10,11],options);
 assert.deepEqual(r.source.members,[12]);assert.deepEqual(r.target.members,[10,11]);
 assert.ok(r.target.raw.includes('victory_points={10 5}'));assert.ok(r.target.raw.includes('10={bunker=1}'));
 assert.ok(r.source.raw.includes('manpower=100'));assert.ok(r.source.raw.includes('factory=2'));
});
test('reject invalid or full split and detected conditional references',()=>{
 for(const ids of [[],[10,10],[10,11,12],[99]])assert.throws(()=>splitState(a,ids,options));
 assert.throws(()=>splitState({...a,raw:a.raw.replace('owner=AAA','owner=AAA 1939.1.1={victory_points={11 9}}')},[10,11],options));
});
test('merge all provinces and their direct records, keeping target totals',()=>{
 const r=mergeStates(a,b);assert.deepEqual(r.members,[20,10,11,12]);
 assert.ok(r.raw.includes('manpower=50'));assert.ok(!r.raw.includes('manpower=100'));
 assert.ok(r.raw.includes('victory_points={20 8}'));assert.ok(r.raw.includes('victory_points={10 5}'));assert.ok(r.raw.includes('10={bunker=1}'));
});
test('merge rejects overlap, duplicate records and non-highest removal policy',()=>{
 assert.throws(()=>mergeStates(a,a));assert.throws(()=>mergeStates(a,{...b,raw:b.raw.replace('owner=BBB','owner=BBB victory_points={10 8}')}));
 assert.throws(()=>requireHighestState(1,[1,2,3]));assert.doesNotThrow(()=>requireHighestState(3,[1,2,3]));
});
test('merge and deletion undo/redo as one membership-conserving operation',()=>{
 const z={...a,...mergeStates(b,a)},store=new Map([[1,a],[2,b]]),provinces=new Map([...a.members.map(id=>[id,{kind:'land',state:1}]),[20,{kind:'land',state:2}]]),journal=new TransactionJournal();
 const apply=entries=>{const ready=prepareReplacements(entries,id=>store.get(id),e=>e);const moves=topologyChanges(ready,id=>provinces.get(id));for(const [pid,id] of moves)provinces.get(pid).state=id;for(const e of ready){if(e.after)store.set(e.id,e.after);else store.delete(e.id);}};
 assert.ok(journal.commit([{id:2,before:b,after:undefined},{id:1,before:a,after:z}],apply));assert.equal(provinces.get(20).state,1);assert.equal(store.has(2),false);
 assert.ok(journal.undo(apply));assert.equal(store.get(2),b);assert.equal(provinces.get(20).state,2);
 assert.ok(journal.redo(apply));assert.equal(store.has(2),false);
});
