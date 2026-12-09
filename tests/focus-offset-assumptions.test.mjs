import test from 'node:test';
import assert from 'node:assert/strict';
import {focusLayout} from '../src/focus-layout.ts';
const raw='focus_tree={id=t focus={id=a x=1 y=1 offset={y=2 trigger={tag=AAA}} offset={x=-1 y=0 trigger={has_country_flag=flag}} allow_branch={always=no}} focus={id=b x=1 y=1 relative_position_id=a}}';
test('default source board retains conditional nodes and base coordinates',()=>{
 const l=focusLayout(raw);assert.deepEqual(l.positions.get(0),{x:1,y:1});assert.equal(l.nodes[0].offsets.length,2);assert.equal(l.nodes[0].branchConditions.length,1);
});
test('explicit one-variant offset assumption moves relative descendants without changing raw source',()=>{
 const l=focusLayout(raw,[],new Map([['a',0]]));assert.deepEqual(l.positions.get(0),{x:1,y:3});assert.deepEqual(l.positions.get(1),{x:2,y:4});assert.equal(l.nodes[0].assumedOffset,0);assert.ok(l.nodes[0].raw.includes('x=1 y=1'));
});
test('reject unsupported and duplicate-axis offset assumptions without inventing coordinates',()=>{
 const broken=raw.replace('y=2 trigger','y=2 y=3 trigger');const l=focusLayout(broken,[],new Map([['a',0]]));assert.equal(l.nodes[0].offsets[0].supported,false);assert.deepEqual(l.positions.get(0),{x:1,y:1});assert.ok(l.nodes[0].issues.includes('Unsupported offset assumption'));
});
