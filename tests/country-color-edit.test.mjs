import test from 'node:test';
import assert from 'node:assert/strict';
import {countryColor,patchCountryColor,colorDraft} from '../src/country-color-edit.ts';
const raw='\ufeff# keep\r\nAAA={color=rgb { 1 # channel\r\n 2 003 } color_ui=rgb { 4 5 6 }}\r\nBBB={color=rgb { 9 8 7 }}\r\n';
test('exact RGB channel spans, comment and CRLF preservation',()=>{
 assert.equal(countryColor(raw,'AAA','color'),'#010203');
 assert.equal(patchCountryColor(raw,{tag:'AAA',field:'color',value:'#ff0203'}),raw.replace('1 #','255 #'));
});
test('independent country and UI edits with exact restoration',()=>{
 const a=colorDraft(raw,undefined,{tag:'AAA',field:'color',value:'#ffffff'});
 const b=colorDraft(a.modified,a,{tag:'BBB',field:'color',value:'#000000'});
 const c=colorDraft(b.modified,b,{tag:'AAA',field:'color_ui',value:'#101010'});
 const d=colorDraft(c.modified,c,{tag:'AAA',field:'color',value:'#010203'});
 assert.equal(countryColor(d.modified,'AAA','color'),'#010203');assert.ok(d.modified.includes('2 003'));
 const e=colorDraft(d.modified,d,{tag:'BBB',field:'color',value:'#090807'});
 assert.equal(colorDraft(e.modified,e,{tag:'AAA',field:'color_ui',value:'#040506'}),undefined);
});
test('reject ambiguous, invalid, HSV and stale edits',()=>{
 for(const s of ['AAA={color=hsv { 0 1 1 }}','AAA={color=rgb { 1 2 256 }}','AAA={color=rgb { 1 2 3 } color=rgb { 4 5 6 }}','AAA={color=rgb { 1 2 3 }} AAA={}'])assert.equal(countryColor(s,'AAA','color'),null);
 const e={tag:'AAA',field:'color',value:'#abcdef'};const a=colorDraft(raw,undefined,e);assert.throws(()=>colorDraft(raw,a,e));assert.throws(()=>patchCountryColor(raw,{...e,value:'#xyzxyz'}));
});
