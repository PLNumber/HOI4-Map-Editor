import {unitTraitFits,type UnitTraitDraft,type UnitTraitRecord} from './unit-trait-create.ts';
import {validModifierValue} from './ideology-modifiers.ts';
export const COMBAT_XP_MODES=['never','desert','marsh','mountain','hills','jungle','forest','urban','amphibious'] as const;
export type CombatXpMode=typeof COMBAT_XP_MODES[number];
export type UnitTraitGrowth={allowedTraits:string[];prerequisiteTraits:string[];combatXp?:CombatXpMode;minUnitsExclusive?:number;xpFactors:{id:string;value:string}[];commanderWeight?:string};
const roles=['corps_commander','field_marshal','navy_leader'] as const;
const idValid=(s:string)=>typeof s==='string'&&/^[A-Za-z0-9_]{1,128}$/.test(s);
export function cloneUnitGrowth(g:UnitTraitGrowth|undefined):UnitTraitGrowth|undefined{return g?{...g,allowedTraits:[...g.allowedTraits],prerequisiteTraits:[...g.prerequisiteTraits],xpFactors:g.xpFactors.map(f=>({...f}))}:undefined;}
export function validateUnitGrowth(originals:readonly UnitTraitRecord[],drafts:readonly UnitTraitDraft[]):void{
 const rows=[...originals,...drafts.map(d=>({id:d.id,types:d.types}))];
 for(const d of drafts){
  const g=d.growth;if(g===undefined)continue;
  if(!g||!Array.isArray(g.allowedTraits)||!Array.isArray(g.prerequisiteTraits)||!Array.isArray(g.xpFactors)||g.allowedTraits.length>16||g.prerequisiteTraits.length>16||g.xpFactors.length>16||!d.unlock&&g.prerequisiteTraits.length||d.unlock&&g.commanderWeight!==undefined)throw Error('Invalid trait growth settings');
  const land=d.types.every(t=>t==='land'||t==='corps_commander'||t==='field_marshal');
  if(g.combatXp!==undefined&&(!COMBAT_XP_MODES.includes(g.combatXp)||g.combatXp!=='never'&&!land))throw Error('Incompatible combat experience condition');
  if(g.minUnitsExclusive!==undefined&&(!land||!Number.isInteger(g.minUnitsExclusive)||g.minUnitsExclusive<0||g.minUnitsExclusive>10000))throw Error('Invalid leader unit threshold');
  if(g.commanderWeight!==undefined&&(!validModifierValue(g.commanderWeight)||Number(g.commanderWeight)<0))throw Error('Invalid commander weight');
  const check=(ids:readonly string[])=>{const seen=new Set<string>();for(const id of ids){if(!idValid(id)||id===d.id||seen.has(id.toLowerCase()))throw Error('Invalid or duplicate growth trait reference: '+id);seen.add(id.toLowerCase());const matches=rows.filter(r=>r.id.toLowerCase()===id.toLowerCase());if(matches.length!==1||matches[0].id!==id||!roles.every(r=>!unitTraitFits(d.types,r)||unitTraitFits(matches[0].types,r)))throw Error('Unknown or incompatible growth trait: '+id);}};
  check(g.allowedTraits);check(g.prerequisiteTraits);check(g.xpFactors.map(f=>f.id));
  for(const f of g.xpFactors)if(!validModifierValue(f.value))throw Error('Invalid trait experience factor');
  if(g.prerequisiteTraits.some(id=>d.unlock?.exclusive.includes(id)||drafts.some(t=>t.id===id&&t.unlock?.exclusive.includes(d.id))))throw Error('Prerequisite is mutually exclusive');
 }
}
export function unitGrowthText(d:UnitTraitDraft):string{
 const g=d.growth;let text='';
 const has=(key:string,ids:readonly string[])=>ids.length?'  '+key+' = {\n'+ids.map(id=>'   has_trait = '+id+'\n').join('')+'  }\n':'';
 if(g){text+=has('allowed',g.allowedTraits)+has('prerequisites',g.prerequisiteTraits);}
 const mode=g?.combatXp??(d.unlock&&g?.minUnitsExclusive===undefined?'never':undefined);
 if(mode)text+='  gain_xp = { '+(mode==='never'?'always = no':mode==='amphibious'?'is_amphibious_invasion = yes':'is_fighting_in_terrain = '+mode)+' }\n';
 if(g?.minUnitsExclusive!==undefined)text+='  gain_xp_leader = { check_variable = { num_units > '+g.minUnitsExclusive+' } }\n';
 if(g?.xpFactors.length)text+='  trait_xp_factor = {\n'+g.xpFactors.map(f=>'   '+f.id+' = '+f.value+'\n').join('')+'  }\n';
 return text;
}
