import test from 'node:test';
import assert from 'node:assert/strict';
import {matchesStudioSearch,studioOptionVisibility} from '../src/studio-search-model.ts';
test('case insensitive multi-term search and Korean names',()=>{assert.ok(matchesStudioSearch('ger 독일','GER','독일'));assert.ok(!matchesStudioSearch('ger 프랑스','GER','독일'));assert.ok(matchesStudioSearch('  ','X'));});
test('filter preserves selected entries and empty creation option',()=>{const rows=[{value:'',label:'Create',selected:false},{value:'AAA',label:'Alpha',selected:true},{value:'BBB',label:'Beta',selected:false},{value:'CCC',label:'Gamma',selected:false}];assert.deepEqual(studioOptionVisibility('beta',rows),[true,true,true,false]);assert.deepEqual(studioOptionVisibility('',rows),[true,true,true,true]);});
