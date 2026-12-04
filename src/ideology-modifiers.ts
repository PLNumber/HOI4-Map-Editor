import {directNode,editDirect} from './script-document.ts';
export const IDEOLOGY_MODIFIERS=["generate_wargoal_tension","join_faction_tension","lend_lease_tension","send_volunteers_tension","guarantee_tension","civilian_intel_to_others","army_intel_to_others","navy_intel_to_others","airforce_intel_to_others","take_states_cost_factor","annex_cost_factor","puppet_cost_factor","embargo_cost_factor","embargo_threshold_factor"] as const;
export type IdeologyModifier={key:string;value:string};
export type IdeologyModifierEdit=IdeologyModifier&{path:string;original:string;group:string};
export function validModifierValue(value:string):boolean{return typeof value==='string'&&/^-?(?:\d{1,5}(?:\.\d{1,6})?|\.\d{1,6})$/.test(value)&&Math.abs(Number(value))<=10000;}
export function validateIdeologyModifiers(modifiers:readonly IdeologyModifier[]):void{
 if(!Array.isArray(modifiers)||modifiers.length>IDEOLOGY_MODIFIERS.length)throw Error('Invalid ideology modifiers');
 const seen=new Set<string>();for(const m of modifiers){if(!IDEOLOGY_MODIFIERS.some(k=>k===m.key)||!validModifierValue(m.value)||seen.has(m.key))throw Error('Invalid or duplicate ideology modifier');seen.add(m.key);}
}
export function ideologyModifierValue(raw:string,group:string,key:string):string|null{
 if(!/^[A-Za-z0-9_]{1,128}$/.test(group)||!IDEOLOGY_MODIFIERS.some(k=>k===key))return null;
 try{const n=directNode(raw,['ideologies',group,'modifiers',key]);if(!n||n.children)return null;const value=raw.slice(n.valueStart,n.valueEnd);return validModifierValue(value)?value:null;}catch{return null;}
}
export function patchIdeologyModifier(raw:string,group:string,m:IdeologyModifier):string{
 validateIdeologyModifiers([m]);if(ideologyModifierValue(raw,group,m.key)===null)throw Error('Existing unique numeric modifier required');return editDirect(raw,['ideologies',group,'modifiers',m.key],m.value);
}
export function stageIdeologyModifier(before:readonly IdeologyModifierEdit[],edit:IdeologyModifierEdit):IdeologyModifierEdit[]{
 if(!/^common\/ideologies\/[^/\\:\x00-\x1f]+\.txt$/i.test(edit.path)||before.some(e=>e.path===edit.path&&e.original!==edit.original))throw Error('Invalid or stale ideology source');
 patchIdeologyModifier(edit.original,edit.group,edit);
 const next=before.filter(e=>!(e.path===edit.path&&e.group===edit.group&&e.key===edit.key));if(ideologyModifierValue(edit.original,edit.group,edit.key)!==edit.value)next.push({...edit});if(next.length>2000)throw Error('Too many ideology modifier edits');return next;
}
