import test from 'node:test';
import assert from 'node:assert/strict';
import {focusCountryRecords} from '../src/focus-country-catalog.ts';
import {focusExpandedLayout} from '../src/focus-expanded-layout.ts';
const raw='focus_tree={id=t shared_focus=s joint_focus=j focus={id=a x=0 y=0} focus={id=b x=1 y=1 prerequisite={focus=s}}}';
const sources=(tree=raw,extra='')=>[...focusCountryRecords({path:'t.txt',raw:tree}),...focusCountryRecords({path:'shared.txt',raw:'shared_focus={id=s x=2 y=0} shared_focus={id=c x=1 y=1 relative_position_id=s prerequisite={focus=s} allow_branch={always=no}} shared_focus={id=d x=0 y=1 relative_position_id=c prerequisite={focus=c}} shared_focus={id=unrelated x=9 y=9} joint_focus={id=j x=5 y=0} joint_focus={id=k x=0 y=1 relative_position_id=j prerequisite={focus=j}} '+extra})];
test('expand direct roots and transitive same-kind descendants, retaining source positions and edges',()=>{
 const {layout,imported}=focusExpandedLayout(raw,sources());
 assert.equal(imported,5);
 assert.deepEqual(layout.nodes.map(n=>n.id),['a','b','s','j','c','k','d']);
 const c=layout.nodes.findIndex(n=>n.id==='c'),s=layout.nodes.findIndex(n=>n.id==='s');
 assert.deepEqual(layout.positions.get(c),{x:3,y:1});
 assert.deepEqual(layout.nodes[c].imported,{path:'shared.txt',kind:'shared',root:'s'});
 assert.ok(layout.edges.some(e=>e.from===s&&e.to===c));
 assert.ok(layout.edges.some(e=>e.from===s&&e.to===1));
 assert.equal(layout.nodes[c].conditions.length,1);
});
test('do not pull unrelated roots, external parents, or ambiguous definitions into preview',()=>{
 const tree='focus_tree={id=t shared_focus=s focus={id=a x=0 y=0}}';
 const result=focusExpandedLayout(tree,sources(tree,'shared_focus={id=S x=8 y=8}'));
 assert.deepEqual(result.layout.nodes.map(n=>n.id),['a']);
 assert.ok(result.diagnostics.some(d=>d.includes('ambiguous')));
 const outside='focus_tree={id=t shared_focus=s focus={id=a x=0 y=0 prerequisite={focus=unrelated}}}';
 const next=focusExpandedLayout(outside,sources(outside));
 assert.ok(next.diagnostics.some(d=>d.includes('outside preview')));
 assert.ok(!next.layout.nodes.some(n=>n.id==='unrelated'));
});
test('cycles terminate without duplicate nodes and include cross-kind descendants in static preview',()=>{
 const tree='focus_tree={id=t shared_focus=s focus={id=a x=0 y=0}}';
 const records=focusCountryRecords({path:'t.txt',raw:tree+' shared_focus={id=s x=1 y=0 prerequisite={focus=c}} shared_focus={id=c x=2 y=0 prerequisite={focus=s}} joint_focus={id=j x=3 y=0 prerequisite={focus=s}}'});
 const result=focusExpandedLayout(tree,records);
 assert.equal(result.imported,3);
 assert.equal(result.layout.nodes.find(n=>n.id==='j').imported.kind,'joint');
});

test('shared import of a joint root retains joint and shared descendants and provenance',()=>{
 const tree='focus_tree={id=t shared_focus=j focus={id=a x=0 y=0 prerequisite={focus=c}}}';
 const records=focusCountryRecords({path:'t.txt',raw:tree+' joint_focus={id=j x=1 y=0} shared_focus={id=c x=1 y=1 relative_position_id=j prerequisite={focus=j}}'});
 const result=focusExpandedLayout(tree,records);assert.equal(result.imported,2);assert.deepEqual(result.layout.positions.get(2),{x:2,y:1});assert.equal(result.layout.nodes[1].imported.kind,'joint');assert.equal(result.layout.nodes[2].imported.kind,'shared');assert.ok(result.layout.edges.some(e=>e.from===2&&e.to===0));
});


test('large source preview retains 950 nodes and unique edges beyond old resource cap',()=>{
 const tree='focus_tree={id=t shared_focus=s focus={id=a x=0 y=0}}';
 const shared=Array.from({length:949},(_,i)=>`shared_focus={id=${i===0?'s':'s'+i} x=${1+i%50} y=${Math.floor(i/50)} ${i===0?'':'prerequisite={focus=s} prerequisite={focus=s}'}}`).join('\n');
 const records=focusCountryRecords({path:'large.txt',raw:tree+'\n'+shared});
 const result=focusExpandedLayout(tree,records);
 assert.equal(result.imported,949);assert.equal(result.layout.nodes.length,950);assert.equal(result.layout.positions.size,950);assert.equal(result.layout.edges.length,948);
});


test('imported definitions use their own file constants, not the importing tree constants',()=>{
 const [tree]=focusCountryRecords({path:'t.txt',raw:'@x=1 focus_tree={id=t shared_focus=s focus={id=a x=@x y=0}}'});const defs=focusCountryRecords({path:'s.txt',raw:'@x=7 shared_focus={id=s x=@x y=0}'});const l=focusExpandedLayout(tree.raw,[tree,...defs],undefined,tree.constants).layout;assert.deepEqual(l.positions.get(0),{x:1,y:0});assert.deepEqual(l.positions.get(1),{x:7,y:0});
});


test('potential imported closure flags missing entire prerequisite groups without discarding source nodes',()=>{
 const tree='focus_tree={id=t shared_focus=s focus={id=a x=0 y=0}}';const records=focusCountryRecords({path:'x.txt',raw:tree+' shared_focus={id=s x=1 y=0} shared_focus={id=c x=2 y=0 prerequisite={focus=s focus=missing_alt} prerequisite={focus=missing_required}}'});const r=focusExpandedLayout(tree,records);assert.equal(r.imported,2);assert.ok(r.diagnostics.some(d=>d.includes('c → prerequisite group 2 (no member in potential closure)')));assert.ok(!r.diagnostics.some(d=>d.includes('prerequisite group 1 (no member')));
});
