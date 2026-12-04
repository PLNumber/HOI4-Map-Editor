import {parseScript,type ScriptNode} from './script-document.ts';
import {ADVISOR_SLOTS,advisorSlotCatalog,type AdvisorSlotRecord} from './character-advisor.ts';

export type IdeaTagSource={path:string;raw:string};
export type AdvisorSlotDraft={id:string;capacity:number};
export type AdvisorCategoryDraft={path:string;category:string;mode:'new'|'extend';ledger?:'civilian'|'invalid';slots:readonly AdvisorSlotDraft[]};
export type AdvisorCategoryPlan={path:string;original:string;modified:string;catalog:AdvisorSlotRecord[]};

const idPattern=/^[A-Za-z][A-Za-z0-9_]{0,63}$/;
const pathPattern=/^common\/idea_tags\/[A-Za-z0-9_.-]+\.txt$/;
const plain=(raw:string,node:ScriptNode)=>node.operator==='='&&node.children!==null&&raw[node.valueStart]==='{'&&node.close!==null;
function scalar(raw:string,n:ScriptNode):string{
 if(n.operator!=='='||n.children!==null)throw Error('Unsupported idea-tag scalar');
 return raw.slice(n.valueStart,n.valueEnd);
}
function key(id:string):string{if(!idPattern.test(id))throw Error('Invalid idea-tag identifier');return id.toLowerCase();}
type Category={source:IdeaTagSource;node:ScriptNode};
function inspect(sources:readonly IdeaTagSource[]){
 const paths=new Set<string>(),categories=new Map<string,Category>(),occupied=new Set<string>(ADVISOR_SLOTS.map(x=>x.toLowerCase()));
 const roots=new Map<string,ScriptNode[]>();
 // Catalog also rejects malformed source and ambiguous group/ledger declarations.
 advisorSlotCatalog(sources.map(s=>s.raw));
 for(const s of sources){
  if(!pathPattern.test(s.path)||paths.has(s.path.toLowerCase()))throw Error('Invalid or duplicate idea-tag source path');
  paths.add(s.path.toLowerCase());
  const rs=parseScript(s.raw).filter(n=>n.key==='idea_categories');
  roots.set(s.path,rs);
  for(const n of parseScript(s.raw)){
   if(n.key!=='idea_categories'&&n.key!=='slot_ledgers')continue;
   if(!plain(s.raw,n))throw Error('Unsupported idea-tag root');
   if(n.key==='slot_ledgers'){
    for(const entry of n.children!){if(!entry.key)throw Error('Unsupported ledger key');occupied.add(key(entry.key));scalar(s.raw,entry);}
    continue;
   }
   for(const g of n.children!){
    if(!g.key||!plain(s.raw,g))throw Error('Unsupported idea category');
    const folded=key(g.key);if(categories.has(folded))throw Error('Ambiguous idea category');
    categories.set(folded,{source:s,node:g});
    // Collect even ambiguous or ordinary slots excluded from the effective catalog.
    for(const slot of g.children!)if(slot.key==='slot'||slot.key==='character_slot')occupied.add(key(scalar(s.raw,slot)));
   }
  }
 }
 return {categories,occupied,roots};
}

// Pure source-preserving plan. Not a native export or a claim about engine GUI layout.
export function planAdvisorCategory(sources:readonly IdeaTagSource[],draft:AdvisorCategoryDraft):AdvisorCategoryPlan{
 const {categories,occupied,roots}=inspect(sources);
 const source=sources.find(s=>s.path===draft.path),cat=key(draft.category);
 if(!source||!pathPattern.test(draft.path))throw Error('Unknown idea-tag source');
 if(!Array.isArray(draft.slots)||draft.slots.length<1||draft.slots.length>32)throw Error('Invalid advisor slot count');
 const seen=new Set<string>();let capacity=0;
 for(const slot of draft.slots){
  const k=key(slot.id);
  if(occupied.has(k)||categories.has(k)||k===cat||seen.has(k))throw Error('Conflicting advisor slot identity');
  if(!Number.isInteger(slot.capacity)||slot.capacity<1||slot.capacity>6)throw Error('Invalid advisor slot capacity');
  seen.add(k);capacity+=slot.capacity;
 }
 if(capacity>32)throw Error('Advisor category capacity exceeds editor limit');
 const nl=source.raw.includes('\r\n')?'\r\n':'\n';
 let at:number,insert:string;
 const lines=draft.slots.flatMap(s=>Array.from({length:s.capacity},()=>'\t\tcharacter_slot = '+s.id));
 if(draft.mode==='new'){
  if(categories.has(cat)||occupied.has(cat)||seen.has(cat))throw Error('Conflicting idea category identity');
  if(draft.ledger!=='civilian'&&draft.ledger!=='invalid')throw Error('Select an explicit supported ledger');
  const rs=roots.get(source.path)!;
  if(rs.length!==1||!plain(source.raw,rs[0]))throw Error('Need a unique existing idea_categories block');
  at=rs[0].close!;
  insert=nl+'\t'+draft.category+' = {'+nl+lines.join(nl)+nl+'\t\tledger = '+draft.ledger+nl+'\t}'+nl;
 }else if(draft.mode==='extend'){
  const existing=categories.get(cat);
  if(!existing||existing.source.path!==source.path||existing.node.key!==draft.category)throw Error('Unknown or ambiguous target category');
  if(draft.ledger!==undefined)throw Error('Existing category ledger is read-only');
  const g=existing.node;
  const ledgers=g.children!.filter(n=>n.key==='ledger');
  if(ledgers.length!==1||!['civilian','invalid'].includes(scalar(source.raw,ledgers[0])))throw Error('Unsupported inherited ledger');
  // Only categories already containing character roles are eligible for extension.
  if(!g.children!.some(n=>n.key==='character_slot'))throw Error('Category has no existing character slots');
  at=g.close!;
  insert=nl+lines.join(nl)+nl+'\t';
 }else throw Error('Unknown category operation');
 const modified=source.raw.slice(0,at)+insert+source.raw.slice(at);
 const catalog=advisorSlotCatalog(sources.map(s=>s.path===source.path?modified:s.raw));
 for(const s of draft.slots){
  const record=catalog.find(x=>x.id===s.id);
  if(!record||record.category!==draft.category||record.capacity!==s.capacity)throw Error('Advisor slot projection failed');
 }
 return {path:source.path,original:source.raw,modified,catalog};
}
