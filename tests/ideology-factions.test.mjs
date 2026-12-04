import test from 'node:test';
import assert from 'node:assert/strict';
import {ContentRegistry} from '../src/content-registry.ts';
import {factionNameKeys,factionNameKey,stageFactionNames,validateFactionNames} from '../src/ideology-factions.ts';
const raw='ideologies={custom={dynamic_faction_names={"OLD_KEY" # keep\r\n} types={other={}}}}';
const reg=new ContentRegistry([{domain:'ideology',id:'custom',origin:'source'},{domain:'ideology',id:'new_group',origin:'draft'}]);
test('quoted source keys and empty pools',()=>{assert.deepEqual(factionNameKeys(raw,'custom'),['OLD_KEY']);assert.deepEqual(factionNameKeys(raw.replace('"OLD_KEY"',''),'custom'),[]);assert.equal(factionNameKeys(raw.replace('"OLD_KEY"','bad'),'custom'),null);assert.equal(factionNameKey('custom',0),'EDITOR_DYNAMIC_FACTION_custom_1');});
test('append staged names and reject stale source or removed identity',()=>{const d={group:'custom',path:'common/ideologies/base.txt',original:raw,names:['New Alliance']};const a=stageFactionNames(reg,[],d);assert.equal(a.length,1);assert.deepEqual(stageFactionNames(reg,a,{...d,names:[]}),[]);assert.throws(()=>stageFactionNames(reg,a,{...d,original:raw+'# changed'}));assert.throws(()=>validateFactionNames(new ContentRegistry([]),a));assert.throws(()=>stageFactionNames(reg,[],{...d,names:['Bad "quote"']}));assert.equal(stageFactionNames(reg,[],{group:'new_group',path:null,original:null,names:['New Alliance']}).length,1);});
