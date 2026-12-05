import test from 'node:test';
import assert from 'node:assert/strict';
import {traitListMatches,appendTraitParent,traitRelations,appendAdvisorSlot} from '../src/studio-trait-model.ts';
test('trait origin and search',()=>{assert.ok(traitListMatches('navy sea','all','source','sea_wolf','',['navy']));assert.ok(!traitListMatches('','draft','source','sea_wolf'));});
test('parent insertion validates limits and retains text grammar',()=>{assert.equal(appendTraitParent('1: a',2,['b','c']),'1: a\n2: b c');assert.throws(()=>appendTraitParent('1: a',1,['A']));assert.throws(()=>appendTraitParent('',2,['a']));});
test('references are draft-only and identify relation type',()=>{assert.deepEqual(traitRelations('a',[{id:'b',unlock:{parents:[{traits:['a']}],exclusive:[]}}]),[{id:'b',kind:'Parent trait'}]);});
test('slot helper validates duplicate identity and capacity',()=>{assert.equal(appendAdvisorSlot('minister 2','chief',3),'minister 2\nchief 3');assert.throws(()=>appendAdvisorSlot('minister 2','Minister',1));assert.throws(()=>appendAdvisorSlot('','chief',7));assert.throws(()=>appendAdvisorSlot(Array.from({length:5},(_,i)=>'s'+i+' 6').join('\n'),'chief',3));});
