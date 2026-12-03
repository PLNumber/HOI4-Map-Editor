import {directNode, editDirect} from './script-document.ts';
export const BASE_FIELDS = ['manpower','local_supplies'] as const;
export type BaseField = typeof BASE_FIELDS[number];
export type BaseSlot = {key:BaseField;value:string|null;issue:string|null};
const MAX=2147483647;
function checkId(raw:string,id:number):void {
 const n=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!n||n.children||raw.slice(n.valueStart,n.valueEnd)!==String(id))throw Error('State ID mismatch');
}
function valid(key:BaseField,value:string):boolean {
 return value.length<=24&&(key==='manpower'?/^\d+$/:/^(?:\d+(?:\.\d+)?|\.\d+)$/).test(value)&&Number.isFinite(Number(value))&&Number(value)<=MAX;
}
function read(raw:string,key:BaseField):string|null {
 const n=directNode(raw,['state',key]);
 if(!n)return null;
 const value=raw.slice(n.valueStart,n.valueEnd);
 if(n.children||!valid(key,value))throw Error('Unsupported existing numeric value');
 return value;
}
export function baseSlots(raw:string,id:number):BaseSlot[] {
 checkId(raw,id);
 return BASE_FIELDS.map(key=>{try{return {key,value:read(raw,key),issue:null};}catch(err){return {key,value:null,issue:String(err)};}});
}
export function patchBaseState(raw:string,id:number,key:BaseField,value:string|null):string {
 if(!BASE_FIELDS.includes(key))throw Error('Unsupported state field');
 checkId(raw,id);
 const before=read(raw,key);
 if(value===null){
  if(key==='manpower')throw Error('Manpower cannot be removed');
  if(before===null)return raw;
  const n=directNode(raw,['state',key])!;
  if(raw.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');
 }else{
  if(!valid(key,value))throw Error('Invalid nonnegative number or value out of range');
  if(before!==null&&Number(before)===Number(value))return raw;
 }
 const next=editDirect(raw,['state',key],value);
 checkId(next,id);
 if(read(next,key)!==value)throw Error('Edited value did not round-trip');
 return next;
}

export type BaseChange = {key:BaseField;value:string|null};
// Prepare a complete state draft without changing the caller's data. Commit only after
// all edits and the atlas projection succeed, so one dialog Apply is one undo step.
export function patchBaseStateBatch(raw:string,id:number,changes:readonly BaseChange[]):string {
 checkId(raw,id);
 const seen=new Set<BaseField>();let next=raw;
 for(const change of changes){
  if(seen.has(change.key))throw Error('Duplicate edit field');
  seen.add(change.key);next=patchBaseState(next,id,change.key,change.value);
 }
 return next;
}
