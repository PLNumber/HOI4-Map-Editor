import {directNode,editDirect} from './script-document.ts';
export function regionNavalTerrain(raw:string):{value:string|null;issue:string|null}{
 try{
  const n=directNode(raw,['strategic_region','naval_terrain']);
  if(!n)return {value:null,issue:null};
  const value=raw.slice(n.valueStart,n.valueEnd);
  if(n.children||!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(value))throw Error('Unsupported naval terrain');
  return {value,issue:null};
 }catch(err){return {value:null,issue:String(err)};}
}
export function patchRegionTerrain(raw:string,id:number,value:string,observed:readonly string[]){
 const identity=directNode(raw,['strategic_region','id']),slot=regionNavalTerrain(raw);
 if(!identity||identity.children||raw.slice(identity.valueStart,identity.valueEnd)!==String(id)||!Number.isSafeInteger(id)||id<=0)throw Error('Region ID mismatch');
 if(slot.issue||slot.value===null||!observed.includes(value)||!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(value))throw Error('Unavailable naval terrain change');
 return slot.value===value?raw:editDirect(raw,['strategic_region','naval_terrain'],value);
}
export function regionNameKey(id:number,key:string|null){return Number.isSafeInteger(id)&&id>0&&key==='STRATEGICREGION_'+id;}
