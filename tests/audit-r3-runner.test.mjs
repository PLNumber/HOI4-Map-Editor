import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {runVanillaRegression} from '../scripts/vanilla-regression.mjs';

test('installed-source runner reports partial catalogs without writing input files',async()=>{
 const root=await mkdtemp(path.join(tmpdir(),'hoi4-regression-fixture-'));
 const files={
  'map/definition.csv':'synthetic marker',
  'common/characters/SYN.txt':'characters = { SYN_élise = { name = SYN_élise } }',
  'history/countries/SYN.txt':'recruit_character = SYN_élise',
  'common/country_leader/traits.txt':'leader_traits = { synthetic-trait = {} }',
  'common/unit_leader/traits.txt':'leader_traits = { synthetic = { type = land } }',
  'common/unit_leader/00_skills.txt':'skills = {}',
  'common/national_focus/good.txt':'focus_tree = { focus = { id = SYN_focus } }',
  'common/national_focus/bad.txt':'focus_tree = {',
  'common/ideas/good.txt':'ideas = { country = { SYN_spirit = {} } }',
  'common/technologies/good.txt':'technologies = { SYN_tech = {} }'
 };
 try{
  for(const [name,raw] of Object.entries(files)){const file=path.join(root,name);await mkdir(path.dirname(file),{recursive:true});await writeFile(file,raw);}
  const report=await runVanillaRegression(root);
  assert.equal(report.status,'PARTIAL');assert.equal(report.domains.characters.count,1);
  assert.equal(report.domains.focus.count,1);assert.equal(report.domains.focus.complete,false);
  assert.equal(report.failures.length,0);assert.equal(report.domains.unitTraits.count,1);
  const baseline=await runVanillaRegression(root,{auditBaseline:true});assert.equal(baseline.status,'FAIL');
  for(const [name,raw] of Object.entries(files))assert.equal(await readFile(path.join(root,name),'utf8'),raw);
 }finally{await rm(root,{recursive:true,force:true});}
});
