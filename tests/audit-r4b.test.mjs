import test from 'node:test';
import assert from 'node:assert/strict';
import {entityDisplayFile,literalDisplayNames,resolveEntityDisplayName,characterDisplayName} from '../src/display-localisation.ts';
import {ideologyGroupMembers} from '../src/studio-ideology-model.ts';
const catalog={english:literalDisplayNames(['l_english:\n SYN_person:0 "Example Person"\n synthetic_type:0 "Example Type"\n ambiguous:0 "A"\n ambiguous:0 "B"'],'english'),korean:literalDisplayNames(['l_korean:\n SYN_person:0 "예시 인물"'],'korean')};
test('entity display uses exact names, explicit fallback and session overrides',()=>{
 assert.equal(entityDisplayFile('localisation/english/dlc/foo_characters_l_english.yml','characters'),'english');
 assert.equal(entityDisplayFile('localisation/korean/ideologies_l_korean.yml','ideologies'),'korean');
 assert.equal(entityDisplayFile('localisation/english/countries_l_english.yml','characters'),undefined);
 assert.equal(characterDisplayName('SYN_id','SYN_person','korean',catalog),'예시 인물');
 assert.equal(characterDisplayName('SYN_id','"SYN_person"','english',catalog),'Example Person');
 assert.equal(characterDisplayName('SYN_id','"Literal Name"','english',catalog),'Literal Name');
 assert.equal(characterDisplayName('SYN_id','missing_key','english',catalog),'SYN_id');
 assert.equal(characterDisplayName('SYN_id','ambiguous','english',catalog),'SYN_id');
 assert.equal(characterDisplayName('SYN_id','SYN_person','korean',catalog,'Session Name'),'Session Name');
 assert.equal(resolveEntityDisplayName('synthetic_type','korean',catalog),'Example Type');
 assert.equal(resolveEntityDisplayName('synthetic_type','korean',catalog,[{key:'synthetic_type',language:'english',value:'Edited'}]),'Edited');
});
test('original ideology subtype display retains original identity and edit policy',()=>{
 const members=ideologyGroupMembers('synthetic','ideologies = { synthetic = { types = { synthetic_type = {} unknown = {} } } }',[],[],key=>resolveEntityDisplayName(key,'korean',catalog));
 assert.deepEqual(members,[{id:'synthetic_type',name:'Example Type',origin:'source',editable:false},{id:'unknown',name:'',origin:'source',editable:false}]);
});
