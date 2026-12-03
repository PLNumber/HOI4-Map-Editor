import test from 'node:test';
import assert from 'node:assert/strict';
import {resourceKeys,resourceSlots,patchStateResources} from '../src/state-resource-edit.ts';
const defs=['steel','custom_grain','oil'].map(key=>({key,path:'common/resources/test.txt'}));
const raw='\ufeffstate={\r\n id=1\r\n resources={ steel=3 # keep\r\n unknown=9 }\r\n history={ 1910.1.1={ add_resource={ type=steel amount=4 } } }\r\n provinces={10}\r\n}\r\n';
test('dynamic keys, missing versus zero, unknown resource preserved',()=>{
 assert.deepEqual(resourceKeys(defs),['custom_grain','oil','steel']);
 assert.equal(resourceSlots(raw,1,defs)[0].value,null);
 const next=patchStateResources(raw,1,defs,[{key:'custom_grain',value:'0'}]);
 assert.equal(resourceSlots(next,1,defs)[0].value,'0');assert.ok(next.includes('unknown=9'));
});
test('exact scalar replacement preserves BOM, comments, dates and CRLF',()=>{
 const next=patchStateResources(raw,1,defs,[{key:'steel',value:'4.5'}]);
 assert.equal(next,raw.replace('steel=3','steel=4.5'));
});
test('create absent resources block, insert multiple values and remove explicitly',()=>{
 const base='state={id=1 history={} provinces={10}}';
 const next=patchStateResources(base,1,defs,[{key:'steel',value:'10'},{key:'oil',value:'0'}]);
 assert.equal(resourceSlots(next,1,defs).find(s=>s.key==='oil').value,'0');
 const removed=patchStateResources(next,1,defs,[{key:'oil',value:null}]);
 assert.equal(resourceSlots(removed,1,defs).find(s=>s.key==='oil').value,null);
 assert.ok(removed.includes('history={} provinces={10}'));
});
test('reject duplicates in definitions and state assignments, tagged parents, invalid ID',()=>{
 const dup=[...defs,defs[0]];assert.ok(!resourceKeys(dup).includes('steel'));
 assert.throws(()=>patchStateResources(raw,1,dup,[{key:'steel',value:'1'}]));
 const repeated=raw.replace('steel=3','steel=3 steel=4');assert.ok(resourceSlots(repeated,1,defs).find(s=>s.key==='steel').issue);
 assert.throws(()=>patchStateResources(repeated,1,defs,[{key:'steel',value:'1'}]));
 assert.throws(()=>resourceSlots(raw.replace('resources={','resources=foo {'),1,defs));
 assert.throws(()=>resourceSlots(raw,2,defs));
});
test('reject unknown, invalid values and duplicate changes; no partial result',()=>{
 for(const value of ['-1','1e2','2147483648','1 # injected',''])assert.throws(()=>patchStateResources(raw,1,defs,[{key:'steel',value}]));
 assert.throws(()=>patchStateResources(raw,1,defs,[{key:'steel',value:'5'},{key:'unknown',value:'2'}]));
 assert.throws(()=>patchStateResources(raw,1,defs,[{key:'steel',value:'5'},{key:'steel',value:'6'}]));
 assert.equal(patchStateResources(raw,1,defs,[]),raw);
 assert.equal(resourceSlots(raw,1,defs).find(s=>s.key==='steel').value,'3');
});
test('removal preserves trailing comments and refuses embedded comments',()=>{
 const next=patchStateResources(raw,1,defs,[{key:'steel',value:null}]);assert.ok(next.includes('# keep'));
 const embedded=raw.replace('steel=3','steel # embedded\r\n =3');
 assert.throws(()=>patchStateResources(embedded,1,defs,[{key:'steel',value:null}]),/comment/);
});
