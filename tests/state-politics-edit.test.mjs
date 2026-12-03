import test from 'node:test';
import assert from 'node:assert/strict';
import {countryTags,politicalSlots,patchStatePolitics} from '../src/state-politics-edit.ts';
const tags=['AAA','BBB','CCC'];
const raw='\ufeffstate={\r\n id=1\r\n history={ owner=AAA # keep\r\n add_core_of=AAA add_core_of=BBB add_claim_by=CCC 1939.1.1={owner=BBB add_core_of=CCC} }\r\n provinces={10}\r\n}\r\n';
const patch=(changes,source=raw)=>patchStatePolitics(source,1,tags,changes);
const slot=(source,key)=>politicalSlots(source,1).find(s=>s.key===key);
test('catalog requires unique actual country definitions and rejects unsafe paths',()=>{
 const files=new Set(['common/countries/a.txt','common/countries/b.txt']);
 assert.deepEqual(countryTags([{path:'common/country_tags/00.txt',raw:'AAA="countries/A.txt" BBB="countries/B.txt" CCC="countries/../B.txt" DDD="countries/missing.txt" EEE="countries/A.txt" EEE="countries/B.txt" dynamic_tags=yes'}],files),['AAA','BBB']);
});
test('owner exact replacement and controller insertion/removal preserve other history',()=>{
 assert.equal(patch([{key:'owner',values:['CCC']}]),raw.replace('owner=AAA','owner=CCC'));
 const next=patch([{key:'controller',values:['BBB']}]);assert.deepEqual(slot(next,'controller').values,['BBB']);
 assert.deepEqual(slot(patch([{key:'controller',values:[]}],next),'controller').values,[]);
});
test('repeated cores and claims are independently added and removed',()=>{
 const next=patch([{key:'add_core_of',values:['BBB','CCC']},{key:'add_claim_by',values:[]}]);
 assert.deepEqual(slot(next,'add_core_of').values,['BBB','CCC']);assert.deepEqual(slot(next,'add_claim_by').values,[]);
 assert.ok(next.includes('1939.1.1={owner=BBB add_core_of=CCC}'));assert.ok(next.includes('# keep'));
});
test('insert missing history and allow retained unknown existing tags',()=>{
 const next=patch([{key:'owner',values:['BBB']}],'state={id=1 provinces={10}}');
 assert.deepEqual(slot(next,'owner').values,['BBB']);
 assert.deepEqual(slot(patch([{key:'add_core_of',values:['ZZZ','CCC']}],raw.replace('add_core_of=AAA add_core_of=BBB','add_core_of=ZZZ')),'add_core_of').values,['ZZZ','CCC']);
});
test('reject unknown, injection, duplicate, owner deletion and wrong state',()=>{
 for(const values of [[],['ZZZ'],['AAA','BBB'],['AAA # injection']])assert.throws(()=>patch([{key:'owner',values}]));
 assert.throws(()=>patch([{key:'add_core_of',values:['AAA','AAA']}]));
 assert.throws(()=>patchStatePolitics(raw,2,tags,[{key:'owner',values:['BBB']}]));
});
test('ambiguous directives, opposite effects and embedded comments are protected',()=>{
 assert.ok(slot(raw.replace('owner=AAA','owner=AAA owner=BBB'),'owner').issue);
 assert.throws(()=>patch([{key:'add_core_of',values:['CCC']}],raw.replace('add_core_of=AAA','remove_core_of=AAA add_core_of=AAA')));
 assert.throws(()=>patch([{key:'add_core_of',values:['BBB']}],raw.replace('add_core_of=AAA','add_core_of # embedded\r\n =AAA')),/comment/);
});
test('batch rejection does not change original and no-op is byte identical',()=>{
 assert.throws(()=>patch([{key:'owner',values:['BBB']},{key:'add_claim_by',values:['ZZZ']}]));
 assert.equal(patch([{key:'owner',values:['AAA']},{key:'add_core_of',values:['AAA','BBB']}]),raw);
 assert.deepEqual(slot(raw,'owner').values,['AAA']);
});
