import {directNode,editDirect} from './script-document.ts';
export const IDEOLOGY_RULES=["can_force_government","can_puppet","can_join_factions","can_create_factions","can_send_volunteers","can_guarantee_other_ideologies","can_access_market","can_create_collaboration_government","can_declare_war_on_same_ideology","can_lower_tension","can_only_justify_war_on_threat_country"] as const;
export type IdeologyRule={key:string;value:'yes'|'no'};
export type IdeologyRuleEdit=IdeologyRule&{path:string;original:string;group:string};
export function validateIdeologyRules(rules:readonly IdeologyRule[]):void{
 if(!Array.isArray(rules)||rules.length>IDEOLOGY_RULES.length)throw Error('Invalid ideology rules');
 const seen=new Set<string>();for(const rule of rules){if(!IDEOLOGY_RULES.some(k=>k===rule.key)||!['yes','no'].includes(rule.value)||seen.has(rule.key))throw Error('Invalid or duplicate ideology rule');seen.add(rule.key);}
}
export function ideologyRuleValue(raw:string,group:string,key:string):'yes'|'no'|null{
 if(!/^[A-Za-z0-9_]{1,128}$/.test(group)||!IDEOLOGY_RULES.some(k=>k===key))return null;
 try{const n=directNode(raw,['ideologies',group,'rules',key]);if(!n||n.children)return null;const value=raw.slice(n.valueStart,n.valueEnd);return value==='yes'||value==='no'?value:null;}catch{return null;}
}
export function patchIdeologyRule(raw:string,group:string,rule:IdeologyRule):string{
 validateIdeologyRules([rule]);if(ideologyRuleValue(raw,group,rule.key)===null)throw Error('Existing unique direct rule required');return editDirect(raw,['ideologies',group,'rules',rule.key],rule.value);
}
export function stageIdeologyRule(before:readonly IdeologyRuleEdit[],edit:IdeologyRuleEdit):IdeologyRuleEdit[]{
 if(!/^common\/ideologies\/[^/\\:\x00-\x1f]+\.txt$/i.test(edit.path)||before.some(e=>e.path===edit.path&&e.original!==edit.original))throw Error('Invalid or stale ideology source');
 patchIdeologyRule(edit.original,edit.group,edit);
 const next=before.filter(e=>!(e.path===edit.path&&e.group===edit.group&&e.key===edit.key));if(ideologyRuleValue(edit.original,edit.group,edit.key)!==edit.value)next.push({...edit});if(next.length>2000)throw Error('Too many ideology rule edits');return next;
}
