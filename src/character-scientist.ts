import {validateVisibility,visibilityText} from './character-advisor-rules.ts';
import {parseScript} from './script-document.ts';
export type ScientistSkill={specialization:string;level:number};
export type ScientistDraft={skills:ScientistSkill[];traits:string[];visible?:string[]};
export type ScientistCatalog={specializations:string[];traits:string[]};
const validId=(s:string)=>/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(s);
export function scientistDefinitionIds(raws:readonly string[]):string[]{
 const seen=new Map<string,{id:string;count:number}>();
 for(const raw of raws)for(const n of parseScript(raw)){
  if(n.key?.startsWith('@'))continue;
  if(!n.key||!validId(n.key)||n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported scientist catalog definition');
  const key=n.key.toLowerCase(),row=seen.get(key);seen.set(key,{id:n.key,count:(row?.count??0)+1});
 }
 return [...seen.values()].filter(r=>r.count===1).map(r=>r.id).sort();
}
export function validateScientist(d:ScientistDraft|undefined,catalog?:ScientistCatalog):void{
 if(d===undefined)return;
 if(!d||!Array.isArray(d.skills)||!Array.isArray(d.traits)||d.skills.length>32||d.traits.length>16)throw Error('Invalid scientist role');
 validateVisibility(d.visible);const skills=new Set<string>(),traits=new Set<string>();
 for(const s of d.skills){if(!validId(s.specialization)||skills.has(s.specialization.toLowerCase())||!Number.isInteger(s.level)||s.level<1||s.level>10||catalog&&!catalog.specializations.includes(s.specialization))throw Error('Invalid or unknown scientist specialization');skills.add(s.specialization.toLowerCase());}
 for(const t of d.traits){if(!validId(t)||traits.has(t.toLowerCase())||catalog&&!catalog.traits.includes(t))throw Error('Invalid or unknown scientist trait');traits.add(t.toLowerCase());}
}
export function scientistText(d:ScientistDraft|undefined):string{
 validateScientist(d);if(!d)return '';
 return '  scientist = {\n'+(d.traits.length?'   traits = { '+d.traits.join(' ')+' }\n':'')+(d.skills.length?'   skills = {\n'+d.skills.map(s=>'    '+s.specialization+' = '+s.level+'\n').join('')+'   }\n':'') +visibilityText(d.visible,true)+'  }\n';
}
export function cloneScientist(d:ScientistDraft|undefined):ScientistDraft|undefined{return d?{skills:d.skills.map(s=>({...s})),traits:d.traits.slice(),visible:d.visible?.slice()}:undefined;}
