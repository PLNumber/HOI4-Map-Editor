import test from 'node:test';
import assert from 'node:assert/strict';
import {TRANSPORT_PATHS as P,patchTransportRow,patchTransportRule,transportRules,validateTransportRow,validateRuleRemoval} from '../src/transport-edit.ts';
const ids=new Set([1,2,3,4]),ctx={ids,land:new Set([1,2,3]),water:new Set([4]),neighbors:(a,b)=>Math.abs(a-b)===1,width:100,height:80};
const rule='adjacency_rule={name="CANAL" contested={army=no} enemy={army=no} friend={army=yes} neutral={army=yes} required_provinces={1 4} icon=1}';
const files=new Map([[P[0],'2 2 1 2 # keep\r\n'],[P[1],'1 1\n'],[P[2],'From;To;Type;Through;start_x;start_y;stop_x;stop_y;adjacency_rule_name;Comment\r\n1;3;sea;4;-1;-1;-1;-1;CANAL;old\r\n-1;-1;-1;-1;-1;-1;-1;-1;-1;\r\n'],[P[3],rule]]);
test('row edits retain BOM, comments and native terminator',()=>{
 assert.equal(patchTransportRow('\ufeff2 2 1 2 # keep\r\n',P[0],1,'3 2 1 2'),'\ufeff3 2 1 2 # keep\r\n');
 assert.equal(patchTransportRow(files.get(P[0]),P[0],1,null),'# keep\r\n');
 const r=patchTransportRow(files.get(P[2]),P[2],null,'2;3;impassable;-1;-1;-1;-1;-1;;');
 assert.ok(r.includes('2;3;impassable;-1;-1;-1;-1;-1;;\r\n-1;-1'));
 assert.throws(()=>patchTransportRow(files.get(P[2]),P[2],3,'x'));
});
test('railway validation checks land, shared edge and conflicting levels',()=>{
 assert.doesNotThrow(()=>validateTransportRow(P[0],'2 3 1 2 3',ctx,files,1));
 for(const row of ['6 2 1 2','1 2 1 3','1 3 1 2 1','1 2 3 4','3 2 1 2'])assert.throws(()=>validateTransportRow(P[0],row,ctx,files,null));
});
test('supply and special adjacency validation',()=>{
 assert.doesNotThrow(()=>validateTransportRow(P[1],'1 2',ctx,files,null));
 assert.throws(()=>validateTransportRow(P[1],'1 1',ctx,files,null));
 assert.throws(()=>validateTransportRow(P[1],'1 4',ctx,files,null));
 assert.doesNotThrow(()=>validateTransportRow(P[2],'2;3;impassable;-1;-1;-1;-1;-1;;',ctx,files,null));
 assert.throws(()=>validateTransportRow(P[2],'1;2;impassable;-1;-1;-1;-1;-1;;',ctx,files,null));
 assert.throws(()=>validateTransportRow(P[2],'1;3;sea;4;-1;-1;-1;-1;MISSING;',ctx,files,2));
});
test('rules retain surrounding source and cannot remove referenced names',()=>{
 assert.equal(transportRules(rule,ids)[0].name,'CANAL');
 const raw='# keep\n'+rule+'\n# end';
 const next=patchTransportRule(raw,'CANAL',rule.replace('army=no','army=yes'),ids);
 assert.ok(next.startsWith('# keep\n'));assert.ok(next.endsWith('\n# end'));
 assert.throws(()=>patchTransportRule(raw,'CANAL',rule.replace('"CANAL"','"OTHER"'),ids));
 assert.throws(()=>validateRuleRemoval(files,'',ids));
 assert.throws(()=>transportRules(rule.replace('icon=1','icon=99'),ids));
});
