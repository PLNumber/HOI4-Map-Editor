import {directNode, editDirect} from './script-document.ts';
export type ResourceDefinition = {key:string;path:string};
export type ResourceSlot = {key:string;value:string|null;issue:string|null};
export type ResourceChange = {key:string;value:string|null};
const MAX=2147483647;
const safeKey=(key:string)=>/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key);
function valid(value:string):boolean {
 return value.length<=24&&/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)&&Number.isFinite(Number(value))&&Number(value)<=MAX;
}
export function resourceKeys(definitions:readonly ResourceDefinition[]):string[] {
 const counts=new Map<string,number>();
 for(const d of definitions){if(safeKey(d.key)&&d.path.startsWith('common/resources/'))counts.set(d.key,(counts.get(d.key)??0)+1);}
 return [...counts].filter(([,count])=>count===1).map(([key])=>key).sort();
}
function checkState(raw:string,id:number):void {
 const n=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!n||n.children||raw.slice(n.valueStart,n.valueEnd)!==String(id))throw Error('State ID mismatch');
 const parent=directNode(raw,['state','resources']);
 if(parent&&(!parent.children||raw[parent.valueStart]!=='{'))throw Error('Expected plain resources block');
}
function read(raw:string,key:string):string|null {
 const n=directNode(raw,['state','resources',key]);
 if(!n)return null;
 const value=raw.slice(n.valueStart,n.valueEnd);
 if(n.children||!valid(value))throw Error('Unsupported existing resource value');
 return value;
}
export function resourceSlots(raw:string,id:number,definitions:readonly ResourceDefinition[]):ResourceSlot[] {
 checkState(raw,id);
 return resourceKeys(definitions).map(key=>{try{return {key,value:read(raw,key),issue:null};}catch(err){return {key,value:null,issue:String(err)};}});
}
export function patchStateResources(raw:string,id:number,definitions:readonly ResourceDefinition[],changes:readonly ResourceChange[]):string {
 if(!changes.length)return raw;
 checkState(raw,id);
 const allowed=new Set(resourceKeys(definitions)),seen=new Set<string>();let next=raw;
 for(const {key,value} of changes){
  if(!allowed.has(key)||seen.has(key))throw Error('Unknown or ambiguous resource: '+key);
  seen.add(key);
  const before=read(next,key);
  if(value===before)continue;
  if(value===null){
   const n=directNode(next,['state','resources',key])!;
   if(next.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');
  }else{
   if(!valid(value))throw Error('Invalid resource quantity: '+key);
   if(!directNode(next,['state','resources']))next=editDirect(next,['state','resources'],'{}');
  }
  next=editDirect(next,['state','resources',key],value);
  checkState(next,id);
  if(read(next,key)!==value)throw Error('Resource edit did not round-trip');
 }
 return next;
}
