import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCountryCreate,validateCreationCultures,validateCreationTexts,creationPaths} from '../src/country-create.ts';
const input={tag:'AB9',name:'Example',adjective:'Example',color:'#123456',capital:1,template:'',ideology:'custom',cultures:{graphicalCulture:'three_a',graphicalCulture2d:'two_b'}};
const state={id:1,owner:'AAA',lossy:false};
test('independent country needs both explicit culture identifiers without template',()=>{
 assert.equal(validateCountryCreate(input,['AAA'],state).template,'');
 for(const cultures of [undefined,{graphicalCulture:'bad path',graphicalCulture2d:'two_b'},{graphicalCulture:'three_a',graphicalCulture2d:''}])assert.throws(()=>validateCreationCultures({...input,cultures}));
 assert.throws(()=>validateCreationCultures({...input,template:'AAA'}));
});
test('independent mode rejects template grants and asset selections',()=>{
 for(const extra of [{inheritTechnologies:true},{inheritIdeas:['idea']},{cloneCharacters:['char']},{flagTemplate:{}},{cloneLandOob:{}}])assert.throws(()=>validateCreationCultures({...input,...extra}));
 assert.doesNotThrow(()=>validateCreationCultures({...input,inheritTechnologies:false,inheritIdeas:[],cloneCharacters:[]}));
});
test('prepared request retains independent cultures without aliasing',()=>{
 const r={...input,stateSource:'history/states/1-A.txt',stateOriginal:'old',owner:'AAA'};
 const texts=Object.fromEntries([...Object.values(creationPaths(r)),r.stateSource].map(p=>[p,'new']));
 const plan=validateCreationTexts(r,texts);assert.deepEqual(plan.request.cultures,r.cultures);assert.notEqual(plan.request.cultures,r.cultures);
});
