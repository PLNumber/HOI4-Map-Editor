import test from 'node:test';
import assert from 'node:assert/strict';
import {WorkspaceTabs} from '../src/studio-workspace-model.ts';
test('switching retains open domains; map cannot close',()=>{const w=new WorkspaceTabs();w.activate('countries');w.activate('characters');w.activate('map');assert.deepEqual([...w.opened],['map','countries','characters']);w.close('map');assert.ok(w.opened.has('map'));w.activate('countries');w.close('countries');assert.equal(w.active,'map');assert.ok(w.opened.has('characters'));});
test('cross-domain changes and global undo fail closed until explicit refresh',()=>{const w=new WorkspaceTabs();w.activate('countries');w.activate('characters');w.invalidate('characters');assert.ok(w.canEdit('characters'));w.activate('countries');assert.ok(!w.canEdit('countries'));w.refresh('countries');assert.ok(w.canEdit('countries'));w.invalidate();assert.ok(!w.canEdit('countries'));w.close('countries');assert.ok(!w.stale.has('countries'));});

test('inactive fresh workspace may prepare its catalog but cannot commit',()=>{const w=new WorkspaceTabs();w.activate('characters');w.activate('countries');assert.ok(w.canPrepare('characters'));assert.ok(!w.canEdit('characters'));w.invalidate('countries');assert.ok(!w.canPrepare('characters'));});
