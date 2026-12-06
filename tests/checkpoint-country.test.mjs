import test from 'node:test';
import assert from 'node:assert/strict';
import {planCountryCheckpoint} from '../src/checkpoint-country.ts';
import {colorDraft} from '../src/country-color-edit.ts';
import {encodeFlagTga,FLAG_SIZES} from '../src/country-flags.ts';
function payload(){const data={};for(const key of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])data[key]=[];for(const key of ['newProvince','mergedProvince','countryColor','advisorCategory'])data[key]=null;return data;}
const tags=new Set(['SYN']),states=new Set([1,2]);
test('country capital, colors, names, cultures and flags replay together',()=>{
 const data=payload();
 data.countryChanges=[{tag:'SYN',path:'history/countries/SYN.txt',original:'capital = 1',modified:'capital = 2',state:2}];
 data.countryColor=colorDraft('SYN = { color = rgb { 1 2 3 } }',undefined,{tag:'SYN',field:'color',value:'#040506'});
 data.countryNames=[{tag:'SYN',language:'english',path:'localisation/english/countries_l_english.yml',key:'SYN',original:'Old',value:'New'}];
 data.countryCultures=[{tag:'SYN',path:'common/countries/Synthetic.txt',original:'graphical_culture = old',modified:'graphical_culture = new',changes:[{field:'graphical_culture',value:'new'}]}];
 const images=v=>FLAG_SIZES.map(({width,height})=>Array.from(encodeFlagTga({width,height,rgba:new Uint8ClampedArray(width*height*4).fill(v)})));
 data.countryFlags=[{tag:'SYN',stem:'SYN',original:images(0),modified:images(255)}];
 const plan=planCountryCheckpoint(JSON.stringify(data),tags,states);assert.equal(plan.capitals[0].state,2);assert.equal(plan.color.modified,data.countryColor.modified);assert.equal(plan.names[0].value,'New');assert.equal(plan.cultures[0].modified,'graphical_culture = new');assert.equal(plan.flags.length,1);
 data.countryChanges[0].modified+='\nowner = SYN';assert.throws(()=>planCountryCheckpoint(JSON.stringify(data),tags,states));
 data.countryChanges[0].modified='capital = 2';data.newCountry=[{}];assert.throws(()=>planCountryCheckpoint(JSON.stringify(data),tags,states));
});
test('country preview rejects duplicate names and missing tags',()=>{const d=payload(),e={tag:'SYN',language:'english',path:'localisation/english/countries_l_english.yml',key:'SYN',original:'Old',value:'New'};d.countryNames=[e,e];assert.throws(()=>planCountryCheckpoint(JSON.stringify(d),tags,states));d.countryNames=[e];assert.throws(()=>planCountryCheckpoint(JSON.stringify(d),new Set(),states));});

test('politics and initial references replay with a capital change and reject conflicts',async()=>{
 const {politicsDraft}=await import('../src/country-politics.ts');
 const {referenceDraft}=await import('../src/country-initial-refs.ts');
 const d=payload(),raw='capital = 1\nset_stability = 0.5\nset_technology = { old_tech = 1 }\nset_politics = { ruling_party = neutrality }\n1939.1.1 = { set_war_support = 0.2 }',path='history/countries/SYN.txt';
 d.countryChanges=[{tag:'SYN',path,original:raw,modified:raw.replace('capital = 1','capital = 2'),state:2}];
 const known=new Set(['neutrality','democratic']);
 let p=politicsDraft('SYN',path,raw,raw,undefined,{field:'ruling_party',value:'democratic'},known);
 p=politicsDraft('SYN',path,raw,p.modified,p,{field:'set_war_support',date:'1939.1.1',value:'0.4'},known);
 d.countryPolitics=[p];d.countryReferences=[referenceDraft('SYN',path,raw,raw,undefined,{kind:'set_technology',key:'new_tech',enabled:true},new Map([['new_tech','technology']]))];
 const plan=planCountryCheckpoint(JSON.stringify(d),tags,states);
 assert.equal(plan.politics[0].modified,p.modified);assert.equal(plan.references[0].changes[0].key,'new_tech');
 const copy=JSON.parse(JSON.stringify(d));copy.countryPolitics[0].modified+='\nfoo = bar';assert.throws(()=>planCountryCheckpoint(JSON.stringify(copy),tags,states));
 const conflict=JSON.parse(JSON.stringify(d));conflict.countryChanges[0].original+='\n';conflict.countryChanges[0].modified+='\n';assert.throws(()=>planCountryCheckpoint(JSON.stringify(conflict),tags,states));
 d.countryReferences[0].changes[0].kind='unknown';assert.throws(()=>planCountryCheckpoint(JSON.stringify(d),tags,states));
});
