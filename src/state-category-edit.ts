import {directNode,editDirect} from './script-document.ts';
export type CategoryDefinition={key:string;path:string;raw:string};
export type StateCategory={key:string;slots:number|null};
export type PropertyKey='state_category'|'buildings_max_level_factor'|'impassable';
export type PropertySlot={key:PropertyKey;value:string|null;issue:string|null};
export type PropertyChange={key:PropertyKey;value:string|null};
const keys=['state_category','buildings_max_level_factor','impassable'] as const;
const identifier=(v:string)=>/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(v);
const factor=(v:string)=>v.length<=24&&/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v))&&Number(v)<=2147483647;
function scalar(raw:string,path:readonly string[]):string|null{
 const n=directNode(raw,path);if(!n)return null;
 if(n.children)throw Error('Expected scalar: '+path.join('/'));
 return raw.slice(n.valueStart,n.valueEnd);
}
export function stateCategories(definitions:readonly CategoryDefinition[]):StateCategory[]{
 const grouped=new Map<string,CategoryDefinition[]>();
 for(const d of definitions){if(!identifier(d.key)||!d.path.startsWith('common/state_category/'))continue;const g=grouped.get(d.key)??[];g.push(d);grouped.set(d.key,g);}
 const out:StateCategory[]=[];
 for(const [key,g] of grouped){if(g.length!==1)continue;
  try{const raw=g[0].raw,n=directNode(raw,[key]);if(!n?.children||raw[n.valueStart]!=='{')continue;
   const v=scalar(raw,[key,'local_building_slots']);const slots=v!==null&&/^\d{1,10}$/.test(v)&&Number(v)<=2147483647?Number(v):null;
   out.push({key,slots});
  }catch{/* unsupported definition is not an editable target */}
 }
 return out.sort((a,b)=>a.key.localeCompare(b.key));
}
function checkId(raw:string,id:number){if(!Number.isSafeInteger(id)||id<=0||scalar(raw,['state','id'])!==String(id))throw Error('State ID mismatch');}
function read(raw:string,key:PropertyKey):string|null{
 const v=scalar(raw,['state',key]);if(v!==null&&!(key==='state_category'?identifier(v):key==='impassable'?v==='yes'||v==='no':factor(v)))throw Error('Unsupported existing value: '+key);return v;
}
export function propertySlots(raw:string,id:number):PropertySlot[]{checkId(raw,id);return keys.map(key=>{try{return {key,value:read(raw,key),issue:null};}catch(e){return {key,value:null,issue:String(e)};}});}
export function patchStateProperties(raw:string,id:number,definitions:readonly CategoryDefinition[],changes:readonly PropertyChange[]):string{
 if(!changes.length)return raw;
 checkId(raw,id);const allowed=new Set(stateCategories(definitions).map(d=>d.key)),seen=new Set<PropertyKey>();let next=raw;
 for(const {key,value} of changes){
  if(!keys.includes(key)||seen.has(key))throw Error('Unsupported or duplicate property');seen.add(key);
  const before=read(next,key);if(before===value)continue;
  if(key==='state_category'){if(value===null||!allowed.has(value))throw Error('Select a uniquely defined state category');}
  else if(value===null){const n=directNode(next,['state',key])!;if(next.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');}
  else if(key==='impassable'?value!=='yes'&&value!=='no':!factor(value))throw Error('Invalid state property value: '+key);
  next=editDirect(next,['state',key],value);checkId(next,id);if(read(next,key)!==value)throw Error('Property edit did not round-trip');
 }
 return next;
}
