import {conditionGroup,validateVisibility,validateAdvisorRules,groupText} from './character-advisor-rules.ts';
export const CONDITION_KEYS=['always','has_country_flag','not_country_flag','has_global_flag','not_global_flag','has_completed_focus','not_completed_focus'] as const;
export const EFFECT_KEYS=['set_character_flag','clr_character_flag','set_country_flag','clr_country_flag','set_global_flag','clr_global_flag'] as const;
export const scriptLines=(text:string)=>text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
export function buildConditionRow(leaves:readonly {key:string;value:string}[],or:boolean){if(!leaves.length||(!or&&leaves.length!==1))throw Error('Select one condition or an OR group');const row=(or?'any: ':'')+leaves.map(x=>x.key+' '+x.value.trim()).join(' | ');conditionGroup(row);return row;}
export function appendCondition(text:string,row:string){const rows=[...scriptLines(text),row];validateVisibility(rows);return rows.join('\n');}
export function appendLifecycleEffect(text:string,key:string,value:string){const rows=[...scriptLines(text),key+' '+value.trim()];validateAdvisorRules({visible:[],available:[],onAdd:rows});return rows.join('\n');}
export function conditionPreview(text:string,owner=false){const rows=scriptLines(text);validateVisibility(rows);return rows.length?(owner?'owner = {\n'+rows.map(x=>'  '+groupText(x)).join('\n')+'\n}':rows.map(groupText).join('\n')):'';}
