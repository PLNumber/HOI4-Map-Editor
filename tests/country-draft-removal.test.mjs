import test from 'node:test';
import assert from 'node:assert/strict';
import {draftRemoval,draftTerritoryChanges} from '../src/country-draft-removal.ts';
const base={id:1,owner:'AAA'},other={id:2,owner:'BBB'},transferred={...base,owner:'XYZ'},transferredOther={...other,owner:'XYZ'};
const draft={plan:{request:{tag:'XYZ'}},states:[{before:base,after:transferred},{before:other,after:transferredOther}]};
test('remove only the selected staged country, not an original or stale identity',()=>{
 assert.deepEqual(draftRemoval(draft,'XYZ',true),{id:1,before:draft,after:undefined});
 for(const args of [[draft,'AAA',true],[undefined,'XYZ',true],[draft,'XYZ',false],[draft,'xyz',true]])assert.throws(()=>draftRemoval(...args));
});
test('deletion restores exact original states and leaves unrelated changes untouched; inverse restores draft',()=>{
 const unrelated={id:3,owner:'CCC',manpower:40},states=new Map([[1,transferred],[2,transferredOther],[3,unrelated]]);
 const apply=(from,to)=>{const changes=draftTerritoryChanges(from,to,id=>states.get(id));for(const e of changes)states.set(e.id,e.after);};
 apply(draft.states,[]);assert.equal(states.get(1),base);assert.equal(states.get(2),other);assert.equal(states.get(3),unrelated);
 apply([],draft.states);assert.equal(states.get(1),transferred);assert.equal(states.get(2),transferredOther);assert.equal(states.get(3),unrelated);
 apply(draft.states,[]);assert.equal(states.get(1),base);assert.equal(states.get(2),other);
});
test('stale or malformed territory blocks the entire plan before any mutation',()=>{
 const states=new Map([[1,transferred],[2,{...transferredOther}]]);
 assert.throws(()=>draftTerritoryChanges(draft.states,[],id=>states.get(id)),/Territory changed/);assert.equal(states.get(1),transferred);
 assert.throws(()=>draftTerritoryChanges([draft.states[0],draft.states[0]],[],id=>states.get(id)),/duplicate/);
 assert.throws(()=>draftTerritoryChanges([{before:base,after:transferredOther}],[],id=>states.get(id)),/Invalid/);
});
