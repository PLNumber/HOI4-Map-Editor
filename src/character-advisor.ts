import {parseScript} from './script-document.ts';
export const ADVISOR_SLOTS=['political_advisor','theorist','army_chief','navy_chief','air_chief','high_command'] as const;
export type AdvisorSlot=typeof ADVISOR_SLOTS[number];
export const ADVISOR_LEDGERS=['army','navy','air'] as const;
export type AdvisorLedger=typeof ADVISOR_LEDGERS[number];
export type AdvisorDraft={slot:AdvisorSlot;ledger?:AdvisorLedger;cost?:number;canBeFired?:boolean;traits:string[]};
const ident=(s:string)=>/^[A-Za-z0-9_]{1,128}$/.test(s);
export function needsAdvisorLedger(slot:AdvisorSlot):boolean{return slot==='theorist'||slot==='high_command';}
export function advisorToken(id:string,slot:AdvisorSlot):string{
 if(!/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id)||!ADVISOR_SLOTS.includes(slot))throw Error('Invalid advisor identity');
 return 'EDITOR_ADV_'+id+'_'+slot;
}
export function countryLeaderTraitIds(raws:readonly string[],includeAmbiguous=false):string[]{
 const counts=new Map<string,{id:string;n:number}>();
 for(const raw of raws)for(const root of parseScript(raw).filter(n=>n.key==='leader_traits')){
  if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported leader_traits root');
  for(const n of root.children){if(!n.key||!ident(n.key)||n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Unsupported country leader trait definition');
   const k=n.key.toLowerCase(),old=counts.get(k);counts.set(k,{id:n.key,n:(old?.n??0)+1});}
 }
 return [...counts.values()].flatMap(x=>includeAmbiguous?Array.from({length:x.n},()=>x.id):x.n===1?[x.id]:[]).sort((a,b)=>a.localeCompare(b));
}
export function validateAdvisorDrafts(roles:readonly AdvisorDraft[],traitIds?:readonly string[]):void{
 if(!Array.isArray(roles)||roles.length>ADVISOR_SLOTS.length)throw Error('Invalid advisor roles');const slots=new Set<string>(),known=traitIds===undefined?undefined:new Set(traitIds);
 for(const r of roles){if(!ADVISOR_SLOTS.includes(r.slot)||slots.has(r.slot))throw Error('Duplicate or invalid advisor slot');slots.add(r.slot);
  if(needsAdvisorLedger(r.slot)?!ADVISOR_LEDGERS.includes(r.ledger!):r.ledger!==undefined)throw Error('Invalid advisor ledger for slot');
  if(r.cost!==undefined&&(!Number.isInteger(r.cost)||r.cost<0||r.cost>10000))throw Error('Invalid advisor cost');
  if(r.canBeFired!==undefined&&typeof r.canBeFired!=='boolean')throw Error('Invalid advisor dismissal setting');
  if(!Array.isArray(r.traits)||r.traits.length>16||r.traits.some((t:string)=>!ident(t)||known&&!known.has(t))||new Set(r.traits.map((t:string)=>t.toLowerCase())).size!==r.traits.length)throw Error('Invalid, ambiguous or duplicate advisor trait');
 }
}
export function advisorText(id:string,roles:readonly AdvisorDraft[]):string{
 validateAdvisorDrafts(roles);return roles.map(r=>'  advisor = {\n   slot = '+r.slot+'\n   idea_token = '+advisorToken(id,r.slot)+'\n'+(r.ledger?'   ledger = '+r.ledger+'\n':'')+(r.cost!==undefined?'   cost = '+r.cost+'\n':'')+(r.canBeFired!==undefined?'   can_be_fired = '+(r.canBeFired?'yes':'no')+'\n':'')+'   traits = { '+r.traits.join(' ')+' }\n  }\n').join('');
}
