import test from 'node:test';
import assert from 'node:assert/strict';
import {compareMapLayers,candidateMapFile} from '../src/map-layer-comparison.ts';
const f=(path)=>({path,bytes:1,text:true});
test('whole map replacement masks absent files and keeps present mod files',()=>{
 const v=['map/default.map','map/provinces.bmp','map/strategicregions/1.txt','common/terrain/a.txt','history/states/1.txt'].map(f),m=['map/default.map','map/custom.bmp'].map(f);
 const p=compareMapLayers(v,m,'name="mod" replace_path="map" replace_path="map/strategicregions"');
 assert.equal(p.complete,true);assert.equal(p.rows.find(x=>x.path==='map/provinces.bmp').status,'masked');assert.equal(candidateMapFile(p,'map/provinces.bmp'),undefined);
 assert.equal(candidateMapFile(p,'map/default.map').layer,'mod');assert.equal(candidateMapFile(p,'common/terrain/a.txt').layer,'vanilla');assert.equal(candidateMapFile(p,'map/custom.bmp').layer,'mod');
});
test('partial replacement is segment scoped and does not mask adjacent directory names',()=>{
 const p=compareMapLayers(['map/default.map','map/strategicregions/a.txt','map/strategicregions_extra/a.txt','history/states/a.txt'].map(f),[],'replace_path="map/strategicregions" replace_path="history/states"');
 assert.equal(candidateMapFile(p,'map/default.map').layer,'vanilla');assert.equal(candidateMapFile(p,'map/strategicregions/a.txt'),undefined);assert.equal(candidateMapFile(p,'map/strategicregions_extra/a.txt').layer,'vanilla');assert.equal(candidateMapFile(p,'history/states/a.txt'),undefined);
});
test('missing or invalid descriptor, dependencies, archive and inventory warnings block candidates',()=>{
 for(const raw of [undefined,'dependencies={"parent"}','archive="mod.zip"','replace_path="../map"','name={']){
  const p=compareMapLayers([f('map/default.map')],[],raw);assert.equal(p.complete,false);assert.equal(candidateMapFile(p,'map/default.map'),undefined);assert.ok(p.diagnostics.length);
 }
 assert.equal(compareMapLayers([f('map/default.map')],[],'name=x',['Skipped file']).complete,false);
});
test('case collisions preserve both physical sources and reject hypothetical winners',()=>{
 const p=compareMapLayers([f('map/default.map')],[f('map/Default.map')],'name=x');assert.equal(p.complete,false);assert.equal(p.rows[0].status,'ambiguous');assert.equal(p.rows[0].vanilla.length,1);assert.equal(p.rows[0].mod.length,1);assert.equal(candidateMapFile(p,'map/default.map'),undefined);
});
