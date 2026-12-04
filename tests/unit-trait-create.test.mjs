import test from 'node:test';
import assert from 'node:assert/strict';
import {parseUnitTraitSource,unitTraitFits,validateUnitTraits,effectiveUnitTraits,validateUnitTraitRefs,stageUnitTrait,unitTraitScript,unitTraitLocalisation} from '../src/unit-trait-create.ts';
const original=parseUnitTraitSource('common/unit_leader/source.txt','leader_traits = { old = { type = { land navy } trait_type = personality_trait unit_type = { type = infantry } } sea = { type = navy } bad = { type = land type = navy } spy = { type = operative } }');
const d={id:'custom_land',name:'Custom land',description:'Description',types:['land'],skills:[{key:'planning_skill',value:2}],factors:[{key:'attack_skill',value:'-0.25'}]};
test('direct trait types distinguish branch, lists and ambiguous definitions',()=>{
 assert.deepEqual(original[0].types,['land','navy']);assert.equal(original[2].types,null);
 assert.equal(unitTraitFits(original[0].types,'navy_leader'),true);
 assert.equal(unitTraitFits(original[1].types,'field_marshal'),false);
 assert.equal(unitTraitFits(original[3].types,'corps_commander'),false);
 assert.throws(()=>parseUnitTraitSource('bad','leader_traits = {} leader_traits = {}'));
});
test('creation emits scoped personality trait and BOM English localisation',()=>{
 const raw=unitTraitScript([d]);assert.match(raw,/type = land/);assert.match(raw,/trait_type = personality_trait/);assert.match(raw,/new_commander_weight = \{ factor = 0 \}/);assert.match(raw,/planning_skill = 2/);assert.match(raw,/attack_skill_factor = -0.25/);
 assert.deepEqual(parseUnitTraitSource('generated',raw)[0].types,['land']);
 assert.equal(unitTraitLocalisation([d]),'\uFEFFl_english:\n custom_land:0 "Custom land"\n custom_land_desc:0 "Description"\n');
});
test('invalid scope, injection, duplicate skills and cross-domain localisation collision rejected',()=>{
 for(const draft of [{...d,id:'old'},{...d,types:['navy']},{...d,types:['all']},{...d,skills:[{key:'planning_skill',value:1.5}]},{...d,skills:[...d.skills,...d.skills]},{...d,factors:[{key:'attack_skill',value:'1 # bad'}]}])assert.throws(()=>validateUnitTraits(original,[draft]));
 assert.throws(()=>validateUnitTraits(original,[d],['CUSTOM_LAND_DESC']));
});
test('effective catalog excludes collisions and guards unresolved or wrong-branch references',()=>{
 const staged=stageUnitTrait(original,[],d.id,d);assert.notEqual(staged[0].skills,d.skills);
 const records=effectiveUnitTraits([...original,{...original[1],id:'SEA'}],staged);
 assert.equal(records.some(t=>t.id.toLowerCase()==='sea'),false);
 validateUnitTraitRefs(['old','custom_land'],'field_marshal',records);
 assert.throws(()=>validateUnitTraitRefs(['custom_land'],'navy_leader',records));
 assert.throws(()=>validateUnitTraitRefs(['bad'],'field_marshal',records));
 assert.throws(()=>validateUnitTraitRefs(['old','old'],'field_marshal',records));
 assert.throws(()=>validateUnitTraitRefs(['custom_land'],'field_marshal',effectiveUnitTraits(original,stageUnitTrait(original,staged,d.id,null))));
});

test('character military assignment serializes compatible traits and blocks removal',async()=>{
 const {validateCharacterDrafts,characterDraftSource,stageCharacterDraft}=await import('../src/character-create.ts');
 const records=effectiveUnitTraits(original,[d]);
 const chars=[{id:'AAA_new',name:'New',military:{role:'corps_commander',skill:1,attack_skill:1,defense_skill:1,planning_skill:1,logistics_skill:1,traits:[d.id]}}];
 validateCharacterDrafts([],chars,[],[],records);
 assert.match(characterDraftSource(chars).raw,/traits = \{ custom_land \}/);
 assert.throws(()=>validateCharacterDrafts([],chars,[],[],original));
 const staged=stageCharacterDraft([],[],chars[0].id,chars[0],[],[],records);
 assert.notEqual(staged[0].military.traits,chars[0].military.traits);
});

test('scoped modifiers may be the only authored effects and emit separate ordered blocks',()=>{
 const draft={...d,skills:[],factors:[],modifiers:[{block:'non_shared_modifier',key:'experience_gain_factor',value:'-0.1'},{block:'modifier',key:'planning_speed',value:'0.2'}]};
 const raw=unitTraitScript([draft]);assert.match(raw,/modifier = \{\n   planning_speed = 0.2\n  \}/);assert.match(raw,/non_shared_modifier = \{\n   experience_gain_factor = -0.1\n  \}/);
 assert.ok(raw.indexOf('  modifier =')<raw.indexOf('  non_shared_modifier ='));
 const staged=stageUnitTrait(original,[],draft.id,draft);assert.notEqual(staged[0].modifiers,draft.modifiers);
});
test('scoped modifier validation rejects wrong block, wrong branch, duplicate, injection and fractional integer',()=>{
 const m=(block,key,value)=>({block,key,value});const check=(types,modifiers)=>validateUnitTraits([], [{...d,types,skills:[],factors:[],modifiers}]);
 for(const modifiers of [[m('modifier','naval_damage_factor','1')],[m('field_marshal_modifier','defence','1')],[m('modifier','planning_speed','1 #bad')],[m('modifier','planning_speed','1'),m('modifier','planning_speed','0')],[m('non_shared_modifier','planning_speed','1')]])assert.throws(()=>check(['land'],modifiers));
 assert.throws(()=>check(['field_marshal'],[m('field_marshal_modifier','max_army_group_size','1.5')]));
 check(['field_marshal'],[m('field_marshal_modifier','max_army_group_size','2')]);
 check(['land','navy'],[m('modifier','shore_bombardment_bonus','0.2')]);
 assert.throws(()=>check(['land','navy'],[m('modifier','planning_speed','0.2')]));
});

const unlock=(parents=[],exclusive=[])=>({cost:1000,row:1,parents,exclusive});
test('assignable traits preserve threshold groups and reciprocal draft exclusivity',()=>{
 const a={...d,id:'new_a',unlock:unlock([{traits:['old'],needed:1}],['new_b'])};
 const b={...d,id:'new_b',unlock:unlock([{traits:['old','spy_parent'],needed:2}])};
 const source=[...original,{id:'spy_parent',path:'source',types:['land'],kind:'basic_trait',origin:'source'}];
 const raw=unitTraitScript([a,b],source);assert.match(raw,/trait_type = assignable_trait/);assert.match(raw,/any_parent = \{ old \}/);assert.match(raw,/num_parents_needed = 2/);
 assert.match(raw,/mutually_exclusive = new_a/);assert.match(raw,/mutually_exclusive = new_b/);
 assert.throws(()=>validateUnitTraitRefs(['new_a','new_b'],'field_marshal',effectiveUnitTraits(source,[a,b])));
 assert.throws(()=>stageUnitTrait(source,[a,b],'new_b',null));
});
test('reject self, cyclic, wrong scope, missing and impossible parent thresholds',()=>{
 const a={...d,id:'new_a',unlock:unlock([{traits:['new_b'],needed:1}])};
 const b={...d,id:'new_b',unlock:unlock([{traits:['new_a'],needed:1}])};
 assert.throws(()=>validateUnitTraits(original,[a,b]));
 for(const p of [{traits:['new_a'],needed:1},{traits:['old'],needed:2},{traits:['sea'],needed:1},{traits:['missing'],needed:1}])assert.throws(()=>validateUnitTraits(original,[{...a,unlock:unlock([p])}]));
});

const growth={allowedTraits:['old'],prerequisiteTraits:[],combatXp:'desert',minUnitsExclusive:23,xpFactors:[{id:'old',value:'0.5'}],commanderWeight:'2'};
test('growth fields use separate combat and leader trigger scopes and clone references',()=>{
 const draft={...d,growth};const raw=unitTraitScript([draft],original);assert.match(raw,/allowed = \{\n   has_trait = old/);assert.match(raw,/gain_xp = \{ is_fighting_in_terrain = desert \}/);assert.match(raw,/gain_xp_leader = \{ check_variable = \{ num_units > 23 \} \}/);assert.match(raw,/trait_xp_factor = \{\n   old = 0.5/);assert.match(raw,/new_commander_weight = \{ factor = 2 \}/);
 const staged=stageUnitTrait(original,[],draft.id,draft);assert.notEqual(staged[0].growth.xpFactors,draft.growth.xpFactors);
 for(const g of [{...growth,xpFactors:[{id:'missing',value:'0.5'}]},{...growth,commanderWeight:'-1'},{...growth,combatXp:'injected'},{...growth,minUnitsExclusive:1.5},{...growth,allowedTraits:[draft.id]}])assert.throws(()=>validateUnitTraits(original,[{...draft,growth:g}]));
});
test('manual assignable trait defaults to disabled combat XP and prerequisite cycles rejected',()=>{
 const a={...d,id:'new_a',unlock:unlock(),growth:{allowedTraits:[],prerequisiteTraits:['new_b'],xpFactors:[]}};
 const b={...d,id:'new_b',unlock:unlock(),growth:{allowedTraits:[],prerequisiteTraits:['new_a'],xpFactors:[]}};
 assert.throws(()=>validateUnitTraits(original,[a,b]));assert.match(unitTraitScript([{...d,unlock:unlock()}],original),/gain_xp = \{ always = no \}/);
 assert.throws(()=>validateUnitTraits(original,[{...a,growth:{...a.growth,commanderWeight:'1'}}, {...b,growth:undefined}]));
});

test('unit icons validate native TGA and use trait identity without changing script fields',async()=>{
 const {unitTraitIconGfx,traitIconPath}=await import('../src/unit-trait-icons.ts');
 const bytes=new Array(18+64*64*4).fill(0);bytes[2]=2;bytes[12]=64;bytes[14]=64;bytes[16]=32;bytes[17]=8;
 const draft={...d,icon:bytes};validateUnitTraits(original,[draft]);assert.equal(unitTraitScript([draft],original),unitTraitScript([d],original));assert.match(unitTraitIconGfx([draft]),/GFX_trait_custom_land/);assert.equal(traitIconPath(d.id),'gfx/interface/traits/editor_custom_land.tga');
 const staged=stageUnitTrait(original,[],d.id,draft);assert.notEqual(staged[0].icon,bytes);assert.throws(()=>validateUnitTraits(original,[{...draft,icon:bytes.slice(0,-1)}]));assert.throws(()=>unitTraitIconGfx([draft,draft]));
});
test('country trait selects a native numeric strip frame rather than individual sprite',async()=>{
 const {countryTraitScript,validateCountryTraits}=await import('../src/country-trait-create.ts');
 const draft={id:'custom_political',name:'Name',description:'Desc',modifiers:[{key:'political_power_factor',value:'0.1'}],sprite:18};
 assert.match(countryTraitScript([draft]),/sprite = 18/);for(const sprite of [0,19,1.5,'1'])assert.throws(()=>validateCountryTraits([], [{...draft,sprite}]));
});
