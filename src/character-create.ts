import {conditionFocusIds} from './character-advisor-rules.ts';
import {cloneAdvisorRules} from './character-advisor-rules.ts';
import {cloneScientist,scientistText,validateScientist,type ScientistDraft,type ScientistCatalog} from './character-scientist.ts';
import {characterPortraitText,validateCharacterPortraits,type CharacterPortrait} from './character-portraits.ts';
import {validateCharacterRuntime,type CharacterRuntime} from './character-runtime.ts';
import type {UnitTraitRecord} from './unit-trait-create.ts';
import {validCreationName} from './country-create.ts';
import type {CharacterSource} from './character-catalog.ts';
import {validateCountryLeaderRoles,countryLeaderText,type CountryLeaderDraft,type LeaderIdeologyType} from './character-leader.ts';
import {validateMilitaryDraft,militaryRoleText,type MilitaryDraft} from './character-military.ts';
import {validateAdvisorDrafts,advisorText,advisorToken,type AdvisorDraft,type AdvisorSlotRecord} from './character-advisor.ts';
export type CharacterDraft={id:string;name:string;leaders?:CountryLeaderDraft[];military?:MilitaryDraft;advisors?:AdvisorDraft[];runtime?:CharacterRuntime;portraits?:CharacterPortrait[];scientist?:ScientistDraft};
export const CHARACTER_DRAFT_PATH='common/characters/zz_editor_independent_characters.txt';
export const CHARACTER_LOC_PATH='localisation/english/editor_independent_characters_l_english.yml';
export function validCharacterId(id:string):boolean{return /^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id);}
export function characterNameKey(id:string):string{if(!validCharacterId(id))throw Error('Invalid character ID');return 'EDITOR_CHARACTER_'+id;}
export function validateCharacterDrafts(sourceIds:readonly string[],drafts:readonly CharacterDraft[],types?:readonly LeaderIdeologyType[],traitIds?:readonly string[],unitTraits?:readonly UnitTraitRecord[],advisorSlots?:readonly AdvisorSlotRecord[],scientistCatalog?:ScientistCatalog,focusIds?:readonly string[]):void{
 if(drafts.length>500)throw Error('Too many character drafts');const seen=new Set(sourceIds.map(s=>s.toLowerCase()));const tokens=new Set<string>();let portraitBytes=0;
 for(const d of drafts){if(!validCharacterId(d.id)||!validCreationName(d.name)||seen.has(d.id.toLowerCase()))throw Error('Invalid or colliding character ID/name');seen.add(d.id.toLowerCase());validateScientist(d.scientist,scientistCatalog);if(focusIds){const known=new Set(focusIds);for(const id of [...conditionFocusIds(d.military?.visible),...conditionFocusIds(d.scientist?.visible),...(d.advisors??[]).flatMap(a=>[...conditionFocusIds(a.rules?.visible),...conditionFocusIds(a.rules?.available)])])if(!known.has(id))throw Error('Unknown or ambiguous national focus: '+id);}validateCharacterRuntime(d.id,d.runtime);validateCharacterPortraits(d.id,d.portraits??[]);portraitBytes+=(d.portraits??[]).reduce((n,p)=>n+p.bytes.length,0);if(portraitBytes>16*1024*1024)throw Error('Portrait payload exceeds 16 MiB');validateCountryLeaderRoles(d.leaders??[],types,traitIds);validateMilitaryDraft(d.military,unitTraits);validateAdvisorDrafts(d.advisors??[],traitIds,advisorSlots);for(const a of d.advisors??[]){const key=advisorToken(d.id,a.slot).toLowerCase();if(tokens.has(key))throw Error('Duplicate advisor token');tokens.add(key);}}
 for(const key of tokens)if(seen.has(key))throw Error('Advisor token collides with character identity');
}
export function characterDraftSource(drafts:readonly CharacterDraft[]):CharacterSource{
 validateCharacterDrafts([],drafts);return {path:CHARACTER_DRAFT_PATH,origin:'draft',raw:'characters = {\n'+drafts.map(d=>' '+d.id+' = {\n  name = '+characterNameKey(d.id)+'\n'+characterPortraitText(d.id,d.portraits??[])+countryLeaderText(d.leaders??[])+militaryRoleText(d.military) +advisorText(d.id,d.advisors??[])+scientistText(d.scientist)+' }\n').join('')+'}\n'};
}
export function characterDraftLocalisation(drafts:readonly CharacterDraft[]):string{
 validateCharacterDrafts([],drafts);return '\uFEFFl_english:\n'+drafts.map(d=>' '+characterNameKey(d.id)+':0 "'+d.name+'"\n'+(d.advisors??[]).map(a=>' '+advisorToken(d.id,a.slot)+':0 "'+d.name+'"\n').join('')).join('');
}
export function cloneCharacterDraft(d:CharacterDraft):CharacterDraft{
 return {...d,scientist:cloneScientist(d.scientist),portraits:d.portraits?.map(p=>({...p,bytes:p.bytes.slice()})),runtime:d.runtime?{...d.runtime}:undefined,leaders:d.leaders?.map(r=>({...r,traits:r.traits?.slice()})),military:d.military?{...d.military,traits:d.military.traits?.slice(),visible:d.military.visible?.slice()}:undefined,advisors:d.advisors?.map(a=>({...a,traits:[...a.traits],rules:cloneAdvisorRules(a.rules)}))};
}
export function stageCharacterDraft(sourceIds:readonly string[],before:readonly CharacterDraft[],id:string,draft:CharacterDraft|null,types?:readonly LeaderIdeologyType[],traitIds?:readonly string[],unitTraits?:readonly UnitTraitRecord[],advisorSlots?:readonly AdvisorSlotRecord[],scientistCatalog?:ScientistCatalog,focusIds?:readonly string[]):CharacterDraft[]{
 if(!validCharacterId(id)||draft&&draft.id!==id)throw Error('Character ID cannot be changed');const next=before.filter(d=>d.id!==id);if(draft)next.push(cloneCharacterDraft(draft));validateCharacterDrafts(sourceIds,next,types,traitIds,unitTraits,advisorSlots,scientistCatalog,focusIds);return next;
}
