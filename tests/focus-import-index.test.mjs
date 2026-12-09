import test from 'node:test';
import assert from 'node:assert/strict';
import {focusCountryRecords} from '../src/focus-country-catalog.ts';
import {focusImportIndex,focusDirectImports} from '../src/focus-import-index.ts';
const tree='focus_tree={id=t focus={id=a} shared_focus=s joint_focus=j shared_focus=missing shared_focus=a}';
const records=[...focusCountryRecords({path:'common/national_focus/t.txt',raw:tree}),...focusCountryRecords({path:'common/national_focus/shared.txt',raw:'shared_focus={id=s x=0 y=0} joint_focus={id=j x=1 y=0}'})];
test('resolve explicit shared and joint imports across files with provenance',()=>{
 const rows=focusDirectImports(tree,focusImportIndex(records));
 assert.deepEqual(rows.map(r=>r.status),['resolved','resolved','missing','wrong_kind']);
 assert.equal(rows[0].definition.path,'common/national_focus/shared.txt');
 assert.equal(rows[1].definition.id,'j');
});
test('block duplicate and case ambiguous definitions and repeated imports',()=>{
 const extra=focusCountryRecords({path:'another.txt',raw:'focus_tree={id=u focus={id=S}}'});
 assert.equal(focusDirectImports(tree,focusImportIndex([...records,...extra]))[0].status,'ambiguous');
 assert.equal(focusDirectImports('focus_tree={id=t shared_focus=S}',focusImportIndex(records))[0].status,'ambiguous');
 assert.deepEqual(focusDirectImports('focus_tree={id=t shared_focus=s shared_focus=s}',focusImportIndex(records)).map(r=>r.status),['ambiguous','ambiguous']);
});
test('do not expand unsupported block imports or infer imports from conditions',()=>{
 const rows=focusDirectImports('focus_tree={id=t shared_focus={id=s} focus={id=a available={shared_focus=s}}}',focusImportIndex(records));
 assert.equal(rows.length,1);assert.equal(rows[0].status,'unsupported');
});

test('vanilla shared import resolves joint definition but explicit joint import does not resolve ordinary shared definition',()=>{
 const rows=focusDirectImports('focus_tree={id=t shared_focus=j joint_focus=s}',focusImportIndex(records));
 assert.deepEqual(rows.map(r=>r.status),['resolved','wrong_kind']);assert.equal(rows[0].definition.kind,'joint');
});
