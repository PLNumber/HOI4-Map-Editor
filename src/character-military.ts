import {validateVisibility,visibilityText} from './character-advisor-rules.ts';
import {validateUnitTraitRefs,type UnitTraitRecord} from './unit-trait-create.ts';
export const MILITARY_ROLES=['corps_commander','field_marshal','navy_leader'] as const;
export type MilitaryRole=typeof MILITARY_ROLES[number];
export const COMMON_SKILLS=['skill','attack_skill','defense_skill'] as const;
export const LAND_SKILLS=['planning_skill','logistics_skill'] as const;
export const NAVAL_SKILLS=['maneuvering_skill','coordination_skill'] as const;
export type MilitarySkill=typeof COMMON_SKILLS[number]|typeof LAND_SKILLS[number]|typeof NAVAL_SKILLS[number];
export type MilitaryDraft={role:MilitaryRole;traits?:string[];visible?:string[];skill:number;attack_skill:number;defense_skill:number}&({role:'corps_commander'|'field_marshal';planning_skill:number;logistics_skill:number; maneuvering_skill?:never;coordination_skill?:never}|{role:'navy_leader';maneuvering_skill:number;coordination_skill:number;planning_skill?:never;logistics_skill?:never});
export function militarySkillKeys(role:MilitaryRole):readonly MilitarySkill[]{return [...COMMON_SKILLS,...(role==='navy_leader'?NAVAL_SKILLS:LAND_SKILLS)];}
export function validateMilitaryDraft(d:MilitaryDraft|undefined,catalog?:readonly UnitTraitRecord[]):void{
 if(d===undefined)return;
 if(!d||!MILITARY_ROLES.includes(d.role))throw Error('Invalid military role');
 validateVisibility(d.visible);const keys=militarySkillKeys(d.role);
 const refs=d.traits??[];if(!Array.isArray(refs)||refs.length>16||refs.some((id:string)=>typeof id!=='string'||!/^[A-Za-z0-9_]{1,128}$/.test(id))||new Set(refs.map((id:string)=>id.toLowerCase())).size!==refs.length)throw Error('Invalid unit trait references');if(catalog!==undefined)validateUnitTraitRefs(refs,d.role,catalog);
 if(Object.keys(d).some(k=>k!=='role'&&k!=='traits'&&k!=='visible'&&!keys.some(x=>x===k)))throw Error('Unexpected military skill for role');
 for(const key of keys){const v=d[key];if(typeof v!=='number'||!Number.isInteger(v)||v<1||v>10)throw Error('Military skill must be an integer from 1 to 10');}
}
export function militaryRoleText(d:MilitaryDraft|undefined):string{
 validateMilitaryDraft(d);if(!d)return '';
 return '  '+d.role+' = {\n'+militarySkillKeys(d.role).map(k=>'   '+k+' = '+d[k]+'\n').join('')+(d.traits?.length?'   traits = { '+d.traits.join(' ')+' }\n':'') +visibilityText(d.visible)+'  }\n';
}
