import test from 'node:test';
import assert from 'node:assert/strict';
import {scanIdeas,directIdeaReferences,ideaCountryMatches} from '../src/idea-catalog.ts';
test('preserve idea group, repeated fields and exact picture evidence',()=>{
 const a=scanIdeas([{path:'common/ideas/a.txt',raw:'ideas={country={spirit_a={picture=custom cost=10 modifier={a=1} modifier={b=2}} spirit_b={picture=GFX_idea_b} spirit_c={picture={trigger={always=yes}}} spirit_d={}} laws={law=yes law_a={picture="gfx/interface/a.dds"}}}'}]);
 assert.equal(a.value.length,5);assert.equal(a.value[0].candidate,'GFX_idea_custom');assert.equal(a.value[0].fields.filter(f=>f.key==='modifier').length,2);
 assert.equal(a.value[1].candidate,'GFX_idea_b');assert.equal(a.value[2].candidate,undefined);assert.ok(a.value[2].issues.length);assert.equal(a.value[3].candidate,'GFX_idea_spirit_d');assert.equal(a.value[4].category,'laws');
});
test('duplicate identities and malformed sources remain diagnostic',()=>{
 const a=scanIdeas([{path:'a',raw:'ideas={country={X={}} laws={x={}}}'},{path:'b',raw:'ideas={'}]);assert.equal(a.complete,false);assert.equal(a.value.length,2);assert.ok(a.value.every(r=>r.issues.includes('Duplicate idea identity')));
});
test('only direct undated idea references count as country evidence',()=>{
 const r=directIdeaReferences({path:'history/countries/AAA - Test.txt',raw:'add_ideas={one two} add_ideas=three 1939.1.1={add_ideas={four}} if={add_ideas=five}'});
 assert.deepEqual(r.map(x=>x.id),['one','two','three']);const index=new Map([['one',[r[0]]]]);
 assert.ok(ideaCountryMatches('one','AAA',index));assert.ok(!ideaCountryMatches('one','BBB',index));assert.ok(ideaCountryMatches('four','none',index));assert.throws(()=>directIdeaReferences({path:'history/countries/AAA.txt',raw:'add_ideas={if={}}'}));
});
