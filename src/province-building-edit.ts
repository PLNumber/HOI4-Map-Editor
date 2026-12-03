import {directNode, editDirect} from './script-document.ts';
import type {BuildingDefinition} from './state-building-edit.ts';
export type ProvinceTarget={id:number;kind:string;coastal:string};
export type ProvinceBuilding={key:string;max:number;stateMax:number|null;coastalOnly:boolean};
export type ProvinceBuildingSlot=ProvinceBuilding&{value:string|null;issue:string|null};
export type ProvinceBuildingChange={key:string;value:string|null};
const MAX=2147483647;
const integer=(s:string)=>/^\d{1,10}$/.test(s)&&Number(s)<=MAX;
const history=['state','history'],buildings=[...history,'buildings'];
function scalar(raw:string,path:readonly string[]):string|null{
 const n=directNode(raw,path);if(!n)return null;
 if(n.children)throw Error('Expected scalar: '+path.join('/'));
 return raw.slice(n.valueStart,n.valueEnd);
}
export function provinceBuildingCatalog(defs:readonly BuildingDefinition[]):ProvinceBuilding[]{
 const groups=new Map<string,BuildingDefinition[]>();
 for(const d of defs){if(!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(d.key)||!d.path.startsWith('common/buildings/'))continue;const g=groups.get(d.key)??[];g.push(d);groups.set(d.key,g);}
 const out:ProvinceBuilding[]=[];
 for(const [key,g] of groups){
  if(g.length!==1||['rail_way','railway','supply_node','supply_hub'].includes(key))continue;
  try{
   const raw=g[0].raw,cap=[key,'level_cap'];
   const n=directNode(raw,cap);if(!n?.children||raw[n.valueStart]!=='{')continue;
   // Grouped/conditional caps, shared slots and special placement require separate operations.
   if(n.children.some(c=>!c.key||!['province_max','state_max','shares_slots'].includes(c.key)))continue;
   if(directNode(raw,[key,'dlc_allowed']))continue;
   const max=scalar(raw,[...cap,'province_max']),stateMax=scalar(raw,[...cap,'state_max']),shared=scalar(raw,[...cap,'shares_slots']),type=scalar(raw,[key,'type']);
   if(max===null||!integer(max)||Number(max)<1||stateMax!==null&&(!integer(stateMax)||Number(stateMax)<1)||shared!==null&&shared!=='no'||type!==null&&type!=='province')continue;
   const flags=['only_costal','only_coastal','is_port'].map(k=>scalar(raw,[key,k]));
   if(flags.some(v=>v!==null&&v!=='yes'&&v!=='no'))continue;
   out.push({key,max:Number(max),stateMax:stateMax===null?null:Number(stateMax),coastalOnly:flags.includes('yes')||['naval_base','coastal_bunker'].includes(key)});
  }catch{/* unsupported definition remains untouched */}
 }
 return out.sort((a,b)=>a.key.localeCompare(b.key));
}
function members(raw:string,id:number,p:ProvinceTarget):Set<number>{
 if(!Number.isSafeInteger(id)||id<=0||scalar(raw,['state','id'])!==String(id))throw Error('State ID mismatch');
 if(!Number.isSafeInteger(p.id)||p.id<=0||p.kind!=='land')throw Error('Select a land province');
 const list=directNode(raw,['state','provinces']);
 if(!list?.children||raw[list.valueStart]!=='{')throw Error('Expected plain province membership list');
 const ids=new Set<number>();
 for(const n of list.children){const value=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!integer(value)||Number(value)<=0||ids.has(Number(value)))throw Error('Ambiguous province membership');ids.add(Number(value));}
 if(!ids.has(p.id))throw Error('Province outside state');
 for(const path of [history,buildings,[...buildings,String(p.id)]]){const n=directNode(raw,path);if(n&&(!n.children||raw[n.valueStart]!=='{'))throw Error('Expected plain block: '+path.join('/'));}
 return ids;
}
function read(raw:string,province:number,key:string):string|null{
 const value=scalar(raw,[...buildings,String(province),key]);
 if(value!==null&&!integer(value))throw Error('Unsupported existing province facility: '+key);
 return value;
}
function total(raw:string,ids:Set<number>,key:string):number{
 const block=directNode(raw,buildings);if(!block)return 0;
 if(!block.children||raw[block.valueStart]!=='{')throw Error('Expected plain buildings block');
 let sum=0;const seen=new Set<number>();
 for(const n of block.children){if(n.key===null||!/^\d+$/.test(n.key))continue;const id=Number(n.key);
  if(!ids.has(id)||seen.has(id)||String(id)!==n.key||n.operator!=='='||!n.children||raw[n.valueStart]!=='{')throw Error('Ambiguous province facility block');
  seen.add(id);sum+=Number(read(raw,id,key)??0);
 }
 return sum;
}
const coastal=(p:ProvinceTarget)=>p.coastal==='true'||p.coastal==='yes';
export function provinceBuildingSlots(raw:string,id:number,p:ProvinceTarget,defs:readonly BuildingDefinition[]):ProvinceBuildingSlot[]{
 members(raw,id,p);
 return provinceBuildingCatalog(defs).map(d=>{try{const value=read(raw,p.id,d.key);return {...d,value,issue:null};}catch(err){return {...d,value:null,issue:String(err)};}});
}
export function patchProvinceBuildings(raw:string,id:number,p:ProvinceTarget,defs:readonly BuildingDefinition[],changes:readonly ProvinceBuildingChange[]):string{
 if(!changes.length)return raw;
 const ids=members(raw,id,p),allowed=new Map(provinceBuildingCatalog(defs).map(d=>[d.key,d])),seen=new Set<string>();let next=raw;
 for(const {key,value} of changes){
  const def=allowed.get(key);if(!def||seen.has(key))throw Error('Unknown or unsupported province facility: '+key);seen.add(key);
  const before=read(next,p.id,key);if(value===before)continue;
  const path=[...buildings,String(p.id),key];
  if(value===null){const n=directNode(next,path)!;if(next.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');}
  else{
   if(!integer(value)||Number(value)>def.max)throw Error('Outside declared province cap: '+key);
   if(Number(value)>0&&def.coastalOnly&&!coastal(p))throw Error('Coastal province required: '+key);
   if(def.stateMax!==null&&Number(value)>Number(before??0)&&total(next,ids,key)-Number(before??0)+Number(value)>def.stateMax)throw Error('Outside declared aggregate state cap: '+key);
   for(const parent of [history,buildings,[...buildings,String(p.id)]])if(!directNode(next,parent))next=editDirect(next,parent,'{}');
  }
  next=editDirect(next,path,value);members(next,id,p);
  if(read(next,p.id,key)!==value)throw Error('Province facility edit did not round-trip');
 }
 return next;
}
