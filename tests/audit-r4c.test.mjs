import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogStatus,diagnosticGroupLines} from '../src/catalog-status-model.ts';
test('status distinguishes record counts from file and dependency diagnostics',()=>{
 const groups=[{label:'Source files',entries:['a.txt: failed']},{label:'Record issues',count:2,entries:['A: x; y','B: z']},{label:'Dependency diagnostics',entries:[]},{label:'Editing restrictions',entries:['read only']}];
 const result=catalogStatus(100,groups,k=>k);
 assert.equal(result.total,4);assert.equal(result.groups.length,3);assert.match(result.text,/100 · ⚠ Source diagnostics 4/);
 assert.deepEqual(diagnosticGroupLines(groups,k=>k),['Source files (1)','a.txt: failed','','Record issues (2)','A: x; y','B: z','','Editing restrictions (1)','read only','']);
 assert.equal(catalogStatus(100,[],k=>k).text,'Character definitions: 100 · ✓ Catalog loaded');
});
