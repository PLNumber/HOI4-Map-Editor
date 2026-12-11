import test from 'node:test';
import assert from 'node:assert/strict';
import {workspaceForMode,workspaceDefaultMode,MAP_WORKSPACES,toolAvailability,provinceToolBlocks} from '../src/map-workspace-model.ts';
test('map tool workspaces use the existing modes without inventing new map data',()=>{
 assert.equal(new Set(MAP_WORKSPACES.map(w=>w[0])).size,6);
 assert.equal(workspaceDefaultMode('province'),'province');assert.equal(workspaceDefaultMode('state'),'state');assert.equal(workspaceDefaultMode('region'),'region');assert.equal(workspaceDefaultMode('environment'),'terrain');assert.equal(workspaceDefaultMode('transport'),undefined);assert.equal(workspaceDefaultMode('placement'),undefined);
});
test('independent attribute overlays preserve the selected editing workspace',()=>{
 assert.equal(workspaceForMode('metric','transport'),'transport');assert.equal(workspaceForMode('owner','state'),'state');assert.equal(workspaceForMode('coastal','placement'),'placement');assert.equal(workspaceForMode('elevation','province'),'environment');assert.equal(workspaceForMode('region','state'),'region');
});

test('tool status reflects selection, read-only source and actual control availability',()=>{
 const controls=[{disabled:false,hidden:false},{disabled:true,hidden:false},{disabled:false,hidden:true}];
 assert.deepEqual(toolAvailability(true,true,controls),{total:2,available:1,reason:'ready'});
 assert.equal(toolAvailability(false,true,[]).reason,'no-selection');
 assert.equal(toolAvailability(true,false,controls).reason,'read-only');
 assert.equal(toolAvailability(true,true,[]).reason,'no-tools');
 assert.equal(toolAvailability(true,true,[{disabled:true,hidden:false}]).reason,'unavailable');
});

test('province preflight exposes existing lifecycle restrictions independently',()=>{
 const clean={identityChanged:false,pixelsChanged:false,regionChanged:false,transportChanged:false,placementChanged:false,sessionChanged:false,higherId:false,mergeNeighbor:true};
 assert.deepEqual(provinceToolBlocks(clean),{pixels:null,create:null,merge:null});
 assert.ok(provinceToolBlocks({...clean,higherId:true}).merge);
 assert.ok(provinceToolBlocks({...clean,mergeNeighbor:false}).merge);
 assert.ok(provinceToolBlocks({...clean,sessionChanged:true}).merge);
 assert.equal(provinceToolBlocks({...clean,regionChanged:true}).pixels,null);
 assert.ok(provinceToolBlocks({...clean,regionChanged:true}).create);
 assert.ok(provinceToolBlocks({...clean,transportChanged:true}).pixels);
 assert.ok(provinceToolBlocks({...clean,placementChanged:true}).create);
 assert.ok(provinceToolBlocks({...clean,identityChanged:true}).create);
});
