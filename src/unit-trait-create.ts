import {validateTraitIcon} from './unit-trait-icons.ts';
import {cloneUnitGrowth,validateUnitGrowth,unitGrowthText,type UnitTraitGrowth} from './unit-trait-growth.ts';
import {cloneUnitUnlock,validateUnitUnlocks,unitUnlockText,unitExclusions,type UnitTraitUnlock} from './unit-trait-unlock.ts';
import {validateUnitModifiers,unitModifierText,type UnitModifier} from './unit-trait-modifiers.ts';
import {parseScript,type ScriptNode} from './script-document.ts';
import {validCreationName} from './country-create.ts';
import {validModifierValue} from './ideology-modifiers.ts';
import type {MilitaryRole} from './character-military.ts';

export const UNIT_TRAIT_TYPES=['all','land','navy','corps_commander','field_marshal','operative'] as const;
export type UnitTraitType=typeof UNIT_TRAIT_TYPES[number];
export const UNIT_TRAIT_KINDS=['personality_trait','assignable_trait','basic_terrain_trait','assignable_terrain_trait','status_trait','exile','basic_trait'] as const;
export const UNIT_TRAIT_SKILLS=['attack_skill','defense_skill','planning_skill','logistics_skill','maneuvering_skill','coordination_skill'] as const;
export type UnitTraitSkill=typeof UNIT_TRAIT_SKILLS[number];
export type UnitTraitRecord={id:string;path:string;types:UnitTraitType[]|null;kind:string|null;origin:'source'|'draft';exclusive?:string[]};
export type UnitTraitDraft={id:string;name:string;description:string;types:UnitTraitType[];skills:{key:UnitTraitSkill;value:number}[];factors:{key:UnitTraitSkill;value:string}[];modifiers?:UnitModifier[];unlock?:UnitTraitUnlock;growth?:UnitTraitGrowth;icon?:number[]};
export const UNIT_TRAIT_PATH='common/unit_leader/zz_editor_unit_traits.txt';
export const UNIT_TRAIT_LOC_PATH='localisation/english/editor_unit_traits_l_english.yml';
const sourceId=(id:string)=>/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/.test(id);
const plain=(n:ScriptNode,raw:string)=>n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';
const scalar=(n:ScriptNode,raw:string)=>raw.slice(n.valueStart,n.valueEnd);
function validTypes(types:readonly string[]):types is readonly UnitTraitType[]{
 return Array.isArray(types)&&types.length>0&&types.length<=UNIT_TRAIT_TYPES.length&&types.every(t=>UNIT_TRAIT_TYPES.some(x=>x===t))&&new Set(types).size===types.length&&(!types.includes('all')||types.length===1);
}
const abilityFiles=new Set(['00_attack_skills.txt','00_coordination_skills.txt','00_defense_skills.txt','00_logistics_skills.txt','00_maneuvering_skills.txt','00_planning_skills.txt','00_skills.txt']);
// Known skill tables share the folder; an actual trait root takes precedence.
export function parseUnitTraitCatalogFile(path:string,raw:string):UnitTraitRecord[]{
 const roots=parseScript(raw).filter(n=>n.key==='leader_traits');
 if(!roots.length&&abilityFiles.has(path.split('/').pop()!.toLowerCase()))return [];
 return parseUnitTraitRoots(path,raw,roots);
}
export function parseUnitTraitSource(path:string,raw:string):UnitTraitRecord[]{
 return parseUnitTraitRoots(path,raw,parseScript(raw).filter(n=>n.key==='leader_traits'));
}
function parseUnitTraitRoots(path:string,raw:string,roots:ScriptNode[]):UnitTraitRecord[]{
 if(roots.length!==1||!plain(roots[0],raw))throw Error('Expected unique unit leader traits root');
 return roots[0].children!.map(n=>{
  if(!n.key||!sourceId(n.key)||!plain(n,raw))throw Error('Unsupported unit trait definition in '+path);
  const fields=n.children!,matches=fields.filter(f=>f.key==='type'),kinds=fields.filter(f=>f.key==='trait_type');
  let types:UnitTraitType[]|null=null;
  if(matches.length===1&&matches[0].operator==='='){
   const t=matches[0],values=t.children===null?[scalar(t,raw)]:plain(t,raw)&&t.children.every(c=>c.key===null&&c.operator===null&&c.children===null)?t.children.map(c=>scalar(c,raw)):[];
   if(validTypes(values))types=[...values];
  }
  const kind=kinds.length===1&&kinds[0].operator==='='&&kinds[0].children===null?scalar(kinds[0],raw):null;
  return {id:n.key,path,types,kind,origin:'source'};
 });
}
export function unitTraitFits(types:readonly UnitTraitType[]|null,role:MilitaryRole):boolean{
 return !!types&&(types.includes('all')||(role==='navy_leader'?types.includes('navy'):types.includes('land')||types.includes(role)));
}
function skillFits(types:readonly UnitTraitType[],skill:UnitTraitSkill):boolean{
 if(skill==='attack_skill'||skill==='defense_skill')return true;
 const naval=unitTraitFits(types,'navy_leader'),land=unitTraitFits(types,'corps_commander')||unitTraitFits(types,'field_marshal');
 return skill==='maneuvering_skill'||skill==='coordination_skill'?naval:land;
}
export function validateUnitTraits(originals:readonly UnitTraitRecord[],drafts:readonly UnitTraitDraft[],reservedLocalisationKeys:readonly string[]=[]):void{
 if(!Array.isArray(drafts)||drafts.length>200)throw Error('Invalid unit trait count');
 const used=new Set([...originals.flatMap(t=>[t.id,t.id+'_desc']),...reservedLocalisationKeys].map(k=>k.toLowerCase()));
 for(const d of drafts){
  const id=d.id.toLowerCase();
  if(!/^[a-z][a-z0-9_]{0,63}$/.test(d.id)||used.has(id)||used.has(id+'_desc')||!validCreationName(d.name)||!validCreationName(d.description)||!validTypes(d.types)||d.types.some((t:UnitTraitType)=>t==='operative'||t==='all')||!Array.isArray(d.skills)||!Array.isArray(d.factors)||d.skills.length+d.factors.length+(d.modifiers?.length??0)+(d.growth?.xpFactors.length??0)===0||d.skills.length>6||d.factors.length>6)throw Error('Invalid or conflicting unit trait');
  if(d.icon!==undefined)validateTraitIcon(d.id,d.icon);
  validateUnitModifiers(d.types,d.modifiers??[]);
  used.add(id);used.add(id+'_desc');
  const flat=new Set<string>(),factor=new Set<string>();
  for(const s of d.skills){if(!UNIT_TRAIT_SKILLS.includes(s.key)||!skillFits(d.types,s.key)||!Number.isInteger(s.value)||Math.abs(s.value)>100||flat.has(s.key))throw Error('Invalid or duplicate unit trait skill');flat.add(s.key);}
  for(const s of d.factors){if(!UNIT_TRAIT_SKILLS.includes(s.key)||!skillFits(d.types,s.key)||!validModifierValue(s.value)||factor.has(s.key))throw Error('Invalid or duplicate unit trait factor');factor.add(s.key);}
 }
 validateUnitGrowth(originals,drafts);
 validateUnitUnlocks(originals,drafts);
}
export function effectiveUnitTraits(originals:readonly UnitTraitRecord[],drafts:readonly UnitTraitDraft[],reservedLocalisationKeys:readonly string[]=[]):UnitTraitRecord[]{
 validateUnitTraits(originals,drafts,reservedLocalisationKeys);
 const counts=new Map<string,number>();
 for(const t of originals){const id=t.id.toLowerCase();counts.set(id,(counts.get(id)??0)+1);}
 return [...originals.filter(t=>counts.get(t.id.toLowerCase())===1),...drafts.map(d=>({id:d.id,path:UNIT_TRAIT_PATH,types:[...d.types],kind:d.unlock?'assignable_trait':'personality_trait',origin:'draft' as const,exclusive:unitExclusions(d,drafts)}))].sort((a,b)=>a.id.localeCompare(b.id));
}
export function validateUnitTraitRefs(refs:readonly string[],role:MilitaryRole,catalog:readonly UnitTraitRecord[]):void{
 if(!Array.isArray(refs)||refs.length>16||new Set(refs.map(r=>r.toLowerCase())).size!==refs.length)throw Error('Invalid or repeated unit trait reference');
 for(const ref of refs){const matches=catalog.filter(t=>t.id.toLowerCase()===ref.toLowerCase());if(matches.length!==1||matches[0].id!==ref||!unitTraitFits(matches[0].types,role)||matches[0].exclusive?.some(id=>refs.includes(id)))throw Error('Unresolved or incompatible unit trait reference: '+ref);}
}
export function stageUnitTrait(originals:readonly UnitTraitRecord[],before:readonly UnitTraitDraft[],id:string,draft:UnitTraitDraft|null,reservedLocalisationKeys:readonly string[]=[]):UnitTraitDraft[]{
 if(draft&&draft.id!==id)throw Error('Unit trait ID cannot be changed');
 const next=before.filter(d=>d.id!==id);
 if(draft)next.push({...draft,types:[...draft.types],skills:draft.skills.map(s=>({...s})),factors:draft.factors.map(s=>({...s})),modifiers:draft.modifiers?.map(s=>({...s})),unlock:cloneUnitUnlock(draft.unlock),growth:cloneUnitGrowth(draft.growth),icon:draft.icon?.slice()});
 validateUnitTraits(originals,next,reservedLocalisationKeys);return next;
}
export function unitTraitScript(drafts:readonly UnitTraitDraft[],originals:readonly UnitTraitRecord[]=[]):string{
 validateUnitTraits(originals,drafts);
 return 'leader_traits = {\n'+drafts.map(d=>' '+d.id+' = {\n  type = '+(d.types.length===1?d.types[0]:'{ '+d.types.join(' ')+' }')+'\n'+unitUnlockText(d,drafts)+unitGrowthText(d)+d.skills.map(s=>'  '+s.key+' = '+s.value+'\n').join('')+d.factors.map(s=>'  '+s.key+'_factor = '+s.value+'\n').join('')+unitModifierText(d.types,d.modifiers??[])+' }\n').join('')+'}\n';
}
export function unitTraitLocalisation(drafts:readonly UnitTraitDraft[],originals:readonly UnitTraitRecord[]=[]):string{
 validateUnitTraits(originals,drafts);
 return '\uFEFFl_english:\n'+drafts.map(d=>' '+d.id+':0 "'+d.name+'"\n '+d.id+'_desc:0 "'+d.description+'"\n').join('');
}
