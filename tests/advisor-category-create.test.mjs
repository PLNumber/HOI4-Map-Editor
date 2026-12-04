import test from 'node:test';
import assert from 'node:assert/strict';
import {planAdvisorCategory} from '../src/advisor-category-create.ts';
import {validateAdvisorDrafts} from '../src/character-advisor.ts';
const path='common/idea_tags/00_test.txt';
const raw='idea_categories = {\r\n # retain\r\n cabinet = { character_slot = original_advisor ledger = civilian }\r\n laws = { slot = trade_law ledger = civilian }\r\n}\r\nslot_ledgers = { reserved_slot = civilian }\r\n';
const sources=[{path,raw}];
const draft={path,category:'editor_cabinet',mode:'new',ledger:'invalid',slots:[{id:'editor_minister',capacity:2}]};
test('new category preserves original spans, repeats capacity and feeds advisor validation',()=>{
 const p=planAdvisorCategory(sources,draft);
 assert.equal(p.original,raw);
 const a=p.modified.indexOf('\r\n\teditor_cabinet');
 const z=p.modified.indexOf('\r\n}\r\nslot_ledgers',a);
 assert.ok(a>=0&&z>a);
 assert.equal(p.modified.slice(0,a)+p.modified.slice(z+2),raw);
 assert.deepEqual(p.catalog.find(x=>x.id==='editor_minister'),{id:'editor_minister',category:'editor_cabinet',capacity:2,requiresLedger:true});
 assert.throws(()=>validateAdvisorDrafts([{slot:'editor_minister',traits:[]}],[],p.catalog));
 assert.doesNotThrow(()=>validateAdvisorDrafts([{slot:'editor_minister',ledger:'army',traits:[]}],[],p.catalog));
});
test('extend existing character category without rewriting source fields',()=>{
 const p=planAdvisorCategory(sources,{path,category:'cabinet',mode:'extend',slots:[{id:'editor_minister',capacity:1}]});
 assert.ok(p.modified.includes('character_slot = original_advisor ledger = civilian'));
 assert.equal(p.catalog.find(x=>x.id==='editor_minister').requiresLedger,false);
 assert.throws(()=>planAdvisorCategory(sources,{path,category:'laws',mode:'extend',slots:draft.slots}));
});
test('reject ordinary, ambiguous, reserved, case-folded and injected identifiers',()=>{
 for(const id of ['TRADE_LAW','Original_advisor','reserved_slot','political_advisor','cabinet','editor_cabinet','bad }'])assert.throws(()=>planAdvisorCategory(sources,{...draft,slots:[{id,capacity:1}]}));
 assert.throws(()=>planAdvisorCategory(sources,{...draft,slots:[{id:'custom',capacity:1},{id:'CUSTOM',capacity:1}]}));
 assert.throws(()=>planAdvisorCategory(sources,{...draft,slots:[{id:'custom',capacity:7}]}));
 assert.throws(()=>planAdvisorCategory(sources,{...draft,category:'CABINET'}));
 assert.throws(()=>planAdvisorCategory([...sources,{path:'common/idea_tags/other.txt',raw:'idea_categories={other={slot=EDITOR_MINISTER}}'}],draft));
});
