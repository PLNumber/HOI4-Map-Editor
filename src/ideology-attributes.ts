import {directNode,editDirect} from './script-document.ts';
import {validModifierValue} from './ideology-modifiers.ts';
export const IDEOLOGY_AI_FLAGS=["ai_communist","ai_democratic","ai_neutral","ai_fascist","can_be_boosted","can_collaborate","can_host_government_in_exile"] as const;
export const IDEOLOGY_TENSION_FIELDS=["war_impact_on_world_tension","faction_impact_on_world_tension"] as const;
export const IDEOLOGY_ATTRIBUTES=[...IDEOLOGY_AI_FLAGS,...IDEOLOGY_TENSION_FIELDS] as const;
export type IdeologyAttribute={key:string;value:string};
export type IdeologyAttributeEdit=IdeologyAttribute&{path:string;original:string;group:string};
export function isIdeologyFlag(key:string):boolean{return IDEOLOGY_AI_FLAGS.some(k=>k===key);}
export function validIdeologyAttribute(key:string,value:string):boolean{
 return isIdeologyFlag(key)?value==='yes'||value==='no':IDEOLOGY_TENSION_FIELDS.some(k=>k===key)&&validModifierValue(value)&&!value.startsWith('-');
}
export function validateIdeologyAttributes(fields:readonly IdeologyAttribute[]):void{
 if(!Array.isArray(fields)||fields.length>IDEOLOGY_ATTRIBUTES.length)throw Error('Invalid ideology attributes');const seen=new Set<string>();
 for(const f of fields){if(!validIdeologyAttribute(f.key,f.value)||seen.has(f.key))throw Error('Invalid or duplicate ideology attribute');seen.add(f.key);}
}
export function ideologyAttributeValue(raw:string,group:string,key:string):string|null{
 if(!/^[A-Za-z0-9_]{1,128}$/.test(group)||!IDEOLOGY_ATTRIBUTES.some(k=>k===key))return null;
 try{const n=directNode(raw,['ideologies',group,key]);if(!n||n.children)return null;const value=raw.slice(n.valueStart,n.valueEnd);return validIdeologyAttribute(key,value)?value:null;}catch{return null;}
}
export function patchIdeologyAttribute(raw:string,group:string,field:IdeologyAttribute):string{
 validateIdeologyAttributes([field]);if(ideologyAttributeValue(raw,group,field.key)===null)throw Error('Existing unique direct ideology attribute required');return editDirect(raw,['ideologies',group,field.key],field.value);
}
export function stageIdeologyAttribute(before:readonly IdeologyAttributeEdit[],edit:IdeologyAttributeEdit):IdeologyAttributeEdit[]{
 if(!/^common\/ideologies\/[^/\\:\x00-\x1f]+\.txt$/i.test(edit.path)||before.some(e=>e.path===edit.path&&e.original!==edit.original))throw Error('Invalid or stale ideology source');
 patchIdeologyAttribute(edit.original,edit.group,edit);
 const next=before.filter(e=>!(e.path===edit.path&&e.group===edit.group&&e.key===edit.key));if(ideologyAttributeValue(edit.original,edit.group,edit.key)!==edit.value)next.push({...edit});if(next.length>2000)throw Error('Too many ideology attribute edits');return next;
}
