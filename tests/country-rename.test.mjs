import test from 'node:test';
import assert from 'node:assert/strict';
import {canExportRename} from '../src/country-rename.ts';
const plan={source:'AAA',target:'XYZ',files:['history/countries/XYZ - Test.txt'],file_count:7,history_files:2,blockers:[],blocker_count:0,digest:'a'.repeat(64)};
test('only exact clean validated plan enables rename export',()=>{assert.equal(canExportRename(plan,'AAA','XYZ',true),true);assert.equal(canExportRename(plan,'AAA','XYZ',false),false);assert.equal(canExportRename(plan,'AAA','QRS',true),false);assert.equal(canExportRename(plan,'BBB','XYZ',true),false);assert.equal(canExportRename(undefined,'AAA','XYZ',true),false);});
test('reject unresolved references, malformed digest or missing native history',()=>{for(const changes of [{blocker_count:1},{blockers:['unresolved']},{digest:null},{digest:'bad'},{file_count:0},{history_files:0},{history_files:8}])assert.equal(canExportRename({...plan,...changes},'AAA','XYZ',true),false);});
