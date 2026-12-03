import test from 'node:test';
import assert from 'node:assert/strict';
import {transferProvince,readMembers,topologyChanges} from '../src/state-transfer.ts';
const a={id:1,members:[10,11],raw:'\ufeffstate={id=1 provinces={10 11} manpower=100 history={owner=AAA victory_points={10 5} # adjacent\n victory_points={11 3} buildings={factory=2 10={bunker=1 # inside\n} } 1939.1.1={owner=BBB}}}'};
const b={id:2,members:[20],raw:'state={id=2 provinces={20} history={owner=BBB}}'};
const transfer=(x=a,y=b,p=10)=>transferProvince(x,y,p);
test('transfer exact membership and direct VP/facility record, preserve state totals and unrelated history',()=>{
 const r=transfer();assert.deepEqual(r.source.members,[11]);assert.deepEqual(r.target.members,[20,10]);
 assert.ok(r.target.raw.includes('victory_points={10 5}'));assert.ok(r.target.raw.includes('10={bunker=1 # inside\n}'));
 assert.ok(r.source.raw.includes('victory_points={11 3}'));assert.ok(r.source.raw.includes('factory=2'));assert.ok(r.source.raw.includes('manpower=100'));assert.ok(r.source.raw.includes('# adjacent'));assert.ok(r.source.raw.includes('1939.1.1={owner=BBB}'));
});
test('transfer plain province into state without history',()=>{
 const r=transfer(a,{...b,raw:'state={id=2 provinces={20}}'},11);assert.deepEqual(r.target.members,[20,11]);assert.ok(r.target.raw.includes('victory_points={11 3}'));
});
test('reject same state, last member, missing member or stale native membership',()=>{
 assert.throws(()=>transfer(a,a));assert.throws(()=>transfer(b,a,20));assert.throws(()=>transfer(a,b,999));assert.throws(()=>transfer({...a,members:[11,10]}));
});
test('reject dated or conditional province references and destination collisions',()=>{
 assert.throws(()=>transfer({...a,raw:a.raw.replace('1939.1.1={owner=BBB}','1939.1.1={victory_points={10 7}}')}));
 assert.throws(()=>transfer(a,{...b,raw:b.raw.replace('owner=BBB','owner=BBB victory_points={10 3}')}));
 assert.throws(()=>transfer({...a,raw:a.raw.replace('victory_points={10 5}','victory_points={10 5} victory_points={10 6}')}));
});
test('preflight conserves membership and detects stale, foreign or duplicate provinces',()=>{
 const r=transfer(),afterA={...a,...r.source},afterB={...b,...r.target};
 const current=id=>({kind:'land',state:id===20?2:1}),entries=[{id:1,before:a,after:afterA},{id:2,before:b,after:afterB}];
 assert.deepEqual([...topologyChanges(entries,current)],[[10,2]]);
 assert.throws(()=>topologyChanges(entries.slice(0,1),current));
 assert.throws(()=>topologyChanges(entries,()=>({kind:'sea',state:1})));
 assert.throws(()=>readMembers('state={id=1 provinces={10 10}}',1));
});
