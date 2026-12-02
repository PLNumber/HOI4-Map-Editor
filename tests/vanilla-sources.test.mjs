import test from 'node:test';
import assert from 'node:assert/strict';
import {parseRailways,parseSupply,names,definitions,catalogSpec,railIndex} from '../src/vanilla-sources.ts';
test('railway order and level preserved; malformed and unknown province rejected',()=>{
 const p=parseRailways('\uFEFF3 3 1 2 3 # route\n2 3 1 2\n1 2 1 99\n',new Set([1,2,3]));
 assert.deepEqual(p.records,[{level:3,provinces:[1,2,3],line:1}]);assert.equal(p.issues.length,2);assert.equal(railIndex(p.records).get(2).length,1);
});
test('supply retains duplicate source records and rejects unknown province',()=>{
 const p=parseSupply('1 2\n2 2\n1 99\n1 2 3\n',new Set([2]));
 assert.deepEqual(p.records,[{level:1,province:2,line:1},{level:2,province:2,line:2}]);assert.equal(p.issues.length,2);
});
test('localisation only parses base map keys and avoids conflicting duplicate values',()=>{
 const m=names('l_english:\n STATE_1:0 "A"\n STATE_1: "B"\n STATE_2: "C" # label\n GER_STATE_2: "D"\n VICTORY_POINTS_5: "E"\n STRATEGICREGION_4: "F"');
 assert.deepEqual([...m],[['STATE_2','C'],['VICTORY_POINTS_5','E'],['STRATEGICREGION_4','F']]);
});
test('catalog extracts direct named blocks without interpreting nested script',()=>{
 const raw='buildings={ # comment\n factory = { cap=3 if={ x=yes } }\n dock={ name="brace }" } }\n other={ignored={}}';
 const d=definitions(raw,'common/buildings/test.txt','buildings');assert.deepEqual(d.map(x=>x.key),['factory','dock']);assert.ok(d[0].raw.includes('if={ x=yes }'));assert.equal(catalogSpec('common/buildings/test.txt'),'buildings');assert.equal(catalogSpec('map/railways.txt'),undefined);
});
test('unbalanced definition rejected and top-level strategic locations retained',()=>{
 assert.throws(()=>definitions('buildings={ factory={ a=1 }','x','buildings'));
 assert.deepEqual(definitions('a={x=1} b={y=2}','x').map(x=>x.key),['a','b']);
});
