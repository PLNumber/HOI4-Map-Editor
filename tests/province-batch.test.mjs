import test from 'node:test';
import assert from 'node:assert/strict';
import {splitBatchDraft,splitPayload,readSplitPlans,splitTransition,commitSplitSequence,appendProvinceMember} from '../src/province-create.ts';
import {rebuildRasterGeometry,effectiveGrid} from '../src/raster-geometry.ts';
import {SessionJournal} from '../src/edit-transaction.ts';
import {provinceSplitCheckpoint,provinceIdentityCheckpoint} from '../src/checkpoint-province.ts';
import {checkpointSummary} from '../src/checkpoint-preview.ts';
import {verifyCheckpointRoundTrip} from '../src/checkpoint-integrity.ts';
import {provinceToolBlocks} from '../src/map-workspace-model.ts';
const grid={width:12,height:8,ids:Uint32Array.from({length:96},(_,i)=>i%12<6?1:2)};
const provinces=[1,2].map(id=>({id,rgb:id===1?'#010203':'#030405',area:48,kind:'land',terrain:'plains',continent:'1'}));
const original=new Map([[1,{id:1,path:'M0 0L6 0L6 8L0 8Z',area:48}],[2,{id:2,path:'M6 0L12 0L12 8L6 8Z',area:48}]]);
const plan=(id,source,x,y,state=1,region=1)=>({id,source,state,region,rgb:'#'+(0x102030+id).toString(16),terrain:'plains',continent:'1',rect:{x,y,width:2,height:2}});
const plans=[plan(3,1,1,1),plan(4,1,3,4),plan(5,2,8,2,2,2)];
function payload(){const d={};for(const k of ['changes','definitionChanges','pixelChanges','regionChanges','transportChanges','environmentChanges','placementChanges','countryChanges','countryNames','countryCultures','countryFlags','countryPolitics','countryReferences','newCountry','ideologyDrafts','ideologyColorEdits','ideologyLocEdits','ideologyTypeExtensions','ideologyRuleEdits','ideologyModifierEdits','ideologyIcons','ideologyAttributeEdits','ideologyFactionNames','characterDrafts','countryTraitDrafts','unitTraitDrafts','originalCharacterDrafts'])d[k]=[];for(const k of ['newProvince','mergedProvince','countryColor','advisorCategory'])d[k]=null;return d;}
const entity=(id,kind)=>({id,source:(kind==='state'?'history/states/':'map/strategicregions/')+id+'.txt',raw:'\ufeff'+kind+'={id='+id+' provinces={'+id+' # keep\r\n} history={unknown={x=1}}}\r\n',members:[id],lossy_utf8:false});
const states=new Map([1,2].map(id=>[id,entity(id,'state')])),regions=new Map([1,2].map(id=>[id,entity(id,'strategic_region')]));
function checkpoint(){const d=payload();d.newProvince=splitPayload(plans);for(const [key,block,base,identity] of [['changes','state',states,'state'],['regionChanges','strategic_region',regions,'region']])for(const e of base.values()){
 let next=e;for(const p of plans.filter(p=>p[identity]===e.id))next={...next,...appendProvinceMember(next.raw,block,e.id,next.members,p.source,p.id)};
 d[key].push({source:e.source,original:e.raw,modified:next.raw,new_file:false,deleted:false,[identity+'_id']:e.id,names:[]});
 }return d;}

test('sequential splits preserve exact pixels, areas and shared boundaries across sources',()=>{
 const draft=splitBatchDraft(grid,plans,provinces),g=rebuildRasterGeometry(grid,draft,original,[],new Set(plans.map(p=>p.id)));
 assert.equal(draft.size,12);assert.deepEqual([...g.geometry].map(([id,p])=>[id,p.area]).sort((a,b)=>a[0]-b[0]),[[1,40],[2,44],[3,4],[4,4],[5,4]]);
 const effective=effectiveGrid(grid,draft);for(let i=0;i<96;i++)assert.equal(effective.ids[i],draft.get(i)??grid.ids[i]);
 for(const p of plans)assert.ok(g.boundaries.some(e=>e.a===p.source&&e.b===p.id));assert.deepEqual([...grid.ids].filter(id=>id===1).length,48);
});
test('reject duplicate IDs/RGB, reordered plans, overlap, generated sources and joint disconnection',()=>{
 for(const bad of [[plans[0],{...plans[1],id:3}],[plans[0],{...plans[1],rgb:plans[0].rgb}],[plans[1],plans[0]],[plans[0],{...plans[1],rect:plans[0].rect}],[plans[0],{...plans[1],source:3}]])assert.throws(()=>splitBatchDraft(grid,bad,provinces));
 const wide={width:8,height:8,ids:new Uint32Array(64).fill(1)},base=[{...provinces[0],area:64}];
 const cuts=[{...plan(2,1,1,3),rect:{x:1,y:3,width:3,height:2}},{...plan(3,1,4,3),rect:{x:4,y:3,width:3,height:2}}];
 // A boundary-to-boundary cut is disallowed even when each rectangle alone looks valid.
 const bridge={...wide,ids:wide.ids.slice()};for(let y=0;y<8;y++){bridge.ids[y*8]=2;bridge.ids[y*8+7]=2;}
 assert.throws(()=>splitBatchDraft(bridge,cuts.map((p,i)=>({...p,id:3+i})),[{...base[0],area:48}, {...provinces[1],area:16}]));
 assert.throws(()=>readSplitPlans({plans:[plans[0]]}));assert.throws(()=>readSplitPlans({plans:Array(33).fill(plans[0])}));
 assert.throws(()=>readSplitPlans({plans:plans.map(p=>({...p,rect:{...p.rect,width:250,height:100}}))}));
 assert.throws(()=>readSplitPlans({plans,unknown:true}));assert.throws(()=>readSplitPlans({...plans[0],rgb:'#ffffff'}));
});
test('single payload stays legacy and batch checkpoint reproduces each touched source exactly',()=>{
 assert.deepEqual(splitPayload([plans[0]]),plans[0]);assert.equal(splitPayload([]),null);
 const d=checkpoint(),raw=JSON.stringify(d),steps=provinceSplitCheckpoint(raw,states,regions);
 assert.equal(steps.length,3);assert.deepEqual(steps[1].state.members,[1,3,4]);assert.deepEqual(steps[2].region.members,[2,5]);
 verifyCheckpointRoundTrip(raw,JSON.stringify(JSON.parse(raw)));assert.equal(checkpointSummary(raw)[0].count,7);
 d.changes[0].modified+=' ';assert.throws(()=>provinceSplitCheckpoint(JSON.stringify(d),states,regions));
 const wrong=checkpoint();wrong.regionChanges.pop();assert.throws(()=>provinceSplitCheckpoint(JSON.stringify(wrong),states,regions));
 const mixed=checkpoint();mixed.pixelChanges=[{}];assert.throws(()=>provinceSplitCheckpoint(JSON.stringify(mixed),states,regions));
 const single=payload();single.newProvince=plans[0];single.changes=[checkpoint().changes[0]];single.regionChanges=[checkpoint().regionChanges[0]];assert.equal(provinceIdentityCheckpoint(JSON.stringify(single)).plan.id,3);
 const reordered=checkpoint();reordered.newProvince.plans=[...plans].reverse();assert.throws(()=>verifyCheckpointRoundTrip(raw,JSON.stringify(reordered)));
});
test('shared journal replays cumulative geometry and identity snapshots and rolls failed groups back',()=>{
 let current;const journal=new SessionJournal();
 const snapshots=plans.map((p,i)=>({plan:p,draft:splitBatchDraft(grid,plans.slice(0,i+1),provinces)}));snapshots.forEach((s,i)=>{s.previous=snapshots[i-1];s.geometry=rebuildRasterGeometry(grid,s.draft,original,[],new Set(plans.slice(0,i+1).map(p=>p.id)));});
 const apply=rows=>{assert.equal(rows.length,1);const {before,after}=rows[0];splitTransition(current,before,after);current=after;};
 for(const s of snapshots)journal.commit([{id:s.plan.id,before:s.previous,after:s}],apply);
 for(let i=2;i>=0;i--){assert.equal(current,snapshots[i]);assert.ok(journal.undo());assert.equal(current,snapshots[i-1]);}
 for(const s of snapshots){assert.ok(journal.redo());assert.equal(current,s);assert.equal(current.geometry.geometry.size,s.plan.id===5?5:s.plan.id-1);}
 assert.throws(()=>splitTransition(current,undefined,snapshots[0]));
 while(journal.canUndo)journal.undo();
 assert.throws(()=>journal.group(()=>{journal.commit([{id:3,before:undefined,after:snapshots[0]}],apply);journal.commit([{id:5,before:snapshots[0],after:snapshots[2]}],apply);}));assert.equal(current,undefined);
 assert.throws(()=>commitSplitSequence(journal,snapshots,apply));
 assert.throws(()=>journal.group(()=>commitSplitSequence(journal,[snapshots[0],snapshots[2]],apply)));assert.equal(current,undefined);
 journal.group(()=>commitSplitSequence(journal,snapshots,apply));journal.undo();assert.equal(current,undefined);journal.redo();assert.equal(current,snapshots[2]);
});
test('creation extensions keep pixel and merge tools blocked and generated sources unavailable',()=>{
 const c={identityChanged:true,creationChanged:true,originalSource:true,pixelsChanged:false,regionChanged:false,transportChanged:false,placementChanged:false,sessionChanged:true,higherId:true,mergeNeighbor:true};
 const blocks=provinceToolBlocks(c);assert.equal(blocks.create,null);assert.ok(blocks.pixels);assert.ok(blocks.merge);assert.ok(provinceToolBlocks({...c,originalSource:false}).create);
});
