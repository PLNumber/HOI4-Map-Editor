import test from 'node:test';
import assert from 'node:assert/strict';
import {createStateFromProvince,readMembers,topologyChanges} from '../src/state-transfer.ts';
import {TransactionJournal,prepareReplacements} from '../src/edit-transaction.ts';
const a={id:1,members:[10,11],raw:'state={id=1 provinces={10 11} manpower=100 history={owner=AAA victory_points={10 5} buildings={10={bunker=1} factory=2}}}'};
const options={id:2,owner:'AAA',category:'town',manpower:'0'};
test('create a single-province state, move direct records without changing source totals',()=>{
 const r=createStateFromProvince(a,10,options);
 assert.deepEqual(r.source.members,[11]);assert.deepEqual(r.target.members,[10]);
 assert.ok(r.source.raw.includes('manpower=100'));assert.ok(r.source.raw.includes('factory=2'));
 assert.ok(r.target.raw.includes('name = "STATE_2"'));assert.ok(r.target.raw.includes('victory_points={10 5}'));assert.ok(r.target.raw.includes('10={bunker=1}'));
 assert.deepEqual(readMembers(r.target.raw,2),[10]);
});
test('reject invalid source, new ID and injected fields',()=>{
 for(const change of [{id:1},{id:0},{owner:'AAA # x'},{category:'town}'},{manpower:'-1'}])assert.throws(()=>createStateFromProvince(a,10,{...options,...change}));
 assert.throws(()=>createStateFromProvince(a,99,options));
 assert.throws(()=>createStateFromProvince({id:1,members:[10],raw:'state={id=1 provinces={10}}'},10,options));
});
test('detected dated reference blocks creation',()=>{
 const source={...a,raw:a.raw.replace('owner=AAA','owner=AAA 1939.1.1={victory_points={10 8}}')};assert.throws(()=>createStateFromProvince(source,10,options));
});
test('creation, undo and redo conserve membership in one transaction',()=>{
 const r=createStateFromProvince(a,10,options),aa={id:1,...r.source},bb={id:2,...r.target};
 const store=new Map([[1,a]]),provinces=new Map([[10,{kind:'land',state:1}],[11,{kind:'land',state:1}]]),journal=new TransactionJournal();
 const apply=entries=>{const ready=prepareReplacements(entries,id=>store.get(id),e=>e);const moves=topologyChanges(ready,id=>provinces.get(id));for(const [pid,id] of moves)provinces.get(pid).state=id;for(const e of ready){if(e.after)store.set(e.id,e.after);else store.delete(e.id);}};
 const entries=[{id:1,before:a,after:aa},{id:2,before:undefined,after:bb}];
 assert.ok(journal.commit(entries,apply));assert.equal(provinces.get(10).state,2);assert.equal(store.get(2),bb);
 assert.ok(journal.undo(apply));assert.equal(provinces.get(10).state,1);assert.equal(store.has(2),false);
 assert.ok(journal.redo(apply));assert.equal(provinces.get(10).state,2);
 assert.throws(()=>topologyChanges([{id:2,before:undefined,after:bb}],id=>provinces.get(id)));
});
