import {directNode,editDirect,type ScriptNode} from './script-document.ts';
import type {ProvinceTarget} from './province-building-edit.ts';
const history=['state','history'];
const positive=(s:string)=>/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s));
const valid=(s:string)=>/^\d{1,10}$/.test(s)&&Number(s)<=2147483647;
export type VictoryPointSlot={key:'victory_points';value:string|null;issue:string|null};
function inspect(raw:string,id:number,p:ProvinceTarget){
 const ident=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!ident||ident.children||raw.slice(ident.valueStart,ident.valueEnd)!==String(id))throw Error('State ID mismatch');
 if(!Number.isSafeInteger(p.id)||p.id<=0||p.kind!=='land')throw Error('Select a land province');
 const members=directNode(raw,['state','provinces']);
 if(!members?.children||raw[members.valueStart]!=='{')throw Error('Expected plain province membership');
 const seen=new Set<number>();
 for(const n of members.children){const v=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!positive(v)||seen.has(Number(v)))throw Error('Ambiguous province membership');seen.add(Number(v));}
 if(!seen.has(p.id))throw Error('Province outside state');
 const h=directNode(raw,history);
 if(h&&(!h.children||raw[h.valueStart]!=='{'))throw Error('Expected plain history block');
 let found:ScriptNode|undefined,score:ScriptNode|undefined;
 for(const n of h?.children??[]){
  if(n.key!=='victory_points')continue;
  const a=n.children?.[0],z=n.children?.[1];
  if(n.operator!=='='||raw[n.valueStart]!=='{'||!a||a.key!==null||a.children||!positive(raw.slice(a.valueStart,a.valueEnd)))throw Error('Unresolved victory point province');
  if(Number(raw.slice(a.valueStart,a.valueEnd))!==p.id)continue;
  if(found||n.children!.length!==2||!z||z.key!==null||z.children||!valid(raw.slice(z.valueStart,z.valueEnd)))throw Error('Duplicate or unsupported victory point');
  found=n;score=z;
 }
 return {h,found,score,value:score?raw.slice(score.valueStart,score.valueEnd):null};
}
export function victoryPointSlot(raw:string,id:number,p:ProvinceTarget):VictoryPointSlot{
 try{return {key:'victory_points',value:inspect(raw,id,p).value,issue:null};}catch(err){return {key:'victory_points',value:null,issue:String(err)};}
}
export function patchVictoryPoint(raw:string,id:number,p:ProvinceTarget,value:string|null):string{
 const a=inspect(raw,id,p);if(value===a.value)return raw;
 if(value!==null&&!valid(value))throw Error('Enter a nonnegative integer victory point value');
 let next=raw;
 if(value===null){const n=a.found!;if(raw.slice(n.start,n.end).includes('#'))throw Error('Removal would delete an embedded comment');next=raw.slice(0,n.start)+raw.slice(n.end);}
 else if(a.score){next=raw.slice(0,a.score.valueStart)+value+raw.slice(a.score.valueEnd);}
 else{
  if(!a.h)next=editDirect(next,history,'{}');
  const at=directNode(next,history)!.close!,nl=next.includes('\r\n')?'\r\n':'\n';
  next=next.slice(0,at)+nl+'\t\tvictory_points = { '+p.id+' '+value+' }'+nl+'\t'+next.slice(at);
 }
 if(inspect(next,id,p).value!==value)throw Error('Victory point edit did not round-trip');
 return next;
}
