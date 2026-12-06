import test from 'node:test';
import assert from 'node:assert/strict';
import {displayCountryFile,literalDisplayNames,countryVariants} from '../src/display-localisation.ts';
import {capitalDefinition} from '../src/map-details.ts';
test('country names distinguish base and explicit regime variants, never choose a regime',()=>{
 const en=literalDisplayNames(['l_english:\n AAA_democratic:0 "Republic A"\n AAA_fascism:0 "State A"\n AAA_fascism_DEF:0 "the State A"\n BBB:0 "Base B"\n BBB_neutrality:0 "$BBB$"','l_english:\n AAA_communism:0 "Old"\n AAA_communism:0 "Duplicate"'],'english');
 const ko=literalDisplayNames(['\uFEFFl_korean:\n AAA_democratic:0 "공화국 A"'],'korean');
 assert.equal(en.has('AAA'),false);assert.equal(en.get('BBB'),'Base B');
 assert.deepEqual(countryVariants('AAA','korean',en,ko),[{key:'AAA_democratic',value:'공화국 A',language:'korean'},{key:'AAA_fascism',value:'State A',language:'english'}]);
 assert.equal(countryVariants('BBB','english',en,ko).length,0);
 assert.equal(displayCountryFile('localisation/english/dlc/foo_countries_l_english.yml'),'english');
 assert.equal(displayCountryFile('localisation/english/parties_l_english.yml'),undefined);
});
test('capital diagnostics distinguish conditional scripts, missing, malformed and invalid states',()=>{
 const p='history/countries/AAA.txt',states=new Set([1,2]);
 const probe=raw=>capitalDefinition(raw,p,states);
 assert.equal(probe('if = { set_capital = { state = 2 } }').issue,'Scripted or conditional capital; no direct assignment');
 assert.equal(probe('set_politics = {}').issue,'No direct capital assignment');
 assert.equal(probe('capital = 1 if = {').issue,'Unbalanced country history');
 assert.equal(probe('capital = 1 capital = 2').issue,'Ambiguous direct capital');
 assert.equal(probe('capital = 9').issue,'Invalid direct capital state');
 assert.equal(probe('capital = 1 # keep\n if = { capital = 2 }').state,1);
});
