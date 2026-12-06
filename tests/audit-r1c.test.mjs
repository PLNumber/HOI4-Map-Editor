import test from 'node:test';
import assert from 'node:assert/strict';
import {scanFocusCatalog,focusDefinitionIds} from '../src/focus-catalog.ts';
import {scanIdeaCatalog} from '../src/country-initial-refs.ts';
test('audit: focus preview retains valid IDs but does not authorize incomplete catalog',()=>{
 const sources=[{path:'one.txt',raw:'focus_tree = { focus = { id = SYN_one } focus = { id = SYN_special-id } }'},{path:'two.txt',raw:'shared_focus = { id = SYN_two }'},{path:'bad.txt',raw:'focus_tree = {'}];
 const scan=scanFocusCatalog(sources);
 assert.deepEqual(scan.value,['SYN_one','SYN_special-id','SYN_two']);
 assert.equal(scan.complete,false);assert.equal(scan.diagnostics.length,2);
 assert.throws(()=>focusDefinitionIds([sources[0].raw]));
 assert.equal(scanFocusCatalog([sources[1]]).complete,true);
});
test('audit: idea preview isolates malformed files and filters cross-file duplicate IDs',()=>{
 const scan=scanIdeaCatalog([{path:'a.txt',raw:'ideas = { country = { same = {} one = {} } }'},{path:'b.txt',raw:'ideas = { country = { same = {} two = {} } }'},{path:'bad.txt',raw:'ideas = {'}]);
 assert.deepEqual([...scan.value.keys()],['one','two']);assert.equal(scan.complete,false);assert.match(scan.diagnostics[0],/^bad.txt:/);
 assert.equal(scanIdeaCatalog([{path:'ok.txt',raw:'ideas = { country = { one = {} } }'}]).complete,true);
});
