import {validModifierValue} from './ideology-modifiers.ts';
import type {UnitTraitType} from './unit-trait-create.ts';
export const UNIT_MODIFIER_BLOCKS=['modifier','non_shared_modifier','field_marshal_modifier','corps_commander_modifier'] as const;
export type UnitModifierBlock=typeof UNIT_MODIFIER_BLOCKS[number];
export type UnitModifier={block:UnitModifierBlock;key:string;value:string};
type Field={block:UnitModifierBlock;key:string;scope:'land'|'navy'|'both'|'marshal'|'corps';integer:boolean};
export const UNIT_MODIFIER_FIELDS:readonly Field[]=[
 {
  "block": "modifier",
  "scope": "land",
  "key": "planning_speed",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "wounded_chance_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "out_of_supply_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "equipment_capture",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "max_dig_in",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "recon_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "army_morale_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "terrain_penalty_reduction",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "winter_attrition_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "army_artillery_attack_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "army_armor_attack_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "army_armor_speed_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "army_infantry_defence_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "acclimatization_cold_climate_gain_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "land",
  "key": "acclimatization_hot_climate_gain_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "naval_retreat_chance",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "naval_damage_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "navy_submarine_attack_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "spotting_chance",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "sortie_efficiency",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "navy_capital_ship_attack_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "critical_receive_chance",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "navy_anti_air_attack_factor",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "both",
  "key": "shore_bombardment_bonus",
  "integer": false
 },
 {
  "block": "modifier",
  "scope": "navy",
  "key": "experience_gain_factor",
  "integer": false
 },
 {
  "block": "non_shared_modifier",
  "scope": "both",
  "key": "promote_cost_factor",
  "integer": false
 },
 {
  "block": "non_shared_modifier",
  "scope": "both",
  "key": "reassignment_duration_factor",
  "integer": false
 },
 {
  "block": "non_shared_modifier",
  "scope": "land",
  "key": "experience_gain_factor",
  "integer": false
 },
 {
  "block": "non_shared_modifier",
  "scope": "land",
  "key": "army_morale_factor",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "supply_consumption_factor",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "org_loss_when_moving",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "max_dig_in_factor",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "planning_speed",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "max_planning",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "defence",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "breakthrough_factor",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "land_reinforce_rate",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "army_morale_factor",
  "integer": false
 },
 {
  "block": "field_marshal_modifier",
  "scope": "marshal",
  "key": "max_army_group_size",
  "integer": true
 },
 {
  "block": "corps_commander_modifier",
  "scope": "corps",
  "key": "max_commander_army_size",
  "integer": true
 }
];
export function unitModifierFits(field:Field,types:readonly UnitTraitType[]):boolean{
 if(!types.length)return false;
 const land=types.every(t=>t==='land'||t==='corps_commander'||t==='field_marshal'),navy=types.every(t=>t==='navy');
 switch(field.scope){case 'both':return types.every(t=>t==='navy'||t==='land'||t==='corps_commander'||t==='field_marshal');case 'land':return land;case 'navy':return navy;case 'marshal':return types.every(t=>t==='field_marshal');case 'corps':return types.every(t=>t==='corps_commander');}
}
export function validateUnitModifiers(types:readonly UnitTraitType[],modifiers:readonly UnitModifier[]):void{
 if(!Array.isArray(modifiers)||modifiers.length>UNIT_MODIFIER_FIELDS.length)throw Error('Invalid unit modifier count');
 const seen=new Set<string>();
 for(const m of modifiers){const f=UNIT_MODIFIER_FIELDS.find(f=>f.block===m.block&&f.key===m.key),id=m.block+'/'+m.key;if(!f||!unitModifierFits(f,types)||seen.has(id)||!validModifierValue(m.value)||f.integer&&!/^-?\d+$/.test(m.value))throw Error('Invalid, duplicate or incompatible unit modifier: '+id);seen.add(id);}
}
export function unitModifierText(types:readonly UnitTraitType[],modifiers:readonly UnitModifier[]):string{
 validateUnitModifiers(types,modifiers);
 return UNIT_MODIFIER_BLOCKS.map(block=>{const rows=modifiers.filter(m=>m.block===block);return rows.length?'  '+block+' = {\n'+rows.map(m=>'   '+m.key+' = '+m.value+'\n').join('')+'  }\n':'';}).join('');
}
