import test from 'node:test';
import assert from 'node:assert/strict';
import {terrainCatalog,terrainCandidates,terrainColor,continentName} from '../src/map-terrain-catalog.ts';
test('physical terrain categories and repeated graphical names are distinct',()=>{
 const raw='categories={hill={color={1 2 3} units={attack=-0.2}} valley={color={1 2 3}}} terrain={same={type=hill color={11} texture=1} same={type=valley color={12} texture=2}}';
 const c=terrainCatalog([{path:'common/terrain/a.txt',raw}]);assert.equal(c.complete,true);assert.equal(c.records.length,4);assert.equal(terrainColor(c,'hill'),'#010203');assert.equal(terrainColor(c,'valley'),'#010203');assert.deepEqual(c.records.filter(r=>r.kind==='palette').map(r=>r.indices),[[11],[12]]);assert.equal(terrainCandidates(c,'hill')[0].raw,'hill={color={1 2 3} units={attack=-0.2}}');
});
test('ambiguous category and palette index retained; no invented color or winner',()=>{
 const a={path:'common/terrain/a.txt',raw:'categories={hill={color={1 2 3}}} terrain={a={type=hill color={2}}}'};
 const b={path:'common/terrain/b.txt',raw:'categories={HILL={color={4 5 6}}} terrain={b={type=HILL color={2}}}'};
 const c=terrainCatalog([a,b]);assert.equal(c.complete,false);assert.equal(terrainCandidates(c,'hill').length,2);assert.equal(terrainColor(c,'hill'),undefined);assert.equal(terrainColor(c,'absent'),undefined);assert.equal(c.diagnostics.length,2);
});
test('invalid sources and invalid direct colors stay explicit',()=>{
 const c=terrainCatalog([{path:'a.txt',raw:'categories={bad={color={256 0 0}} ok={color={1 2 3} color={4 5 6}}}'},{path:'b.txt',raw:'categories={'}]);
 assert.equal(c.complete,false);assert.equal(c.records.length,2);assert.equal(terrainColor(c,'bad'),undefined);assert.equal(terrainColor(c,'ok'),undefined);
});
test('continent lookup preserves native order and does not resolve zero or out-of-range',()=>{
 const names=Array.from({length:12},(_,i)=>'c'+(i+1));assert.equal(continentName(names,'12'),'c12');for(const id of ['0','13','-1','01','x'])assert.equal(continentName(names,id),undefined);
});
