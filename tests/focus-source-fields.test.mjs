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


test('continuous palette source metadata and individual daily effects remain distinct',()=>{const rows=focusSourceFields('continuous_focus_palette={id=p position={x=50 y=1000} default=yes focus={id=a}}');assert.deepEqual(rows.map(r=>r.key),['id','position','default']);const f=focusSourceFields('focus={id=a daily_cost=1 enable={always=yes} cancel_effect={test=yes} supports_ai_strategy=example}');assert.deepEqual(f.map(r=>r.group),['Identity and presentation','Costs and effects','Country and availability','Costs and effects','AI behavior']);});
