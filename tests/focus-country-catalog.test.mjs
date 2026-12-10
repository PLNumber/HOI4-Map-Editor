import test from 'node:test';import assert from 'node:assert/strict';import {focusCountryRecords,focusCountryMatches,scanFocusCountries} from '../src/focus-country-catalog.ts';
test('exact positive country selection evidence, not filename or prefix',()=>{const s={path:'common/national_focus/GER.txt',raw:'focus_tree={id=GER_tree country={base=0 modifier={add=10 tag=FRA} modifier={add=5 OR={tag=GER tag=ENG}} modifier={add=-5 tag=ITA}} focus={id=GER_a}} shared_focus={id=shared_x}'};const [tree,shared]=focusCountryRecords(s);assert.deepEqual(tree.tags,['ENG','FRA','GER']);assert.equal(tree.complex,true);assert.deepEqual(tree.focusIds,['GER_a']);assert.ok(focusCountryMatches(tree,'FRA'));assert.ok(focusCountryMatches(tree,'GER'));assert.ok(!focusCountryMatches(tree,'ITA'));assert.ok(focusCountryMatches(tree,'unresolved'));assert.ok(focusCountryMatches(shared,'shared'));assert.ok(!focusCountryMatches(shared,'FRA'));assert.ok(scanFocusCountries([s,s]).value.every(r=>r.issues.includes('Duplicate root ID')));});

test('positive tag and original_tag evidence survives DLC and logical conditions without negated or scoped tags',()=>{const [r]=focusCountryRecords({path:'focus.txt',raw:'focus_tree={id=tree country={base=0 modifier={add=10 tag=AFG has_dlc="DLC"} modifier={add=5 AND={original_tag=PRC OR={tag=CHI tag=MAN} NOT={tag=JAP} FROM={tag=USA}}} modifier={add=-1 tag=ENG}}}'});assert.deepEqual(r.tags,['AFG','CHI','MAN']);assert.deepEqual(r.originalTags,['PRC']);assert.ok(r.complex);assert.ok(focusCountryMatches(r,'PRC'));for(const t of ['JAP','USA','ENG'])assert.ok(!focusCountryMatches(r,t));});


test('recover only one trailing brace for read-only inventory; strict parse unchanged',()=>{
 const s={path:'joint.txt',raw:'\uFEFFjoint_focus={id=j x=1 y=2} } # original excess brace'};
 assert.throws(()=>focusCountryRecords(s));const scan=scanFocusCountries([s]);assert.equal(scan.complete,false);assert.equal(scan.value.length,1);assert.equal(scan.value[0].recovered,true);assert.equal(scan.value[0].raw,'joint_focus={id=j x=1 y=2}');assert.ok(scan.value[0].issues.includes('Recovered source — read only'));assert.ok(scan.diagnostics[0].includes('joint.txt'));
 for(const raw of ['joint_focus={id=j','joint_focus={id=j} }}','joint_focus={id=j} } joint_focus={id=k}'])assert.equal(scanFocusCountries([{path:'bad.txt',raw}]).value.length,0);
});
test('file constants are preceding, exact and unambiguous; original raw retained',()=>{
 const raw='@x = -2 @dupe=1 focus_tree={id=t focus={id=a x=@x y=@later cost=@dupe}} @later=3 @DUPE=2 shared_focus={id=b x=@later y=@x}';const [t,b]=focusCountryRecords({path:'f.txt',raw});assert.equal(t.constants.get('@x'),'-2');assert.equal(t.constants.has('@later'),false);assert.equal(t.constants.has('@dupe'),false);assert.equal(b.constants.get('@later'),'3');assert.ok(t.raw.includes('x=@x'));
});


test('continuous focus palette is a separate catalog kind, never a shared definition',()=>{const [r]=focusCountryRecords({path:'common/continuous_focus/example.txt',raw:'continuous_focus_palette={id=p default=yes position={x=50 y=1000} focus={id=a daily_cost=1} focus={id=b daily_cost=1}}'});assert.equal(r.kind,'continuous');assert.deepEqual(r.focusIds,['a','b']);assert.ok(focusCountryMatches(r,'continuous'));assert.ok(!focusCountryMatches(r,'shared'));});
