import test from 'node:test';
import assert from 'node:assert/strict';
import {validateCountryCreate} from '../src/country-create.ts';
const valid={tag:'XYZ',name:'New Republic',adjective:'Republican',color:'#AABBCC',capital:12,template:'AAA',ideology:'custom_group'};
const tags=['AAA','BBB'],state={id:12,owner:'BBB',lossy:false};
test('accept explicit new identity, state and custom ideology',()=>assert.deepEqual(validateCountryCreate(valid,tags,state),{...valid,color:'#aabbcc'}));
test('reject tag collisions and injected text',()=>{for(const p of [{tag:'AAA'},{tag:'X/1'},{tag:'xyz'},{name:'a"b'},{adjective:'$KEY$'},{ideology:'x\nfoo=1'},{color:'#aaa'}])assert.throws(()=>validateCountryCreate({...valid,...p},tags,state));});
test('reject missing, stale, unowned or lossy capital',()=>{for(const s of [undefined,{...state,id:13},{...state,owner:null},{...state,owner:'UNK'},{...state,lossy:true}])assert.throws(()=>validateCountryCreate(valid,tags,s));});
