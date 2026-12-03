import test from 'node:test';
import assert from 'node:assert/strict';
import {countryCatalog,countryScalar,patchCountryCapital,patchCountryCulture} from '../src/country-catalog.ts';
const tags=raw=>({path:'common/country_tags/test.txt',raw});
const paths=['common/countries/Shared.txt','history/countries/AAA - Example.txt','history/countries/BBB.txt'];
test('shared definitions and distinct country histories',()=>{
 const result=countryCatalog([tags('AAA = "countries/Shared.txt"\nBBB = "countries/Shared.txt"')],paths);
 assert.deepEqual(result.entries.map(e=>[e.tag,e.sharedWith,e.history,e.issues]),[['AAA',['BBB'],paths[1],[]],['BBB',['AAA'],paths[2],[]]]);
});
test('duplicate tags, path ambiguity and invalid traversal are visible',()=>{
 const r=countryCatalog([tags('AAA="countries/Shared.txt"\nAAA="countries/../Shared.txt"\nBBB="countries/absent.txt"')],[...paths,'common/countries/shared.txt']);
 assert.equal(r.entries.length,3);assert.ok(r.entries[0].issues.includes('Duplicate tag'));assert.ok(r.entries[0].issues.includes('Missing or ambiguous definition path'));assert.ok(r.entries[1].issues.includes('Unsafe definition path'));assert.equal(r.entries[2].definition,null);
});
test('malformed tag files and duplicate histories are not silently resolved',()=>{
 const r=countryCatalog([tags('AAA="countries/Shared.txt"'),{path:'common/country_tags/broken.txt',raw:'BBB={'}],[...paths,'history/countries/AAA-other.txt']);
 assert.equal(r.issues.length,1);assert.equal(r.entries[0].history,null);assert.ok(r.entries[0].issues.includes('Ambiguous history files'));
});
test('capital patch preserves dated effects, CRLF and BOM',()=>{
 const s='\ufeff# base\r\ncapital = 12 # keep\r\n2000.1.1={ capital=99 }\r\n';
 assert.equal(patchCountryCapital(s,34,new Set([34])),s.replace('12','34'));assert.throws(()=>patchCountryCapital(s,55,new Set([34])));assert.throws(()=>patchCountryCapital('capital=12 capital=13',34,new Set([34])));
});
test('culture patch validates catalog and preserves other fields',()=>{
 const s='graphical_culture = old # preserve\ncustom = { unknown=yes }';
 assert.equal(patchCountryCulture(s,'graphical_culture','new_culture',new Set(['new_culture'])),s.replace('old','new_culture'));assert.throws(()=>patchCountryCulture(s,'graphical_culture','new_culture',new Set()));assert.equal(countryScalar('capital=1 capital=2','capital').value,null);
});
