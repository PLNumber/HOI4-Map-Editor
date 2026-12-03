import test from 'node:test';
import assert from 'node:assert/strict';
import {PLACEMENT_PATHS as P,worldToPixel,placementRows,validatePlacementRow,patchPlacementRow,ambientObjects,patchAmbient,cityGroups,patchCityDensity} from '../src/placement-edit.ts';
const ctx={width:10,height:10,states:new Set([1]),regions:new Set([2]),provinces:new Set([3,4]),land:new Set([3]),at:()=>3,stateOf:id=>id===3?1:null};
test('native X/Z coordinate orientation and bounds',()=>{assert.deepEqual(worldToPixel(2.3,0.5,10,10),{x:2,y:9});assert.throws(()=>worldToPixel(2,10,10,10));});
test('building, marker and weather record validation',()=>{
 assert.doesNotThrow(()=>validatePlacementRow(P[0],'1;air_base;2;10;3;0;0',ctx,'1;air_base;1;10;3;0;0'));
 assert.throws(()=>validatePlacementRow(P[0],'2;air_base;2;10;3;0;0',ctx,'1;air_base;1;10;3;0;0'));
 assert.throws(()=>validatePlacementRow(P[1],'4;0;2;10;3;0;1',ctx,'3;0;2;10;3;0;1'));
 assert.doesNotThrow(()=>validatePlacementRow(P[2],'2;2;10;3;small',ctx,''));
});
test('row patch retains BOM and comments',()=>{const s='\ufeff1;air_base;2;10;3;0;0 # keep\r\n';assert.equal(placementRows(s)[0].line,1);assert.equal(patchPlacementRow(s,1,'1;air_base;3;10;3;0;0'),s.replace(';2;',';3;'));assert.equal(patchPlacementRow(s,1,null),'\ufeff# keep\r\n');});
test('ambient move and copy preserve unknown fields',()=>{const s='type={type="ambient_water_entity" scale=10 object={name="water" position={2 # keep\n 10 3} rotation={0 0 0} custom=yes}}';const r=ambientObjects(s)[0];const next=patchAmbient(s,r,['3','10','4'],['0','1','0'],'move',ctx);assert.ok(next.includes('3 # keep\n 10 4'));assert.ok(next.includes('custom=yes'));assert.equal(ambientObjects(patchAmbient(s,r,['3','10','4'],['0','1','0'],'copy',ctx)).length,2);assert.throws(()=>patchAmbient(s.replace('ambient_water_entity','frame_border_entity'),r,['3','10','4'],['0','1','0'],'delete',ctx));});
test('city density edits only selected source span',()=>{const s='city_group={color_index=15 density=0.2 # keep\n building={distance=1 mesh={"house"}}}';assert.equal(cityGroups(s)[0].color,15);assert.equal(patchCityDensity(s,0,'0.5'),s.replace('0.2','0.5'));assert.throws(()=>patchCityDensity(s,0,'2'));});
