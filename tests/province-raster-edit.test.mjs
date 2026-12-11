import test from 'node:test';
import assert from 'node:assert/strict';
import {paintBoundary,pixelAt,rasterChanges,validateRasterDraft,validateRasterConnectivity,firstBoundary} from '../src/province-raster-edit.ts';
const grid={width:6,height:5,ids:Uint32Array.from(Array.from({length:30},(_,i)=>i%6<3?1:2))};
const land=new Set([1,2]),areas=new Map([[1,15],[2,15]]);
test('paint one inland boundary pixel without touching original grid',()=>{
 const next=paintBoundary(grid,new Map(),land,areas,1,3,2,1);
 assert.equal(pixelAt(grid,next,15),1);assert.equal(grid.ids[15],2);
 assert.deepEqual(rasterChanges(grid,next),[{index:15,original:2,modified:1}]);
});
test('brush grows only from target, no isolated stamp or map edge',()=>{
 assert.equal(paintBoundary(grid,new Map(),land,areas,1,4,2,1).size,0);
 assert.equal(paintBoundary(grid,new Map(),land,areas,1,3,0,1).size,0);
 assert.ok(paintBoundary(grid,new Map(),land,areas,1,3,2,2).size>1);
});
test('paint back to original removes sparse change',()=>{
 const next=paintBoundary(grid,new Map(),land,areas,1,3,2,1);
 assert.equal(paintBoundary(grid,next,land,areas,2,3,2,1).size,0);
});
test('protect coastline and disappearing province',()=>{
 const g={...grid,ids:grid.ids.slice()};g.ids[16]=3;
 assert.equal(paintBoundary(g,new Map(),land,areas,1,3,2,1).size,0);
 assert.throws(()=>validateRasterDraft(grid,new Map([[15,1]]),land,new Map([[1,29],[2,1]])));
 assert.throws(()=>validateRasterDraft(grid,new Map([[0,2]]),land,areas));
 assert.throws(()=>validateRasterDraft(grid,new Map([[15,99]]),land,areas));
});
test('locate editable boundary',()=>assert.equal(firstBoundary(grid,new Map(),land,1),8));

test('committed brush drafts preserve existing islands without introducing more components',()=>{
 const ids=Uint32Array.from({length:49},(_,i)=>i>=22&&i<=26||i===8?1:2);
 const g={width:7,height:7,ids};
 assert.throws(()=>validateRasterConnectivity(g,new Map([[24,2]])),/disconnected/);
 assert.doesNotThrow(()=>validateRasterConnectivity(g,new Map([[22,2]])));
 assert.throws(()=>validateRasterConnectivity(g,new Map([[40,1]])),/disconnected/);
 assert.doesNotThrow(()=>validateRasterConnectivity(g,new Map()));
 assert.equal(ids[24],1);
});
