import test from 'node:test';
import assert from 'node:assert/strict';
import {GAME_LANGUAGES,stateNameLanguage,parseStateNames,validStateName,updateNames,stateNameKey,nameEntries} from '../src/state-localisation.ts';
test('detect native language files without accepting arbitrary language paths',()=>{
 assert.equal(GAME_LANGUAGES.length,10);for(const l of GAME_LANGUAGES)assert.equal(stateNameLanguage('localisation/'+l+'/state_names_l_'+l+'.yml'),l);
 assert.equal(stateNameLanguage('localisation/other/state_names_l_other.yml'),undefined);
});
test('parse unicode BOM and protect duplicate or unsupported entries',()=>{
 const m=parseStateNames('\ufeffl_japanese:\r\n STATE_1:0 "東京"\r\n STATE_2:0 "A"\r\n STATE_2:0 "B"\r\n STATE_3:0 "a\\"b"\r\n','japanese');
 assert.equal(m.get(1),'東京');assert.equal(m.get(2),null);assert.equal(m.get(3),null);
 assert.throws(()=>parseStateNames('l_english:\n','japanese'));
});
test('optional overrides and removal preserve other languages',()=>{
 const cats=new Map([['english',new Map([[1,'Original']])],['korean',new Map([[1,'원본']])]]);
 const a=updateNames({}, {english:'New',korean:'새 이름'},cats,1);
 assert.deepEqual(updateNames(a,{english:''},cats,1),{korean:'새 이름'});
 assert.deepEqual(updateNames(a,{english:'Original'},cats,1),{korean:'새 이름'});
 assert.deepEqual(nameEntries(a).map(e=>e.language),['english','korean']);
});
test('plain names and canonical state keys only',()=>{
 for(const s of ['서울','São Paulo','Łódź','Москва','北京',"St. John's"])assert.ok(validStateName(s));
 for(const s of ['',' a','a\nb','a"b','a\\b','$KEY$','[ROOT.GetName]','§Rname'])assert.ok(!validStateName(s));
 assert.ok(stateNameKey(1,'STATE_1'));assert.ok(!stateNameKey(1,'STATE_2'));
});
test('ambiguous and unavailable languages reject entire draft',()=>{
 const cats=new Map([['english',new Map([[1,'Old']])],['korean',new Map([[1,null]])]]);
 const original={english:'New'};
 assert.throws(()=>updateNames(original,{english:'Other',korean:'이름'},cats,1));
 assert.throws(()=>updateNames(original,{japanese:'東京'},cats,1));
 assert.deepEqual(original,{english:'New'});
});
