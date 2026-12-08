import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runVanillaReferenceRegression,runVanillaRegression} from '../scripts/vanilla-regression.mjs';
test('original reference subset reports missing domains and never claims installation acceptance',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'hoi4-reference-'));
 try{
  await mkdir(path.join(root,'common/characters'),{recursive:true});
  await writeFile(path.join(root,'common/characters/AAA.txt'),'characters = { AAA_test = { name = AAA_test country_leader = { ideology = liberalism } } }');
  const r=await runVanillaReferenceRegression(root);
  assert.equal(r.status,'PARTIAL');assert.equal(r.domains.characters.status,'PASS');assert.equal(r.domains.characters.count,1);assert.equal(r.domains.focus.status,'MISSING');assert.ok(r.missing.includes('map/provinces.bmp'));
  await assert.rejects(runVanillaRegression(root));
 }finally{await rm(root,{recursive:true,force:true});}
});
test('empty reference collection cannot report acceptance',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'hoi4-reference-empty-'));
 try{assert.equal((await runVanillaReferenceRegression(root)).status,'FAIL');}finally{await rm(root,{recursive:true,force:true});}
});
