import test from 'node:test';
import assert from 'node:assert/strict';
import { representative, transportModel, linePaths, markerPath } from '../src/transport-model.ts';
test('representative remains inside a concave province with a hole',()=>{
 const p={id:1,kind:'land',path:'M0 0L6 0L6 6L0 6ZM1 1L5 1L5 5L1 5Z',area:20};
 const [x,y]=representative(p);assert.ok(x>0&&x<6&&y>0&&y<6);assert.ok(x<1||x>5||y<1||y>5);
});
test('representative chooses larger island and stable ties',()=>{
 const p={id:1,kind:'land',path:'M0 0L1 0L1 1L0 1ZM5 5L9 5L9 9L5 9Z',area:17};assert.deepEqual(representative(p),[7,7]);
});
test('ordered railway definitions deduplicate undirected links but retain all levels and source lines',()=>{
 const pts=new Map([[1,[1,1]],[2,[2,2]],[3,[3,3]]]);
 const m=transportModel([{level:2,provinces:[1,2,3],line:1},{level:3,provinces:[2,1],line:2},{level:2,provinces:[2,1],line:3}],id=>pts.get(id),100);
 assert.equal(m.links.length,2);assert.deepEqual(m.links[0].levels,[2,3]);assert.deepEqual(m.links[0].sourceLines,[1,2,3]);assert.equal(m.issues.length,1);assert.equal(linePaths(m.links).get(0),'M1 1L2 2');
});
test('wrapped or suspicious long links stay in model but not drawn across map',()=>{
 const m=transportModel([{level:1,provinces:[1,2,99,99],line:1}],id=>id===1?[1,1]:id===2?[99,1]:undefined,100);
 assert.equal(m.links.length,1);assert.equal(m.links[0].crossesSeam,true);assert.equal(linePaths(m.links).size,0);assert.equal(m.issues.length,3);
});
test('marker path batches exact representative locations',()=>{
 assert.equal(markerPath([{id:1,point:[1.5,2],value:3},{id:2,point:[7,8.5],value:null}]),'M1.5 2h0.001M7 8.5h0.001');
});
