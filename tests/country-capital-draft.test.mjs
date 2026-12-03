import test from 'node:test';
import assert from 'node:assert/strict';
import {capitalDraft} from '../src/country-capital-draft.ts';
const entry={tag:'AAA',tagPath:'common/country_tags/test.txt',definition:'common/countries/Shared.txt',history:'history/countries/AAA.txt',sharedWith:['BBB'],issues:[]};
const raw='\ufeff# comment\r\ncapital = 1 # keep\r\n2000.1.1 = { capital = 3 }\r\n';
const states=new Set([1,2,3]);
test('capital draft retains original source across repeated edits and restores exactly',()=>{
 const a=capitalDraft(entry,raw,undefined,2,states);assert.equal(a.modified,raw.replace('capital = 1','capital = 2'));
 const b=capitalDraft(entry,a.modified,a,3,states);assert.equal(b.original,raw);assert.equal(b.modified,raw.replace('capital = 1','capital = 3'));
 assert.equal(capitalDraft(entry,b.modified,b,1,states),undefined);
});
test('shared definition does not affect separate country history',()=>{assert.equal(capitalDraft(entry,raw,undefined,2,states).path,entry.history);});
test('stale, unresolved, missing and invalid fields are rejected',()=>{
 const a=capitalDraft(entry,raw,undefined,2,states);assert.throws(()=>capitalDraft(entry,raw,a,3,states));assert.throws(()=>capitalDraft({...entry,issues:['Duplicate tag']},raw,undefined,2,states));
 assert.throws(()=>capitalDraft(entry,'# no capital',undefined,2,states));assert.throws(()=>capitalDraft(entry,raw,undefined,99,states));assert.throws(()=>capitalDraft(entry,'capital=1 capital=2',undefined,2,states));
});
