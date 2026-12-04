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
