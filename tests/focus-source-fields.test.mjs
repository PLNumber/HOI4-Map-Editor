import test from 'node:test';
import assert from 'node:assert/strict';
import {focusSourceFields} from '../src/focus-source-fields.ts';
test('retain every direct field, duplicate occurrence and unknown field without evaluating script',()=>{
 const rows=focusSourceFields('joint_focus={id=j dynamic=yes completion_reward_joint_member={foo=yes} offset={x=1 trigger={tag=AAA}} offset={y=2 trigger={tag=BBB}} custom_field={x=1}}');
 assert.deepEqual(rows.map(r=>r.key),['id','dynamic','completion_reward_joint_member','offset','offset','custom_field']);
 assert.equal(rows[4].ordinal,2);assert.equal(rows[2].group,'Costs and effects');assert.equal(rows[5].group,'Other source fields');assert.equal(rows[5].raw,'custom_field={x=1}');
});
test('tree metadata is separate from its individual focus bodies',()=>{
 const rows=focusSourceFields('focus_tree={id=t country={base=0} shared_focus=j focus={id=a} inlay_window=window}');
 assert.deepEqual(rows.map(r=>r.key),['id','country','shared_focus','inlay_window']);
});
