import test from 'node:test';
import assert from 'node:assert/strict';
import {registrationKind} from '../src/country-tag-policy.ts';
import {countryCatalog} from '../src/country-catalog.ts';
test('classify only first unique explicit dynamic marker',()=>{
 assert.equal(registrationKind('# dynamic_tags=yes\nAAA="countries/A.txt"'),'normal');
 assert.equal(registrationKind('\ufeff# header\r\ndynamic_tags=yes\r\nD01="countries/A.txt"'),'dynamic');
 for(const raw of ['dynamic_tags=no','dynamic_tags=yes dynamic_tags=yes','AAA="countries/A.txt" dynamic_tags=yes','dynamic_tags={yes}'])assert.equal(registrationKind(raw),'unresolved');
});
test('catalog preserves shared definitions, dynamic entries and duplicate collisions',()=>{
 const result=countryCatalog([{path:'common/country_tags/a.txt',raw:'PD2="countries/A.txt"'},{path:'common/country_tags/b.txt',raw:'dynamic_tags=yes D01="countries/A.txt" PD2="countries/A.txt"'}],['common/countries/A.txt']);
 assert.equal(result.entries.find(e=>e.tag==='D01').registration,'dynamic');
 assert.deepEqual(result.entries.filter(e=>e.tag==='PD2').map(e=>e.registration),['normal','dynamic']);
 assert.ok(result.entries.filter(e=>e.tag==='PD2').every(e=>e.issues.includes('Duplicate tag')));
 const invalid=countryCatalog([{path:'common/country_tags/a.txt',raw:'PD2="countries/A.txt" dynamic_tags=yes'}],['common/countries/A.txt']);
 assert.equal(invalid.entries[0].registration,'unresolved');assert.equal(invalid.issues.length,1);
});

import {validNewCountryTag} from '../src/country-tag-policy.ts';
import {validateCountryCreate,characterCloneId,characterClonePath,landOobClonePath} from '../src/country-create.ts';
import {draftTagTransition} from '../src/country-lifecycle.ts';
import {draftRemoval} from '../src/country-draft-removal.ts';
test('ordinary numeric tag policy and reserved editor pool',()=>{
 for(const tag of ['AAA','PD2','G01','AB9'])assert.equal(validNewCountryTag(tag),true);
 for(const tag of ['D00','D99','1AB','123','ab1','A/B','A','ABCD',''])assert.equal(validNewCountryTag(tag),false);
});
test('numeric identity works across creation, paths and reversible draft lifecycle',()=>{
 const input={tag:'PD2',name:'Example',adjective:'Example',color:'#123456',capital:1,template:'AAA',ideology:'custom'};
 const state={id:1,owner:'AAA',lossy:false};
 assert.equal(validateCountryCreate(input,['AAA'],state).tag,'PD2');
 assert.throws(()=>validateCountryCreate(input,['AAA','pd2'],state));
 assert.equal(characterCloneId('PD2','AAA_general'),'PD2_editor_AAA_general');
 assert.equal(characterClonePath('PD2'),'common/characters/zz_editor_PD2.txt');
 assert.equal(landOobClonePath('PD2'),'history/units/PD2_editor_land.txt');
 assert.deepEqual(draftTagTransition('PD2','G01',['PD2']),{remove:'PD2',add:'G01'});
 assert.equal(draftRemoval({plan:{request:{tag:'PD2'}}},'PD2',true).after,undefined);
});
