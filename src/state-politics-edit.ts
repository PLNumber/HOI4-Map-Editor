import {directNode,editDirect,parseScript,type ScriptNode} from './script-document.ts';
export type TagSource={path:string;raw:string};
export type PoliticalKey='owner'|'controller'|'add_core_of'|'add_claim_by';
export type PoliticalSlot={key:PoliticalKey;values:string[];issue:string|null};
export type PoliticalChange={key:PoliticalKey;values:string[]};
const keys=['owner','controller','add_core_of','add_claim_by'] as const;
const tagPattern=/^[A-Z0-9]{3}$/;
const history=['state','history'];
const single=(key:PoliticalKey)=>key==='owner'||key==='controller';
export function countryTags(sources:readonly TagSource[],paths:ReadonlySet<string>):string[]{
 const counts=new Map<string,number>(),valid=new Set<string>();
 for(const source of sources){
  if(!source.path.startsWith('common/country_tags/'))continue;
  for(const n of parseScript(source.raw)){
   if(!n.key||!tagPattern.test(n.key))continue;
   counts.set(n.key,(counts.get(n.key)??0)+1);
   const v=source.raw.slice(n.valueStart,n.valueEnd);
   if(n.operator!=='='||n.children||!/^"countries\/[^"\\:\r\n]+"$/.test(v))continue;
   const path='common/'+v.slice(1,-1);
   if(path.split('/').some(p=>!p||p==='.'||p==='..'))continue;
   if(paths.has(path.toLowerCase()))valid.add(n.key);
  }
 }
 return [...valid].filter(k=>counts.get(k)===1).sort();
}
function historyNode(raw:string,id:number):ScriptNode|undefined{
 const n=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!n||n.children||raw.slice(n.valueStart,n.valueEnd)!==String(id))throw Error('State ID mismatch');
 const h=directNode(raw,history);
 if(h&&(!h.children||raw[h.valueStart]!=='{'))throw Error('Expected plain history block');
 return h;
}
function read(raw:string,id:number,key:PoliticalKey):{values:string[];nodes:ScriptNode[]}{
 const h=historyNode(raw,id),nodes=h?.children?.filter(n=>n.key===key)??[];
 if(single(key)&&nodes.length>1)throw Error('Ambiguous repeated directive: '+key);
 const opposite=key==='add_core_of'?'remove_core_of':key==='add_claim_by'?'remove_claim_by':null;
 if(opposite&&h?.children?.some(n=>n.key===opposite))throw Error('Direct removal effects require history editor: '+key);
 const values:string[]=[];
 for(const n of nodes){
  const value=raw.slice(n.valueStart,n.valueEnd);
  if(n.operator!=='='||n.children||!tagPattern.test(value)||values.includes(value))throw Error('Unsupported or repeated directive: '+key);
  values.push(value);
 }
 return {values,nodes};
}
export function politicalSlots(raw:string,id:number):PoliticalSlot[]{
 historyNode(raw,id);
 return keys.map(key=>{try{return {key,values:read(raw,id,key).values,issue:null};}catch(err){return {key,values:[],issue:String(err)};}});
}
export function patchStatePolitics(raw:string,id:number,tags:readonly string[],changes:readonly PoliticalChange[]):string{
 if(!changes.length)return raw;
 historyNode(raw,id);const allowed=new Set(tags.filter(t=>tagPattern.test(t))),seen=new Set<PoliticalKey>();
 let next=raw;
 for(const {key,values} of changes){
  if(!keys.includes(key)||seen.has(key))throw Error('Unsupported or duplicate political edit');seen.add(key);
  const before=read(next,id,key),wanted=new Set(values);
  if(wanted.size!==values.length||values.some(t=>!tagPattern.test(t)||!before.values.includes(t)&&!allowed.has(t)))throw Error('Unknown or repeated country tag');
  if(single(key)){
   if(values.length>1||key==='owner'&&!values.length)throw Error('Owner requires exactly one tag; controller is optional');
   const value=values[0]??null;if(value===(before.values[0]??null))continue;
   if(value===null&&before.nodes.some(n=>next.slice(n.start,n.end).includes('#')))throw Error('Removal would delete an embedded comment');
   if(!historyNode(next,id))next=editDirect(next,history,'{}');
   next=editDirect(next,[...history,key],value);
  }else{
   for(const n of [...before.nodes].reverse()){
    if(wanted.has(next.slice(n.valueStart,n.valueEnd)))continue;
    if(next.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');
    next=next.slice(0,n.start)+next.slice(n.end);
   }
   const added=values.filter(t=>!before.values.includes(t));
   if(added.length){
    if(!historyNode(next,id))next=editDirect(next,history,'{}');
    const at=historyNode(next,id)!.close!,nl=next.includes('\r\n')?'\r\n':'\n';
    next=next.slice(0,at)+nl+added.map(t=>'\t\t'+key+' = '+t).join(nl)+nl+'\t'+next.slice(at);
   }
  }
  const actual=read(next,id,key).values;
  if(actual.length!==wanted.size||actual.some(t=>!wanted.has(t)))throw Error('Political edit did not round-trip');
 }
 return next;
}
