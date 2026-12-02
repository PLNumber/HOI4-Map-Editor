import test from 'node:test';
import assert from 'node:assert/strict';
import {distribution,distributionColor,MISSING_COLOR,UNRESOLVED_COLOR,ZERO_COLOR} from '../src/metric-distribution.ts';
import {facilities,facilityMarkers,seaLinkPath} from '../src/facility-model.ts';
import {stateData} from '../src/state-data.ts';
test('skewed distribution uses all five classes and counts each sample once',()=>{
 const values=[1,2,3,4,5,6,7,8,9,1000000],d=distribution(values);assert.equal(d.bins.length,5);assert.deepEqual(d.bins.map(b=>b.count),[1,2,4,2,1]);assert.equal(new Set(values.map(v=>distributionColor(v,d))).size,5);
});
test('ties remain together; discrete values avoid empty classes',()=>{
 const d=distribution([1,1,1,2,3,3,4,5,6]);assert.equal(d.bins.reduce((n,b)=>n+b.count,0),9);assert.ok(d.bins.every((b,i)=>b.count>0&&(!i||b.min>d.bins[i-1].max)));
 const discrete=distribution([1,1,5,5]);assert.deepEqual(discrete.bins.map(b=>[b.min,b.max,b.count]),[[1,1,2],[5,5,2]]);assert.notEqual(distributionColor(1,discrete),distributionColor(5,discrete));
});
test('missing zero and unresolved values remain separate even without positive samples',()=>{
 const d=distribution([undefined,null,0,-1,NaN]);assert.deepEqual([d.total,d.missing,d.unresolved,d.zero,d.bins.length],[5,1,3,1,0]);assert.equal(distributionColor(undefined,d),MISSING_COLOR);assert.equal(distributionColor(null,d),UNRESOLVED_COLOR);assert.equal(distributionColor(0,d),ZERO_COLOR);
});
test('facility records preserve scope and direct levels without inventing absent buildings',()=>{
 const d=stateData({members:[2,3],fields:[],history:[{key:'buildings',value:'{ air_base = 3 2 = { naval_base = 2 bunker = 0 coastal_bunker = 4 } 3 = { bunker = 1 } }'}]});
 const result=facilities(new Map([[1,d]]));assert.deepEqual(result,[{kind:'airfield',id:1,scope:'state',level:3},{kind:'port',id:2,scope:'province',level:2},{kind:'coastalFort',id:2,scope:'province',level:4},{kind:'fort',id:3,scope:'province',level:1}]);assert.equal(facilityMarkers(result,(id,scope)=>scope==='state'?[10,10]:[id,id]).get('airfield')[0].point[0],10);
});
test('special sea links deduplicate display only and omit wrapped lines',()=>{
 const row=(from,to,type)=>({from,to,type,through:null,coordinates:[-1,-1,-1,-1],rule:'',comment:'',line:1});const coords=new Map([[1,[1,1]],[2,[2,2]],[3,[99,1]]]);assert.deepEqual(seaLinkPath([row(1,2,'sea'),row(2,1,'sea'),row(1,3,'sea'),row(2,3,'impassable')],id=>coords.get(id),100),{path:'M1 1L2 2',displayed:1,omitted:1});
});
test('central-heavy targets scale to larger samples and retain exact positive coverage',()=>{
 const d=distribution(Array.from({length:1081},(_,i)=>i+1));assert.deepEqual(d.bins.map(b=>b.count),[108,216,433,216,108]);
 const tied=distribution([...Array(95).fill(1),2,3,4,5,6]);assert.equal(tied.bins.reduce((n,b)=>n+b.count,0),100);assert.ok(tied.bins.every((b,i)=>b.count>0&&(!i||b.min>tied.bins[i-1].max)));assert.equal(tied.bins[0].count,95);
});
