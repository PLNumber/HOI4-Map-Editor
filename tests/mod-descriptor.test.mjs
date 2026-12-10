import test from 'node:test';
import assert from 'node:assert/strict';
import {inspectModDescriptor,dependencyCandidates} from '../src/mod-descriptor.ts';
test('descriptor keeps repeated replace paths, nested paths and original unknown declarations',()=>{
 const raw='\uFEFFname="Example"\r\nreplace_path="common/decisions"\r\nreplace_path="common/decisions/categories"\r\nsupported_version="1.20.*"\r\nremote_file_id="123"\r\ncustom={ test=yes }';
 const d=inspectModDescriptor(raw);assert.equal(d.complete,true);assert.equal(d.raw,raw);assert.deepEqual(d.replacePaths,['common/decisions','common/decisions/categories']);assert.equal(d.remoteId,'123');assert.equal(d.declarations.at(-1).raw,'custom={ test=yes }');
});
test('dependencies are declared names and candidates, not guessed resolved order',()=>{
 const d=inspectModDescriptor('name="Submod"\ndependencies={ "Parent" "한글 패치" "Missing" }\ntags={ "Events" }');
 const available=['a','b'].map(id=>({id,descriptor:inspectModDescriptor('name="Parent"')}));
 assert.deepEqual(dependencyCandidates(d,available),[{name:'Parent',candidates:['a','b']},{name:'한글 패치',candidates:[]},{name:'Missing',candidates:[]}]);
});
test('ambiguous metadata and malformed lists are explicit',()=>{
 const d=inspectModDescriptor('name="A" name="B" name="C" dependencies={ x=yes }');
 assert.equal(d.name,null);assert.equal(d.complete,false);assert.equal(d.diagnostics.length,3);
 assert.equal(inspectModDescriptor('name={').complete,false);
});
