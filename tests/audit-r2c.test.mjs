import test from 'node:test';
import assert from 'node:assert/strict';
import {readCatalogSources,scanCatalogRecords,combineCatalogScan} from '../src/source-catalog-scan.ts';
import {scanReferenceCatalog} from '../src/country-initial-refs.ts';
import {parseUnitTraitCatalogFile} from '../src/unit-trait-create.ts';
test('audit: read and parse failures remain explicit, partial results cannot be complete',async()=>{
 const read=await readCatalogSources(['ok.txt','missing.txt','bad.txt'],async path=>{
  if(path==='missing.txt')throw Error('unreadable');
  return path==='bad.txt'?'ideas = {':'ideas = { country = { good = {} } }';
 },1000);
 const scan=combineCatalogScan(read,scanReferenceCatalog(read.value,'add_ideas'));
 assert.deepEqual([...scan.value.keys()],['good']);assert.equal(scan.complete,false);
 assert.equal(scan.diagnostics.length,2);assert.match(scan.diagnostics[0],/^missing.txt:/);assert.match(scan.diagnostics[1],/^bad.txt:/);
 assert.equal((await readCatalogSources([],async()=>'',100)).complete,false);
 await assert.rejects(readCatalogSources(['a','A'],async()=>'',100));
 await assert.rejects(readCatalogSources(['a'],async()=> '123',2));
 await assert.rejects(readCatalogSources(['a'],async()=> '',100,()=>false));
});
test('audit: trait previews preserve duplicate rows and quarantine malformed sources',()=>{
 const scan=scanCatalogRecords([{path:'a.txt',raw:'leader_traits = { same = { type = land } }'},{path:'b.txt',raw:'leader_traits = { same = { type = navy } }'},{path:'bad.txt',raw:'leader_traits = {'}],s=>parseUnitTraitCatalogFile(s.path,s.raw));
 assert.equal(scan.complete,false);assert.equal(scan.diagnostics.length,1);assert.deepEqual(scan.value.map(x=>x.id),['same','same']);
});
