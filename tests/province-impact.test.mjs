import test from 'node:test';
import assert from 'node:assert/strict';
import {scanPlacementImpact,placementImpactCounts} from '../src/province-impact.ts';
const grid={width:5,height:5,ids:Uint32Array.from({length:25},(_,i)=>i%5<3?1:2)};
test('placement impact separates building state ID from explicit province reference and projected coordinate',()=>{
 const raw='\ufeff1;factory;1.2;0;3.5;0;0\r\n2;port;4;0;3;0;1\r\n2;port;1;0;2;0;1\r\n# comment\r\ninvalid';
 const scan=scanPlacementImpact(raw,'buildings',1,grid);
 assert.equal(scan.scanned,4);assert.equal(scan.invalid,1);
 assert.deepEqual(placementImpactCounts(scan,{x:0,y:0,width:3,height:2}),{direct:2,coordinates:1,overlap:0,candidateLines:[1,2,3]});
 assert.deepEqual(placementImpactCounts(scan,null,true),{direct:2,coordinates:2,overlap:1,candidateLines:[1,2,3]});
});
test('unitstack raw owner and geometric candidates are independent; unparsed rows are visible',()=>{
 const raw='1;0;4;0;2;0;0\n2;0;1;0;3;0;0\n1;0;99;0;2;0;0\n1;bad;1;0;3;0;0';
 const scan=scanPlacementImpact(raw,'unitstacks',1,grid);
 assert.equal(scan.outside,1);assert.equal(scan.invalid,1);
 assert.deepEqual(placementImpactCounts(scan,{x:1,y:1,width:2,height:2}),{direct:2,coordinates:1,overlap:0,candidateLines:[1,2,3]});
 assert.equal(placementImpactCounts(scan,null).coordinates,0);
});
