import test from 'node:test';
import assert from 'node:assert/strict';
import { rectangles, segments } from '../src/vector-mesh.ts';
const ring=(x,y)=>`M${x} ${y}L${x+1} ${y}L${x+1} ${y+1}L${x} ${y+1}Z`;
test('rectangle',()=>assert.deepEqual(rectangles('M0 0L4 0L4 3L0 3Z',12),[[0,0,4,3]]));
test('hole and disconnected island',()=>{const rs=rectangles('M0 0L4 0L4 4L0 4ZM1 1L3 1L3 3L1 3Z'+ring(5,5),13);assert.equal(rs.reduce((s,r)=>s+r[2]*r[3],0),13);assert.ok(!rs.some(([x,y,w,h])=>x<=2&&2<x+w&&y<=2&&2<y+h));});
test('all 511 nonempty binary 3x3 masks',()=>{for(let mask=1;mask<512;mask++){let path='',count=0;for(let i=0;i<9;i++)if(mask&(1<<i)){path+=ring(i%3,Math.floor(i/3));count++;}const rs=rectangles(path,count);for(let i=0;i<9;i++){const x=i%3+.5,y=Math.floor(i/3)+.5;assert.equal(rs.filter(([a,b,w,h])=>a<=x&&x<a+w&&b<=y&&y<b+h).length,(mask>>i)&1);}}});
test('rejects diagonal, open ring and wrong area',()=>{assert.throws(()=>rectangles('M0 0L1 1Z',1));assert.throws(()=>rectangles('M0 0L1 0',1));assert.throws(()=>rectangles(ring(0,0),2));});
test('continuous dash phase and reset at separate chain',()=>{const out=[];segments('M0 0L3 0L3 2M8 8L9 8',128,out);assert.deepEqual(out,[0,0,3,0,128,0,3,0,3,2,128,3,8,8,9,8,128,0]);});
