import test from 'node:test';
import assert from 'node:assert/strict';
import {parseScript,editDirect} from '../src/script-document.ts';
import {characterCatalog,parseCharacterSource,directCharacterRecruitments} from '../src/character-catalog.ts';

test('audit: unquoted dynamic values preserve complete spans and comparison operators',()=>{
 const raw='value = [?synthetic_var|0] # retain\nother ?= 2\n';
 const nodes=parseScript(raw);
 assert.equal(nodes.length,2);
 assert.equal(raw.slice(nodes[0].valueStart,nodes[0].valueEnd),'[?synthetic_var|0]');
 assert.equal(nodes[1].operator,'?=');
 assert.throws(()=>editDirect(raw,['other'],null));
 assert.equal(editDirect(raw,['value'],'[?next]'),'value = [?next] # retain\nother ?= 2\n');
 assert.throws(()=>parseScript('value = [?]'));
 assert.throws(()=>parseScript('value = [?missing'));
 assert.throws(()=>parseScript('root = { value = [?synthetic_var]'));
});

test('audit: Unicode source identities preserve spelling, file siblings and recruitment references',()=>{
 const path='common/characters/synthetic.txt';
 const raw='characters = { SYN_élise = { name = SYN_élise } SYN_other = { name = SYN_other } }';
 const source={path,raw,origin:'source'};
 const result=characterCatalog([source]);
 assert.deepEqual(result.diagnostics,[]);
 assert.equal(result.records.length,2);
 assert.equal(result.registry.resolve('character','SYN_élise')?.id,'SYN_élise');
 assert.deepEqual(directCharacterRecruitments('history/countries/SYN.txt','recruit_character = SYN_élise'),[{path:'history/countries/SYN.txt',id:'SYN_élise',count:1}]);
 assert.throws(()=>parseCharacterSource({...source,origin:'draft'}));
 const duplicate=characterCatalog([source,{path:'common/characters/duplicate.txt',raw:'characters = { SYN_ÉLISE = { } }',origin:'source'}]);
 assert.equal(duplicate.registry.resolve('character','SYN_élise'),undefined);
 assert.equal(duplicate.records.filter(x=>x.issues.includes('Duplicate character identity')).length,2);
});
