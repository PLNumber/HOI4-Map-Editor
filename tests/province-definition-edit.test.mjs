import test from 'node:test';
import assert from 'node:assert/strict';
import {provincePropertyCatalog,continentNames,validateProvinceProperties,changedDefinitions} from '../src/province-definition-edit.ts';
import {SessionJournal,prepareReplacements} from '../src/edit-transaction.ts';
const provinces=[{id:1,kind:'land',terrain:'plains',continent:'1'},{id:2,kind:'land',terrain:'custom_valley',continent:'9'},{id:3,kind:'sea',terrain:'ocean',continent:'0'}];
const catalog=provincePropertyCatalog(provinces);
test('dynamic observed land values, no ocean or zero continent',()=>{
 assert.deepEqual(catalog,{terrains:['custom_valley','plains'],continents:['1','9']});
 assert.deepEqual(validateProvinceProperties(provinces[0],{terrain:'custom_valley',continent:'9'},catalog),{terrain:'custom_valley',continent:'9'});
});
test('continent names follow native list order and reject duplicates',()=>{
 assert.deepEqual([...continentNames('\ufeffcontinents = { europe # comment\n asia custom }')],[['1','europe'],['2','asia'],['3','custom']]);
 assert.throws(()=>continentNames('continents={europe europe}'));
});
test('reject sea edits, injected values and unobserved catalog entries',()=>{
 for(const value of [{terrain:'ocean',continent:'1'},{terrain:'plains;bad',continent:'1'},{terrain:'plains',continent:'0'},{terrain:'plains',continent:'2'}])assert.throws(()=>validateProvinceProperties(provinces[0],value,catalog));
 assert.throws(()=>validateProvinceProperties(provinces[2],{terrain:'plains',continent:'1'},catalog));
});
test('export only actual differences, sorted by province ID',()=>{
 const a={terrain:'plains',continent:'1'},b={terrain:'custom_valley',continent:'9'},original=new Map([[2,b],[1,a]]);
 assert.deepEqual(changedDefinitions(original,new Map([[2,b],[1,b]])),[{id:1,original:a,modified:b}]);
 assert.deepEqual(changedDefinitions(original,original),[]);
});
test('single chronological undo/redo across separate state and definition adapters',()=>{
 const j=new SessionJournal(),a={value:'state'},b={terrain:'plains'},aa={value:'new'},bb={terrain:'forest'},s=new Map([[1,a]]),p=new Map([[1,b]]);
 const apply=store=>entries=>{for(const e of prepareReplacements(entries,id=>store.get(id),e=>e))store.set(e.id,e.after);};
 j.commit([{id:1,before:a,after:aa}],apply(s));j.commit([{id:1,before:b,after:bb}],apply(p));
 assert.ok(j.undo());assert.equal(p.get(1),b);assert.equal(s.get(1),aa);
 assert.ok(j.undo());assert.equal(s.get(1),a);assert.ok(j.redo());assert.ok(j.redo());assert.equal(p.get(1),bb);
});
