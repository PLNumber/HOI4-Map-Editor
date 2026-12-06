import {advisorRulesText,validateAdvisorRules,type AdvisorRules} from './character-advisor-rules.ts';
import {parseScript} from './script-document.ts';
export const ADVISOR_SLOTS=['political_advisor','theorist','army_chief','navy_chief','air_chief','high_command'] as const;
export type AdvisorSlot=string;
export type AdvisorSlotRecord={id:string;category:string;requiresLedger:boolean;capacity:number};
export const ADVISOR_LEDGERS=['army','navy','air'] as const;
export type AdvisorLedger=typeof ADVISOR_LEDGERS[number];
export type AdvisorDraft={slot:AdvisorSlot;ledger?:AdvisorLedger;cost?:number;canBeFired?:boolean;traits:string[];rules?:AdvisorRules};
const ident=(s:string)=>/^[A-Za-z0-9_][A-Za-z0-9_-]{0,127}$/.test(s);
export function needsAdvisorLedger(slot:AdvisorSlot,catalog?:readonly AdvisorSlotRecord[]):boolean{return slot==='theorist'||slot==='high_command'||catalog?.find(s=>s.id===slot)?.requiresLedger===true;}
const slotId=(s:string)=>/^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(s);
// Repeated declarations inside one category describe capacity, not duplicate identities.
export function advisorSlotCatalog(raws:readonly string[]):AdvisorSlotRecord[]{
 const groups=new Set<string>(),ledgers=new Map<string,string>(),entries=new Map<string,{id:string;category:string;capacity:number;ledger:string}[]>(),ordinary=new Set<string>();
 const scalar=(raw:string,n:ReturnType<typeof parseScript>[number])=>{if(n.operator!=='='||n.children)throw Error('Unsupported idea-tag scalar');return raw.slice(n.valueStart,n.valueEnd);};
 for(const raw of raws)for(const root of parseScript(raw)){
  if(root.key!=='idea_categories'&&root.key!=='slot_ledgers')continue;
  if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported idea-tag root');
  if(root.key==='slot_ledgers'){for(const n of root.children){if(!n.key||!slotId(n.key)||ledgers.has(n.key.toLowerCase()))throw Error('Ambiguous slot ledger');ledgers.set(n.key.toLowerCase(),scalar(raw,n));}continue;}
  for(const group of root.children){
   if(!group.key||!slotId(group.key)||groups.has(group.key.toLowerCase())||group.operator!=='='||!group.children||raw[group.valueStart]!=='{')throw Error('Ambiguous idea category');groups.add(group.key.toLowerCase());
   const ledger=group.children.filter(n=>n.key==='ledger');const inherited=ledger.length===1&&!ledger[0].children?scalar(raw,ledger[0]):'';
   const local=new Map<string,{id:string;category:string;capacity:number;ledger:string}>();
   for(const n of group.children){if(n.key!=='character_slot'&&n.key!=='slot')continue;const id=scalar(raw,n);if(!slotId(id))throw Error('Unsupported idea slot ID');const folded=id.toLowerCase();if(n.key==='slot'){ordinary.add(folded);continue;}const old=local.get(folded);if(old&&old.id!==id)throw Error('Ambiguous character slot spelling');local.set(folded,{id,category:group.key,capacity:(old?.capacity??0)+1,ledger:inherited});}
   for(const [key,row] of local){const list=entries.get(key)??[];list.push(row);entries.set(key,list);}
  }
 }
 return [...entries].filter(([key,rows])=>rows.length===1&&!ordinary.has(key)).map(([key,[r]])=>({id:r.id,category:r.category,capacity:r.capacity,requiresLedger:(ledgers.get(key)??r.ledger)==='invalid'||needsAdvisorLedger(r.id)})).sort((a,b)=>a.id.localeCompare(b.id));
}
export function advisorToken(id:string,slot:AdvisorSlot):string{
 if(!/^[A-Za-z][A-Za-z0-9_]{0,95}$/.test(id)||!slotId(slot)||('EDITOR_ADV_'+id+'_'+slot).length>128)throw Error('Invalid advisor identity');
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
export function validateAdvisorDrafts(roles:readonly AdvisorDraft[],traitIds?:readonly string[],catalog?:readonly AdvisorSlotRecord[]):void{
 if(!Array.isArray(roles)||roles.length>32)throw Error('Invalid advisor roles');const slots=new Set<string>(),known=traitIds===undefined?undefined:new Set(traitIds);
 for(const r of roles){validateAdvisorRules(r.rules);if(!slotId(r.slot)||slots.has(r.slot.toLowerCase())||catalog&&!catalog.some(s=>s.id===r.slot))throw Error('Duplicate or invalid advisor slot');slots.add(r.slot.toLowerCase());
  if(needsAdvisorLedger(r.slot,catalog)?!ADVISOR_LEDGERS.includes(r.ledger!):r.ledger!==undefined&&(!ADVISOR_LEDGERS.includes(r.ledger)||catalog!==undefined||ADVISOR_SLOTS.some(s=>s===r.slot)))throw Error('Invalid advisor ledger for slot');
  if(r.cost!==undefined&&(!Number.isInteger(r.cost)||r.cost<0||r.cost>10000))throw Error('Invalid advisor cost');
  if(r.canBeFired!==undefined&&typeof r.canBeFired!=='boolean')throw Error('Invalid advisor dismissal setting');
  if(!Array.isArray(r.traits)||r.traits.length>16||r.traits.some((t:string)=>!ident(t)||known&&!known.has(t))||new Set(r.traits.map((t:string)=>t.toLowerCase())).size!==r.traits.length)throw Error('Invalid, ambiguous or duplicate advisor trait');
 }
}
export function advisorText(id:string,roles:readonly AdvisorDraft[]):string{
 validateAdvisorDrafts(roles);return roles.map(r=>'  advisor = {\n   slot = '+r.slot+'\n   idea_token = '+advisorToken(id,r.slot)+'\n'+(r.ledger?'   ledger = '+r.ledger+'\n':'')+(r.cost!==undefined?'   cost = '+r.cost+'\n':'')+(r.canBeFired!==undefined?'   can_be_fired = '+(r.canBeFired?'yes':'no')+'\n':'')+'   traits = { '+r.traits.join(' ')+' }\n'+advisorRulesText(r.rules)+'  }\n').join('');
}
