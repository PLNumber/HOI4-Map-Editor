import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceCatalog,initialReferences,patchInitialReferences,referenceDraft,validateIndependentRecruitments,validateGeneratedRecruitmentBaseline} from '../src/country-initial-refs.ts';
const raw='\ufeffcapital=1\r\nset_technology={ old=1 # keep\r\n unknown=1 }\r\nadd_ideas={ law spirit }\r\nif={limit={always=yes} set_technology={ conditional=1 }}\r\n';
const tech=referenceCatalog(['technologies={old={} new={} dup={} }','technologies={dup={} }'],'set_technology');
const ideas=referenceCatalog(['ideas={country={spirit={} new_spirit={}} economy={law={} new_law={}}}'],'add_ideas');
test('catalog uses correct scopes and excludes duplicate IDs',()=>{assert.deepEqual([...tech.keys()],['old','new']);assert.equal(ideas.get('new_law'),'economy');assert.equal(ideas.get('new_spirit'),'country');});
test('add/remove direct grants preserve nested history and comments',()=>{const next=patchInitialReferences(raw,[{kind:'set_technology',key:'new',enabled:true},{kind:'add_ideas',key:'spirit',enabled:false}]);assert.deepEqual(initialReferences(next,'set_technology'),['old','unknown','new']);assert.deepEqual(initialReferences(next,'add_ideas'),['law']);assert.ok(next.includes('# keep\r\n'));assert.ok(next.includes('set_technology={ conditional=1 }'));});
test('reject ambiguous blocks, dynamic values and embedded comments',()=>{assert.throws(()=>initialReferences(raw+'set_technology={new=1}','set_technology'));assert.throws(()=>initialReferences('add_ideas={foo=bar}','add_ideas'));assert.throws(()=>patchInitialReferences('set_technology={old # keep\n=1}',[{kind:'set_technology',key:'old',enabled:false}]));});
test('draft restores exact original and composes with capital',()=>{const path='history/countries/AAA.txt',a=referenceDraft('AAA',path,raw,raw,undefined,{kind:'set_technology',key:'new',enabled:true},tech);const b=referenceDraft('AAA',path,raw,a.modified,a,{kind:'add_ideas',key:'spirit',enabled:false},ideas);assert.equal(patchInitialReferences(raw.replace('capital=1','capital=2'),b.changes),b.modified.replace('capital=1','capital=2'));const c=referenceDraft('AAA',path,raw,b.modified,b,{kind:'set_technology',key:'new',enabled:false},tech);assert.equal(referenceDraft('AAA',path,raw,c.modified,c,{kind:'add_ideas',key:'spirit',enabled:true},ideas),undefined);assert.throws(()=>referenceDraft('AAA',path,raw,raw,a,{kind:'add_ideas',key:'spirit',enabled:false},ideas));});
test('unknown additions and duplicates rejected',()=>{assert.throws(()=>referenceDraft('AAA','history/countries/AAA.txt',raw,raw,undefined,{kind:'set_technology',key:'dup',enabled:true},tech));assert.throws(()=>patchInitialReferences(raw,[{kind:'add_ideas',key:'law',enabled:true}]));});

test('initial recruits precede direct politics without moving existing effects',()=>{
 const source='\ufeffcapital=1\r\nif={set_politics={}}\r\nrecruit_character=AAA_old\r\nset_politics={ruling_party=neutrality}\r\n# keep\r\n';
 const change={kind:'recruit_character',key:'AAA_new',enabled:true};
 assert.equal(patchInitialReferences(source,[change]),source.replace('\r\nset_politics={ruling_party','\r\n\r\nrecruit_character = AAA_new\r\nset_politics={ruling_party'));
 assert.throws(()=>patchInitialReferences('set_politics=no',[change]));
 assert.throws(()=>patchInitialReferences('set_politics={} set_politics={}',[change]));
 assert.equal(patchInitialReferences('capital=1\n',[change]),'capital=1\n\nrecruit_character = AAA_new\n');
});

test('recruitment catalog combines source and independent identities and rejects case variants',()=>{
 const catalog=referenceCatalog(['characters={AAA_old={} DUP={} }','characters={AAA_new={} dup={} }'],'recruit_character');
 assert.deepEqual([...catalog.keys()],['AAA_old','AAA_new']);
});
test('independent characters have one initial country and cannot be removed while assigned',()=>{
 const draft={id:'AAA_new'},a={tag:'AAA',changes:[{kind:'recruit_character',key:draft.id,enabled:true}]},b={...a,tag:'BBB'};
 assert.doesNotThrow(()=>validateIndependentRecruitments([draft],[a]));
 assert.throws(()=>validateIndependentRecruitments([draft],[a,b]));
 assert.throws(()=>validateIndependentRecruitments([], [a],[draft]));
 assert.doesNotThrow(()=>validateIndependentRecruitments([],[],[draft]));
});

test('new country assignment protects the exact generated history baseline',()=>{
 const path='history/countries/AAA - Editor.txt',raw='set_politics={ ruling_party=neutrality }',catalog=new Map([['AAA_new','character']]);
 const d=referenceDraft('AAA',path,raw,raw,undefined,{kind:'recruit_character',key:'AAA_new',enabled:true},catalog);
 assert.doesNotThrow(()=>validateGeneratedRecruitmentBaseline([d],'AAA',{[path]:raw}));
 assert.throws(()=>validateGeneratedRecruitmentBaseline([d],'AAA',undefined));
 assert.throws(()=>validateGeneratedRecruitmentBaseline([d],'AAA',{[path]:raw+'\ncapital=2'}));
 assert.doesNotThrow(()=>validateGeneratedRecruitmentBaseline([],'AAA',undefined));
});

test('initial recruitment rejects ambiguous case variants',()=>{
 assert.throws(()=>initialReferences('recruit_character=AAA_new recruit_character=aaa_NEW','recruit_character'));
 assert.throws(()=>patchInitialReferences('recruit_character=aaa_NEW',[{kind:'recruit_character',key:'AAA_new',enabled:true}]));
});
