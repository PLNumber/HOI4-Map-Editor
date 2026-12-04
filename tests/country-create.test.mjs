import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCountryCreate} from '../src/country-create.ts';
const valid={tag:'XYZ',name:'New Republic',adjective:'Republican',color:'#AABBCC',capital:12,template:'AAA',ideology:'custom_group'};
const tags=['AAA','BBB'],state={id:12,owner:'BBB',lossy:false};
test('accept explicit new identity, state and custom ideology',()=>assert.deepEqual(validateCountryCreate(valid,tags,state),{...valid,color:'#aabbcc'}));
test('reject tag collisions and injected text',()=>{for(const p of [{tag:'AAA'},{tag:'X/1'},{tag:'xyz'},{name:'a"b'},{adjective:'$KEY$'},{ideology:'x\nfoo=1'},{color:'#aaa'}])assert.throws(()=>validateCountryCreate({...valid,...p},tags,state));});
test('reject missing, stale, unowned or lossy capital',()=>{for(const s of [undefined,{...state,id:13},{...state,owner:null},{...state,owner:'UNK'},{...state,lossy:true}])assert.throws(()=>validateCountryCreate(valid,tags,s));});
import {creationPaths,validateCreationTexts} from '../src/country-create.ts';
const request={...valid,stateSource:'history/states/12-Test.txt',stateOriginal:'state={id=12 history={owner=BBB}}',owner:'BBB'};
const paths=creationPaths(request),texts=Object.fromEntries([...Object.values(paths),request.stateSource].map(p=>[p,'new text']));
test('native plan has exact expected paths and copies data',()=>{const draft=validateCreationTexts(request,texts);assert.deepEqual(draft.texts,texts);assert.notEqual(draft.texts,texts);assert.notEqual(draft.request,request);});
test('reject unexpected, missing and unchanged state plan files',()=>{assert.throws(()=>validateCreationTexts(request,{...texts,'../bad':'x'}));const missing={...texts};delete missing[paths.history];assert.throws(()=>validateCreationTexts(request,missing));assert.throws(()=>validateCreationTexts(request,{...texts,[request.stateSource]:request.stateOriginal}));assert.throws(()=>validateCreationTexts({...request,stateSource:'history/states/../bad.txt'},texts));});
import {creationTransfers,validateCountrySettings,validateTerritoryIds,DEFAULT_COUNTRY_SETTINGS} from '../src/country-create.ts';
const extra={id:13,stateSource:'history/states/13-Test.txt',stateOriginal:'state={id=13 history={owner=AAA}}',owner:'AAA'};
test('multi-state plan requires every original transfer and capital',()=>{const r={...request,stateIds:[13,12],additionalStates:[extra]};const data={...texts,[extra.stateSource]:'changed state'};const draft=validateCreationTexts(r,data);assert.equal(creationTransfers(draft.request).length,2);assert.deepEqual(validateTerritoryIds(12,[13,12]),[12,13]);assert.throws(()=>validateCreationTexts(r,texts));assert.throws(()=>validateCreationTexts(r,{...data,[extra.stateSource]:extra.stateOriginal}));assert.throws(()=>creationTransfers({...r,stateIds:[12]}));});
test('reject duplicate identities, paths, missing capital and excess territory',()=>{assert.throws(()=>creationTransfers({...request,additionalStates:[{...extra,id:12}]}));assert.throws(()=>creationTransfers({...request,additionalStates:[{...extra,stateSource:request.stateSource.toUpperCase()}]}));assert.throws(()=>validateTerritoryIds(12,[13]));assert.throws(()=>validateTerritoryIds(1,Array.from({length:101},(_,i)=>i+1)));});
test('initial settings accept explicit bounds and reject invalid values',()=>{assert.deepEqual(validateCountrySettings({...DEFAULT_COUNTRY_SETTINGS,stability:0.75,elections:true}),{...DEFAULT_COUNTRY_SETTINGS,stability:0.75,elections:true});for(const p of [{researchSlots:1.5},{convoys:-1},{warSupport:1.01},{stability:NaN},{electionFrequency:0},{elections:'yes'}])assert.throws(()=>validateCountrySettings({...DEFAULT_COUNTRY_SETTINGS,...p}));});
import {inheritTemplateSettings} from '../src/country-create.ts';
test('copy only supported direct settings and preserve explicit defaults for missing values',()=>{const result=inheritTemplateSettings(DEFAULT_COUNTRY_SETTINGS,{set_research_slots:'4',set_stability:'.75',elections_allowed:'yes',ruling_party:'custom_group',set_popularities:'other=100',capital:'999',recruit_character:'AAA_person'});assert.equal(result.settings.researchSlots,4);assert.equal(result.settings.stability,.75);assert.equal(result.settings.elections,true);assert.equal(result.rulingParty,'custom_group');assert.equal(result.settings.convoys,0);assert.deepEqual(result.copied,['set_research_slots','set_stability','elections_allowed','ruling_party']);assert.ok(!('capital' in result.settings));assert.ok(result.skipped.includes('set_convoys'));});
test('unsupported or out-of-range template settings are not silently coerced',()=>{const r=inheritTemplateSettings(DEFAULT_COUNTRY_SETTINGS,{set_research_slots:'2.5',set_convoys:'var:x',set_stability:'1.01',set_war_support:'',elections_allowed:'maybe',election_frequency:'0',ruling_party:'"bad"'});assert.deepEqual(r.settings,DEFAULT_COUNTRY_SETTINGS);assert.equal(r.rulingParty,undefined);assert.equal(r.copied.length,0);assert.equal(r.skipped.length,7);});
test('technology inheritance requires explicit boolean',()=>{assert.equal(validateCountryCreate({...valid,inheritTechnologies:true},tags,state).inheritTechnologies,true);assert.throws(()=>validateCountryCreate({...valid,inheritTechnologies:'yes'},tags,state));assert.throws(()=>validateCreationTexts({...request,inheritTechnologies:'yes'},texts));});

import {validateCloneOptions} from '../src/country-create.ts';
const flag={stem:'AAA_custom',original:[[82,52],[41,26],[10,7]].map(([w,h])=>{const b=Array(18+w*h*4).fill(0);b[2]=2;b[12]=w;b[14]=h;b[16]=32;b[17]=8;return b;})};
test('explicit idea selection accepts unique IDs and rejects injection',()=>{assert.doesNotThrow(()=>validateCloneOptions({...valid,inheritIdeas:['law_one','custom.spirit']}));for(const ids of [['law','law'],['bad = 1'],['x\ny'],Array(201).fill('law'), 'law'])assert.throws(()=>validateCloneOptions({...valid,inheritIdeas:ids}));});
test('template flag identity, size and byte range validated',()=>{assert.doesNotThrow(()=>validateCloneOptions({...valid,flagTemplate:flag}));for(const f of [{...flag,stem:'BBB'},{...flag,stem:'AAA_../bad'},{...flag,original:flag.original.slice(1)},{...flag,original:flag.original.map((b,i)=>i===0?[...b,256]:b)}])assert.throws(()=>validateCloneOptions({...valid,flagTemplate:f}));});
test('creation plan copies selected ideas and flag snapshot',()=>{const r={...request,inheritIdeas:['law'],flagTemplate:flag};const p=validateCreationTexts(r,texts);assert.deepEqual(p.request,r);assert.notEqual(p.request.inheritIdeas,r.inheritIdeas);assert.notEqual(p.request.flagTemplate.original[0],flag.original[0]);});

import {characterCloneId,characterClonePath} from '../src/country-create.ts';
test('character clone IDs are deterministic and distinct from source IDs',()=>{assert.equal(characterCloneId('XYZ','AAA_general'),'XYZ_editor_AAA_general');assert.equal(characterCloneId('XYZ','A'.repeat(117)).length,128);assert.throws(()=>characterCloneId('XYZ','A'.repeat(118)));assert.throws(()=>characterCloneId('XYZ','bad/path'));assert.equal(characterClonePath('XYZ'),'common/characters/zz_editor_XYZ.txt');});
test('reject case-insensitive duplicate and unsafe clone selections',()=>{assert.doesNotThrow(()=>validateCloneOptions({...valid,cloneCharacters:['AAA_general','AAA_leader']}));for(const ids of [['AAA_general','aaa_general'],['bad name'],['x=1'],Array(101).fill('x'),'AAA_general'])assert.throws(()=>validateCloneOptions({...valid,cloneCharacters:ids}));});
test('character clone plan requires the independent definition file',()=>{const r={...request,cloneCharacters:['AAA_general']};const path=characterClonePath(r.tag);assert.throws(()=>validateCreationTexts(r,texts));const p=validateCreationTexts(r,{...texts,[path]:'characters={ XYZ_editor_AAA_general={} }'});assert.deepEqual(p.request.cloneCharacters,r.cloneCharacters);assert.notEqual(p.request.cloneCharacters,r.cloneCharacters);assert.throws(()=>validateCreationTexts(request,{...texts,[path]:'characters={}'}));});

import {validateLandOobClone,landOobClonePath,landOobCandidates} from '../src/country-create.ts';
test('land OOB candidates are unique flat template-tagged files',()=>{assert.deepEqual(landOobCandidates('AAA',['history/units/AAA_1936.txt','history/units/AAA_dup.txt','history/units/aaa_DUP.txt','history/units/BBB_1936.txt','history/units/sub/AAA_bad.txt']),['AAA_1936']);});
test('land OOB selection validates filename and explicit deployment province',()=>{assert.doesNotThrow(()=>validateLandOobClone('AAA',{stem:'AAA_1936',destination:null}));assert.doesNotThrow(()=>validateLandOobClone('AAA',{stem:'AAA_1936',destination:123}));for(const choice of [{stem:'BBB_1936',destination:null},{stem:'AAA_../bad',destination:1},{stem:'AAA_1936',destination:0},{stem:'AAA_1936',destination:1.5},{stem:'AAA_1936',destination:undefined}])assert.throws(()=>validateLandOobClone('AAA',choice));});
test('land OOB plan requires exact independent file and snapshots request',()=>{const r={...request,cloneLandOob:{stem:'AAA_1936',destination:123}},path=landOobClonePath(r.tag);assert.throws(()=>validateCreationTexts(r,texts));const p=validateCreationTexts(r,{...texts,[path]:'division_template={name="Test"}'});assert.deepEqual(p.request.cloneLandOob,r.cloneLandOob);assert.notEqual(p.request.cloneLandOob,r.cloneLandOob);assert.throws(()=>validateCreationTexts(request,{...texts,[path]:'x'}));});


test('dormant registration produces no state replacement and rejects incompatible requests',()=>{
 const r={...request,dormant:true,stateIds:[]};const identity=Object.fromEntries(Object.values(paths).map(p=>[p,'new text']));
 assert.deepEqual(creationTransfers(r),[]);assert.equal(validateCountryCreate(r,tags,state).dormant,true);assert.deepEqual(validateCreationTexts(r,identity).texts,identity);
 assert.throws(()=>validateCreationTexts(r,texts));assert.throws(()=>creationTransfers({...r,stateIds:[12]}));assert.throws(()=>creationTransfers({...r,additionalStates:[extra]}));assert.throws(()=>validateCountryCreate({...r,cloneLandOob:{stem:'AAA_1936',destination:null}},tags,state));assert.throws(()=>validateCountryCreate(r,tags,undefined));
});


import {creationStateEdits,validatePoliticalIds} from '../src/country-create.ts';
test('independent core and claim plans preserve distinct ownership-transfer sources',()=>{
 const r={...request,dormant:true,stateIds:[],coreIds:[13],claimIds:[13],politicalStates:[extra]};const identity=Object.fromEntries(Object.values(paths).map(p=>[p,'new text']));const output={...identity,[extra.stateSource]:'core and claim only'};
 assert.deepEqual(creationTransfers(r),[]);assert.deepEqual(creationStateEdits(r),[extra]);assert.deepEqual(validateCreationTexts(r,output).texts,output);assert.throws(()=>validateCreationTexts(r,identity));assert.throws(()=>creationStateEdits({...r,politicalStates:[]}));assert.throws(()=>creationStateEdits({...r,coreIds:[13,13]}));assert.throws(()=>validatePoliticalIds([0]));
 assert.deepEqual(creationStateEdits({...request,coreIds:[],claimIds:[]}),creationTransfers(request));
});

import {validateCreationPolitics} from '../src/country-create.ts';
test('new country popularity and election date are optional, validated independently of ruling group',()=>{
 const base={ideology:'custom'};
 assert.doesNotThrow(()=>validateCreationPolitics(base));
 assert.doesNotThrow(()=>validateCreationPolitics({...base,popularity:'custom=27.5,other=72.5',lastElection:'1936.2.29'},new Set(['custom','other'])));
 for(const popularity of ['custom=99','custom=101','custom=50,custom=50','custom=50,other=50\nfoo=1','custom=50,missing=50'])assert.throws(()=>validateCreationPolitics({...base,popularity},new Set(['custom','other'])));
 for(const lastElection of ['1935.2.29','1936.13.1','1936.1.1\n','"1936.1.1"'])assert.throws(()=>validateCreationPolitics({...base,lastElection}));
});
