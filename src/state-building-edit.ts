import {directNode, editDirect} from './script-document.ts';
export type BuildingDefinition={key:string;path:string;raw:string};
export type StateBuilding={key:string;max:number;shared:boolean};
export type BuildingSlot=StateBuilding&{value:string|null;issue:string|null};
export type BuildingChange={key:string;value:string|null};
const MAX=2147483647;
const safeKey=(s:string)=>/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(s);
const integer=(s:string)=>/^\d{1,10}$/.test(s)&&Number(s)<=MAX;
const historyPath=['state','history'];
const buildingsPath=[...historyPath,'buildings'];
function scalar(raw:string,path:readonly string[]):string|null{
 const n=directNode(raw,path);
 if(!n)return null;
 if(n.children)throw Error('Expected scalar: '+path.join('/'));
 return raw.slice(n.valueStart,n.valueEnd);
}
// Only uniquely defined buildings with explicit, plain state-level caps.
// A province_max declaration takes precedence over state_max for scope.
export function stateBuildingCatalog(definitions:readonly BuildingDefinition[]):StateBuilding[]{
 const grouped=new Map<string,BuildingDefinition[]>();
 for(const d of definitions){
  if(!safeKey(d.key)||!d.path.startsWith('common/buildings/'))continue;
  const group=grouped.get(d.key)??[];group.push(d);grouped.set(d.key,group);
 }
 const out:StateBuilding[]=[];
 for(const [key,group] of grouped){
  if(group.length!==1)continue;
  try{
   const raw=group[0].raw;
   if(directNode(raw,[key,'level_cap','province_max']))continue;
   const cap=scalar(raw,[key,'level_cap','state_max']);
   const shared=scalar(raw,[key,'level_cap','shares_slots']);
   if(cap===null||!integer(cap)||Number(cap)<1||shared!==null&&shared!=='yes'&&shared!=='no')continue;
   const explicitScope=scalar(raw,[key,'type']);
   if(explicitScope!==null&&explicitScope!=='state')continue;
   out.push({key,max:Number(cap),shared:shared==='yes'});
  }catch{/* preserve unsupported definitions; do not invent a cap */}
 }
 return out.sort((a,b)=>a.key.localeCompare(b.key));
}
function checkState(raw:string,id:number):void{
 if(!Number.isSafeInteger(id)||id<=0||scalar(raw,['state','id'])!==String(id))throw Error('State ID mismatch');
 for(const path of [historyPath,buildingsPath]){
  const n=directNode(raw,path);
  if(n&&(!n.children||raw[n.valueStart]!=='{'))throw Error('Expected plain block: '+path.join('/'));
 }
}
function read(raw:string,key:string):string|null{
 const value=scalar(raw,[...buildingsPath,key]);
 if(value!==null&&!integer(value))throw Error('Unsupported existing building level: '+key);
 return value;
}
export function stateBuildingSlots(raw:string,id:number,definitions:readonly BuildingDefinition[]):BuildingSlot[]{
 checkState(raw,id);
 return stateBuildingCatalog(definitions).map(d=>{try{return {...d,value:read(raw,d.key),issue:null};}catch(err){return {...d,value:null,issue:String(err)};}});
}
export function patchStateBuildings(raw:string,id:number,definitions:readonly BuildingDefinition[],changes:readonly BuildingChange[]):string{
 if(!changes.length)return raw;
 checkState(raw,id);
 const allowed=new Map(stateBuildingCatalog(definitions).map(d=>[d.key,d])),seen=new Set<string>();
 let next=raw;
 for(const {key,value} of changes){
  const def=allowed.get(key);
  if(!def||seen.has(key))throw Error('Unknown, ambiguous or non-state building: '+key);
  seen.add(key);
  const before=read(next,key);
  if(value===before)continue;
  const path=[...buildingsPath,key];
  if(value===null){
   const n=directNode(next,path)!;
   if(next.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');
  }else{
   if(!integer(value)||Number(value)>def.max)throw Error('Building level outside declared state cap: '+key+' (0–'+def.max+')');
   for(const parent of [historyPath,buildingsPath]){
    if(!directNode(next,parent))next=editDirect(next,parent,'{}');
   }
  }
  next=editDirect(next,path,value);
  checkState(next,id);
  if(read(next,key)!==value)throw Error('Building edit did not round-trip');
 }
 return next;
}
