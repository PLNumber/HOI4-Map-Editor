import test from 'node:test';
import assert from 'node:assert/strict';
import {dependencyRows,dependencyIncomplete} from '../src/country-dependency-report.ts';
const report={tag:'AAA',roots:['common'],missing:[],files:3,text_files:2,bytes:120,total_hits:3,counts:{bare_token:1,quoted_token:0,identifier_part:1,path:1},hits:[{path:'common/a.txt',line:1,column:7,kind:'bare_token',token:'AAA'},{path:'localisation/a.yml',line:2,column:1,kind:'identifier_part',token:'AAA_DEF'},{path:'gfx/flags/AAA.tga',line:null,column:null,kind:'path',token:'AAA'}],issue_count:0,issues:[],truncated:false,limited:false};
test('filter by kind and case-insensitive path or token',()=>{assert.equal(dependencyRows(report,'identifier_part','def').matched,1);assert.equal(dependencyRows(report,'all','GFX').rows[0].kind,'path');assert.equal(dependencyRows(report,'quoted_token','').matched,0);});
test('display limit does not alter underlying results',()=>{const r=dependencyRows(report,'all','',1);assert.equal(r.rows.length,1);assert.equal(r.matched,3);assert.equal(report.hits.length,3);});
test('limits and read errors remain visible even with zero hits',()=>{assert.equal(dependencyIncomplete(report),false);for(const change of [{limited:true},{truncated:true},{issue_count:1}])assert.equal(dependencyIncomplete({...report,...change,hits:[],total_hits:0}),true);});
