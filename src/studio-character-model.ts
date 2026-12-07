import {matchesStudioSearch} from './studio-search-model.ts';
import {CHARACTER_ROLES,type CharacterRecord,type CharacterRecruitment} from './character-catalog.ts';
export const CHARACTER_FIELD_GROUPS=['basic','portraits','leader','military','advisor','scientist','lifecycle'] as const;
export type CharacterFieldGroup=typeof CHARACTER_FIELD_GROUPS[number];
export function characterFieldGroup(field:string):CharacterFieldGroup{
 if(field.startsWith('role.'))return 'lifecycle';
 if(field.startsWith('portraits.'))return 'portraits';
 if(/^country_leader[.@]/.test(field))return 'leader';
 if(/^advisor[.@]/.test(field))return 'advisor';
 if(/^scientist[.@]/.test(field))return 'scientist';
 if(/^(corps_commander|field_marshal|navy_leader)\./.test(field))return 'military';
 return 'basic';
}
export function recruitmentCountry(path:string):string|undefined{return path.match(/^history\/countries\/([A-Z0-9]{3})(?:[ -][^/]+)?\.txt$/i)?.[1].toUpperCase();}
export function characterRecruitmentRows(refs:readonly CharacterRecruitment[]){return refs.map(ref=>({country:recruitmentCountry(ref.path)??'—',path:ref.path,count:ref.count}));}
export function characterListMatches(r:CharacterRecord,query:string,role:string,origin:string,country:string,refs:readonly CharacterRecruitment[],draftName='',independent=false){
 const kind=r.origin==='source'?'source':independent?'independent':'generated';
 if(origin&&origin!==kind)return false;
 if(country==='none'?refs.length>0:country&& !refs.some(ref=>recruitmentCountry(ref.path)===country))return false;
 if(role&&(role==='none'?CHARACTER_ROLES.some(k=>r.roles[k]>0):!CHARACTER_ROLES.some(k=>k===role&&r.roles[k]>0)))return false;
 return matchesStudioSearch(query,r.id,r.name??'',r.path,draftName);
}

// Include registered countries even without direct recruits; retain unresolved
// history tags as evidence, not guessed affiliations from character IDs.
export function recruitmentCountryOptions(registered:readonly string[],refs:readonly CharacterRecruitment[],name:(tag:string)=>string){
 const counts=new Map<string,number>();for(const ref of refs){const tag=recruitmentCountry(ref.path);if(tag)counts.set(tag,(counts.get(tag)??0)+1);}
 const known=new Set(registered.filter(t=>/^[A-Z0-9]{3}$/.test(t)));
 return [...new Set([...known,...counts.keys()])].sort().map(tag=>({tag,name:name(tag)||tag,count:counts.get(tag)??0,registered:known.has(tag)}));
}
