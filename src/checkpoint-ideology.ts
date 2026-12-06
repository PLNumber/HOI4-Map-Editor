import {checkpointSummary} from './checkpoint-preview.ts';
import {validateIdeologyDrafts,sourceIdeologyIds,type IdeologyDraft,type IdeologyTypeExtension} from './ideology-create.ts';
import {stageIdeologyColor,type IdeologyColorEdit} from './ideology-color.ts';
import {stageIdeologyLoc,type IdeologyLocEdit} from './ideology-localisation.ts';
import {stageIdeologyRule,type IdeologyRuleEdit} from './ideology-rules.ts';
import {stageIdeologyModifier,type IdeologyModifierEdit} from './ideology-modifiers.ts';
import {stageIdeologyAttribute,type IdeologyAttributeEdit} from './ideology-attributes.ts';
import {validateIdeologyIcons,type IdeologyIconDraft} from './ideology-icons.ts';
import {validateFactionNames,type FactionNameDraft} from './ideology-factions.ts';
export type IdeologyRestorePlan={
 ideologyDrafts:IdeologyDraft[];ideologyColorEdits:IdeologyColorEdit[];ideologyLocEdits:IdeologyLocEdit[];
 ideologyTypeExtensions:IdeologyTypeExtension[];ideologyRuleEdits:IdeologyRuleEdit[];ideologyModifierEdits:IdeologyModifierEdit[];
 ideologyAttributeEdits:IdeologyAttributeEdit[];ideologyIcons:IdeologyIconDraft[];ideologyFactionNames:FactionNameDraft[];
};
const limits={ideologyDrafts:100,ideologyColorEdits:2000,ideologyLocEdits:5000,ideologyTypeExtensions:2000,ideologyRuleEdits:2000,ideologyModifierEdits:2000,ideologyAttributeEdits:2000,ideologyIcons:200,ideologyFactionNames:100} as const;
export function ideologyCheckpoint(raw:string):IdeologyRestorePlan|undefined{
 checkpointSummary(raw);const data=JSON.parse(raw) as Record<string,unknown>;
 const keys=Object.keys(limits) as (keyof IdeologyRestorePlan)[];
 if(!keys.some(k=>(data[k] as unknown[]).length))return undefined;
 for(const [k,v] of Object.entries(data))if(!keys.some(key=>key===k)&&(Array.isArray(v)?v.length>0:v!==null))throw Error('Restore ideologies separately from unrelated edits');
 for(const k of keys){const list=data[k] as unknown[];if(list.length>limits[k]||list.some(v=>!v||typeof v!=='object'||Array.isArray(v)))throw Error('Invalid ideology checkpoint records: '+k);}
 return Object.fromEntries(keys.map(k=>[k,data[k]])) as IdeologyRestorePlan;
}
function replay<T>(items:readonly T[],stage:(before:readonly T[],edit:T)=>T[]):void{
 let current:T[]=[];
 for(const item of items){const next=stage(current,item);if(next.length!==current.length+1)throw Error('Duplicate or unchanged ideology checkpoint edit');current=next;}
}
export function validateIdeologyCheckpoint(plan:IdeologyRestorePlan,originals:ReadonlyMap<string,string>,countries:readonly string[]):ReturnType<typeof sourceIdeologyIds>{
 const source=sourceIdeologyIds([...originals.values()]);
 const registry=validateIdeologyDrafts(source,plan.ideologyDrafts,plan.ideologyTypeExtensions);
 const assertSource=(rows:readonly {path:string;original:string}[])=>{for(const row of rows)if(originals.get(row.path)!==row.original)throw Error('Stale ideology source: '+row.path);};
 assertSource([...plan.ideologyColorEdits,...plan.ideologyTypeExtensions,...plan.ideologyRuleEdits,...plan.ideologyModifierEdits,...plan.ideologyAttributeEdits]);
 for(const d of plan.ideologyFactionNames)if(d.path!==null&&originals.get(d.path)!==d.original)throw Error('Stale faction name source');
 replay(plan.ideologyColorEdits,stageIdeologyColor);replay(plan.ideologyLocEdits,stageIdeologyLoc);
 replay(plan.ideologyRuleEdits,stageIdeologyRule);replay(plan.ideologyModifierEdits,stageIdeologyModifier);replay(plan.ideologyAttributeEdits,stageIdeologyAttribute);
 validateIdeologyIcons(registry,plan.ideologyIcons,countries);validateFactionNames(registry,plan.ideologyFactionNames);
 return source;
}
