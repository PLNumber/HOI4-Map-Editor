import test from 'node:test';
import assert from 'node:assert/strict';
import {focusLayout,continuousFocusSource} from '../src/focus-layout.ts';
test('literal positions, relative offsets, repeated prerequisite groups and exclusions',()=>{
 const l=focusLayout('focus_tree={id=t focus={id=a x=-2 y=0 icon=GFX_a} focus={id=b x=1 y=2 relative_position_id=a prerequisite={focus=a} prerequisite={focus=a focus=external} completion_reward={add_political_power=10}} focus={id=c x=2 y=3 mutually_exclusive={focus=b}}}');
 assert.deepEqual(l.positions.get(1),{x:-1,y:2});
 assert.deepEqual(l.nodes[1].prerequisites,[['a'],['a','external']]);
 assert.equal(l.nodes[0].icon,'GFX_a');assert.equal(l.nodes[1].rewards.length,1);
 assert.deepEqual(l.edges,[{from:0,to:1,kind:'required'},{from:0,to:1,kind:'alternative'},{from:1,to:2,kind:'exclusive'}]);
});
test('cycles, dynamic coordinates, duplicates, overlap and dynamic icons remain unresolved',()=>{
 const l=focusLayout('focus_tree={id=t focus={id=a x=0 y=0 relative_position_id=b} focus={id=b x=1 y=1 relative_position_id=a} focus={id=c x=@x y=1 icon={trigger={always=yes} value=GFX_a}} focus={id=d x=0 y=0} focus={id=d x=1 y=0} focus={id=e x=5 y=5} focus={id=f x=5 y=5}}');
 assert.equal(l.positions.size,0);assert.equal(l.nodes.length,7);assert.equal(l.nodes[2].icon,undefined);assert.equal(l.nodes[2].iconsRaw.length,1);
 assert.ok(l.nodes[0].issues.length);assert.ok(l.nodes[3].issues.includes('Duplicate focus ID'));assert.ok(l.nodes[6].issues.includes('Overlapping focus coordinates'));
});


test('display file constants without rewriting raw coordinates, cost or offset',()=>{
 const raw='focus_tree={id=t focus={id=a x=@x y=0 cost=@cost Bypass={always=yes} offset={x=@shift trigger={always=yes}}} focus={id=b relative_position_id=a x=1 y=1}}';const constants=new Map([['@x','-3'],['@cost','7.5'],['@shift','2']]);
 const l=focusLayout(raw,[],new Map([['a',0]]),constants);assert.deepEqual(l.positions.get(0),{x:-1,y:0});assert.deepEqual(l.positions.get(1),{x:0,y:1});assert.equal(l.nodes[0].cost,'@cost');assert.equal(l.nodes[0].resolvedCost,'7.5');assert.ok(l.nodes[0].raw.includes('x=@x'));assert.ok(l.nodes[0].conditions[0].startsWith('Bypass'));assert.equal(focusLayout(raw).positions.size,0);
});


test('continuous focuses preserve order, native daily cost and source fields without invented coordinates',()=>{const raw='continuous_focus_palette={id=p position={x=50 y=1000} focus={id=a icon=GFX_a daily_cost=1 available={always=yes} modifier={test=0.1}} focus={id=b icon=GFX_b daily_cost=2 enable={always=no} cancel_effect={test=yes}}}';const l=continuousFocusSource(raw);assert.deepEqual(l.nodes.map(n=>n.id),['a','b']);assert.equal(l.nodes[0].dailyCost,'1');assert.equal(l.nodes[1].dailyCost,'2');assert.equal(l.nodes[0].icon,'GFX_a');assert.equal(l.positions.size,0);assert.equal(l.edges.length,0);assert.ok(l.nodes.every(n=>!n.issues.length));assert.ok(l.nodes[1].conditions[0].includes('enable'));assert.ok(l.nodes[1].rewards[0].includes('cancel_effect'));});
