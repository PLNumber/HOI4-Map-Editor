import test from 'node:test';
import assert from 'node:assert/strict';
import {layerSummary,boundedLegend,matchesLayerSearch} from '../src/map-layer-ui-model.ts';
test('unavailable checked preferences are not counted as active layers',()=>{
 assert.deepEqual(layerSummary([{checked:true,disabled:false},{checked:false,disabled:false},{checked:true,disabled:true}]),{active:1,available:2,unavailable:1,total:3});
});
test('legend preserves distinct labels sharing a color and reports omitted entries',()=>{
 const rows=[{key:'b',color:'#123456'},{key:'a',color:'#123456'},{key:'a',color:'#123456'},{key:'a',color:'#987654'}];
 assert.deepEqual(boundedLegend(rows,2),{rows:[{key:'a',color:'#123456'},{key:'a',color:'#987654'}],omitted:1});
});

test('layer filtering accepts original and translated labels, ignoring case and surrounding spaces',()=>{
 assert.equal(matchesLayerSearch(' RIVER ','Rivers','강'),true);
 assert.equal(matchesLayerSearch('강','Rivers','강'),true);
 assert.equal(matchesLayerSearch('rail','Rivers','강'),false);
 assert.equal(matchesLayerSearch('  ','Rivers'),true);
});
