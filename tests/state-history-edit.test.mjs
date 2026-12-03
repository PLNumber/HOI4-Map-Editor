import test from 'node:test';
import assert from 'node:assert/strict';
import {historyDate,historySlots,patchStateHistory} from '../src/state-history-edit.ts';
const raw='\ufeffstate={\r\n id=1\r\n history={\r\n  owner=AAA # base\r\n  1939.3.14 = { owner=BBB # keep\r\n   if={limit={has_dlc="X"} add_core_of=CCC} }\r\n  1940.1.1={victory_points={10 9}}\r\n }\r\n provinces={10}\r\n}\r\n';
const patch=(changes,source=raw)=>patchStateHistory(source,1,changes);
test('validate and normalize authored calendar dates',()=>{
 assert.equal(historyDate('1939.03.14'),'1939.3.14');assert.equal(historyDate('1940.2.29'),'1940.2.29');
 for(const d of ['0.1.1','1939.2.29','1939.13.1','1939.4.31','1939.1.1 # x'])assert.equal(historyDate(d),null);
});
test('list dates only and preserve byte-identical no-op from textarea',()=>{
 const slots=historySlots(raw,1);assert.deepEqual(slots.map(s=>s.date),['1939.3.14','1940.1.1']);
 assert.equal(patch([{date:slots[0].date,value:slots[0].value.replace(/\r\n/g,'\n')}]),raw);
});
test('replace only dated block; retain nested effects and outside source',()=>{
 const slot=historySlots(raw,1)[0];const value=slot.value.replace('owner=BBB','owner=CCC');
 assert.equal(patch([{date:slot.date,value}]),raw.replace('owner=BBB','owner=CCC'));
});
test('insert dates chronologically where possible and create missing history',()=>{
 const next=patch([{date:'1938.1.1',value:'{ owner=CCC }'}]);assert.ok(next.indexOf('1938.1.1')<next.indexOf('1939.3.14'));
 assert.ok(next.includes('owner=AAA # base'));
 assert.equal(historySlots(patch([{date:'1936.1.1',value:'{ owner=AAA }'}],'state={id=1 provinces={10}}'),1)[0].date,'1936.1.1');
});
test('delete explicit date block without touching adjacent dates or base',()=>{
 const next=patch([{date:'1939.3.14',value:null}]);assert.ok(!next.includes('1939.3.14'));assert.ok(next.includes('1940.1.1'));assert.ok(next.includes('owner=AAA # base'));
 assert.throws(()=>patch([{date:'1939.3.14',value:null}],raw.replace('1939.3.14 =','1939.3.14 # protect\r\n =')),/comment/);
});
test('duplicate canonical dates and invalid dates are read-only',()=>{
 const source=raw.replace('1940.1.1=','1939.03.14=');
 assert.ok(historySlots(source,1)[0].issue);assert.throws(()=>patch([{date:'1939.3.14',value:'{}'}],source));
 assert.ok(historySlots(raw.replace('1940.1.1','1940.13.1'),1).some(s=>s.issue));
});
test('block syntax validation rejects injection, unmatched braces, bare values and duplicate changes',()=>{
 for(const value of ['{owner=AAA} owner=BBB','{owner=AAA','{ AAA }','{ owner > AAA }','{owner=AAA}\n# outside'])assert.throws(()=>patch([{date:'1939.3.14',value}]));
 assert.throws(()=>patch([{date:'1939.3.14',value:'{}'},{date:'1939.03.14',value:'{}'}]));
 assert.throws(()=>patchStateHistory(raw,2,[{date:'1939.3.14',value:'{}'}]));
 assert.equal(patch([]),raw);
});
