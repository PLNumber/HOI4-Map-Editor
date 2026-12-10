import test from 'node:test';
import assert from 'node:assert/strict';
import {mapSourceEntries,mapConfigReferences,orderedContinents} from '../src/map-source-settings.ts';
const f=(path)=>({path,bytes:1,text:false});
test('physical map settings follow custom filenames without fallback and ignore commented declarations',()=>{
 const files=['map/terrain.bmp','map/terrain_custom.bmp','common/terrain/extra.txt','common/ideas/a.txt'].map(f);
 const rows=mapConfigReferences('terrain = "terrain_custom.bmp"\n# climate="climate.txt"\nprovinces="provinces.bmp"\ntree={3 4}',files);
 assert.deepEqual(rows.map(r=>[r.path,r.status]),[['map/terrain_custom.bmp','present'],['map/provinces.bmp','missing']]);assert.equal(mapSourceEntries(files).length,3);
});
test('ambiguous keys, case collisions and escaping paths remain unresolved',()=>{
 const files=['map/a.bmp','map/A.bmp'].map(f);
 assert.equal(mapConfigReferences('terrain="a.bmp"',files)[0].status,'ambiguous');
 assert.ok(mapConfigReferences('terrain="a.bmp" terrain="b.bmp"',files).every(r=>r.status==='ambiguous'));
 assert.equal(mapConfigReferences('terrain="../a.bmp"',files)[0].status,'unsupported');
 assert.equal(mapConfigReferences('terrain="A.bmp"',[f('map/a.bmp')])[0].status,'missing');
});
test('continent order is native, arbitrary custom identifiers are retained',()=>{
 assert.deepEqual(orderedContinents('continents={a b custom_region}'),['a','b','custom_region']);
 assert.throws(()=>orderedContinents('continents={a A}'));assert.throws(()=>orderedContinents('continents={a=b}'));
});
