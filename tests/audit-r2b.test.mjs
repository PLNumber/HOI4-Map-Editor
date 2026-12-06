import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceCatalog,initialReferences,patchInitialReferences,editableReferenceId,referenceDraft} from '../src/country-initial-refs.ts';
test('audit: Unicode recruitment is visible and preserved while another recruit is edited',()=>{
 const raw='\uFEFFrecruit_character = SYN_élise # keep\r\nset_politics = {}\r\n';
 const catalog=referenceCatalog(['characters = { SYN_élise = {} SYN_new = {} }'],'recruit_character');
 assert.deepEqual([...catalog.keys()],['SYN_élise','SYN_new']);
 assert.deepEqual(initialReferences(raw,'recruit_character'),['SYN_élise']);
 const change={kind:'recruit_character',key:'SYN_new',enabled:true};
 const expected=raw.replace('set_politics','\r\nrecruit_character = SYN_new\r\nset_politics');
 assert.equal(patchInitialReferences(raw,[change]),expected);
 assert.equal(referenceDraft('SYN','history/countries/SYN.txt',raw,raw,undefined,change,catalog).modified,expected);
 assert.equal(editableReferenceId('recruit_character','SYN_élise'),false);
 assert.throws(()=>patchInitialReferences(raw,[{...change,key:'SYN_élise',enabled:false}]));
 assert.throws(()=>initialReferences('recruit_character=SYN_élise recruit_character=SYN_ÉLISE','recruit_character'));
 assert.throws(()=>patchInitialReferences('recruit_character=SYN_K',[{...change,key:'SYN_K'}]));
 assert.equal(referenceCatalog(['characters={SYN_élise={}}','characters={SYN_ÉLISE={}}'],'recruit_character').size,0);
});
