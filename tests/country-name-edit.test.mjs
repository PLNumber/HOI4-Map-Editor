import test from 'node:test';
import assert from 'node:assert/strict';
import {countryNameLanguage,countryNameSlots,countryNameDraft} from '../src/country-name-edit.ts';
const path='localisation/english/TNO_countries_l_english.yml';
const raw='\ufeffl_english:\r\n AAA: "Example"\r\n AAA_DEF:0 "the Example" # keep\r\n AAA_custom_ADJ: "Examplean"\r\n BBB: "Other"\r\n AAA_dynamic: "$OTHER$"\r\n AAA_repeat: "One"\r\n AAA_repeat: "Two"\r\n';
test('discover standard, custom and nested country language sources',()=>{assert.equal(countryNameLanguage(path),'english');assert.equal(countryNameLanguage('localisation/korean/replace/country_names_l_korean.yml'),'korean');assert.equal(countryNameLanguage('localisation/english/../countries_l_english.yml'),undefined);assert.equal(countryNameLanguage('localisation/english/countries_l_korean.yml'),undefined);});
test('read plain country-specific keys and preserve ambiguity',()=>{assert.deepEqual(countryNameSlots(raw,'AAA','english').map(s=>s.key),['AAA','AAA_custom_ADJ','AAA_DEF']);assert.throws(()=>countryNameSlots(raw,'AAA','korean'));});
test('merge language-specific drafts and exact revert',()=>{const a={tag:'AAA',language:'english',path,key:'AAA',original:'Example',value:'New name'};const d=countryNameDraft([],a);assert.equal(d.length,1);assert.deepEqual(countryNameDraft(d,{...a,value:'Example'}),[]);assert.throws(()=>countryNameDraft(d,{...a,path:'localisation/english/countries_l_english.yml'}));assert.throws(()=>countryNameDraft(d,{...a,value:'$OTHER$'}));assert.throws(()=>countryNameDraft(d,{...a,key:'BBB'}));});
