import {politicalSlots,patchStatePolitics,type PoliticalKey} from './state-politics-edit.ts';
export const TERRITORY_ACTIONS=['owner','controller','clear_controller','add_core','remove_core','add_claim','remove_claim'] as const;
export type TerritoryAction=typeof TERRITORY_ACTIONS[number];
export type TerritoryState={id:number;raw:string;lossy_utf8:boolean};
export function planTerritory<T extends TerritoryState>(states:readonly T[],ids:readonly number[],tag:string,tags:readonly string[],action:TerritoryAction):{id:number;before:T;raw:string}[]{
 if(!/^[A-Z0-9]{3}$/.test(tag)||!tags.includes(tag)||!TERRITORY_ACTIONS.includes(action)||!ids.length||ids.length>5000||new Set(ids).size!==ids.length)throw Error('Invalid territory selection or country tag');
 const index=new Map(states.map(s=>[s.id,s]));if(index.size!==states.length)throw Error('Duplicate state identity');
 const key:PoliticalKey=action==='owner'?'owner':action==='controller'||action==='clear_controller'?'controller':action==='add_core'||action==='remove_core'?'add_core_of':'add_claim_by';
 const result:{id:number;before:T;raw:string}[]=[];
 for(const id of ids){
  const s=index.get(id);if(!Number.isSafeInteger(id)||id<=0||!s||s.lossy_utf8)throw Error('Unavailable or lossy state: '+id);
  try{
   const slot=politicalSlots(s.raw,id).find(v=>v.key===key);if(!slot||slot.issue)throw Error(slot?.issue??'Missing political slot');
   const before=slot.values;
   const values=action==='owner'||action==='controller'?[tag]:action==='clear_controller'||action==='remove_core'||action==='remove_claim'?before.filter(t=>t!==tag):before.includes(tag)?before:[...before,tag];
   const raw=patchStatePolitics(s.raw,id,tags,[{key,values}]);if(raw!==s.raw)result.push({id,before:s,raw});
  }catch(e){throw Error('State '+id+': '+String(e));}
 }
 return result;
}
