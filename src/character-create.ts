import {validCreationName} from './country-create.ts';
import type {CharacterSource} from './character-catalog.ts';
import {validateCountryLeaderRoles,countryLeaderText,type CountryLeaderDraft,type LeaderIdeologyType} from './character-leader.ts';
import {validateMilitaryDraft,militaryRoleText,type MilitaryDraft} from './character-military.ts';
export type CharacterDraft={id:string;name:string;leaders?:CountryLeaderDraft[];military?:MilitaryDraft};
export const CHARACTER_DRAFT_PATH='common/characters/zz_editor_independent_characters.txt';
export const CHARACTER_LOC_PATH='localisation/english/editor_independent_characters_l_english.yml';
export function validCharacterId(id:string):boolean{return /^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id);}
export function characterNameKey(id:string):string{if(!validCharacterId(id))throw Error('Invalid character ID');return 'EDITOR_CHARACTER_'+id;}
export function validateCharacterDrafts(sourceIds:readonly string[],drafts:readonly CharacterDraft[],types?:readonly LeaderIdeologyType[]):void{
 if(drafts.length>500)throw Error('Too many character drafts');const seen=new Set(sourceIds.map(s=>s.toLowerCase()));
 for(const d of drafts){if(!validCharacterId(d.id)||!validCreationName(d.name)||seen.has(d.id.toLowerCase()))throw Error('Invalid or colliding character ID/name');seen.add(d.id.toLowerCase());validateCountryLeaderRoles(d.leaders??[],types);validateMilitaryDraft(d.military);}
}
export function characterDraftSource(drafts:readonly CharacterDraft[]):CharacterSource{
 validateCharacterDrafts([],drafts);return {path:CHARACTER_DRAFT_PATH,origin:'draft',raw:'characters = {\n'+drafts.map(d=>' '+d.id+' = {\n  name = '+characterNameKey(d.id)+'\n'+countryLeaderText(d.leaders??[])+militaryRoleText(d.military)+' }\n').join('')+'}\n'};
}
export function characterDraftLocalisation(drafts:readonly CharacterDraft[]):string{
 validateCharacterDrafts([],drafts);return '\uFEFFl_english:\n'+drafts.map(d=>' '+characterNameKey(d.id)+':0 "'+d.name+'"\n').join('');
}
export function stageCharacterDraft(sourceIds:readonly string[],before:readonly CharacterDraft[],id:string,draft:CharacterDraft|null,types?:readonly LeaderIdeologyType[]):CharacterDraft[]{
 if(!validCharacterId(id)||draft&&draft.id!==id)throw Error('Character ID cannot be changed');const next=before.filter(d=>d.id!==id);if(draft)next.push({...draft,leaders:draft.leaders?.map(r=>({...r})),military:draft.military?{...draft.military}:undefined});validateCharacterDrafts(sourceIds,next,types);return next;
}
