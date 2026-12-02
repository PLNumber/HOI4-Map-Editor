import test from 'node:test';
import assert from 'node:assert/strict';
import { adjacentPalette, MAP_COLORS, sourceLabel } from '../src/map-palette.ts';
test('adjacent states have different colors on a representative graph',()=>{
 const ids=[1,2,3,4,5,6],edges=[[1,2],[2,3],[3,4],[4,1],[1,3],[2,4],[4,5],[5,6]];
 const c=adjacentPalette(ids,edges);for(const [a,b] of edges)assert.notEqual(c.get(a),c.get(b));
 for(const v of c.values())assert.ok(MAP_COLORS.includes(v));
});
test('palette is deterministic despite input order, duplicates and direction',()=>{
 const edges=[[1,2],[2,3],[3,1],[2,4]];
 assert.deepEqual(adjacentPalette([1,2,3,4],edges),adjacentPalette([4,2,1,3,1],edges.slice().reverse().map(([a,b])=>[b,a]).concat([[1,2],[1,1],[1,99]])));
});
test('isolated and empty-region definitions are retained',()=>{
 const c=adjacentPalette([15,189,253],[]);assert.equal(c.size,3);assert.equal(new Set(c.values()).size,3);
 assert.equal(adjacentPalette([],[]).size,0);
});
test('source labels distinguish file stem from localisation key',()=>{
 assert.equal(sourceLabel('history/states/287-Sinkiang.txt','STATE_287'),'Sinkiang');
 assert.equal(sourceLabel('map/strategicregions/74-South East Indian Ocean.txt','STRATEGICREGION_74'),'South East Indian Ocean');
 assert.equal(sourceLabel('','STATE_1'),'STATE_1');assert.equal(sourceLabel('',null),'Unnamed');
});
