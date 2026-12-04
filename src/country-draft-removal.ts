import {validNewCountryTag} from './country-tag-policy.ts';
import type {EditReplacement} from './edit-transaction.ts';
type DraftIdentity={plan:{request:{tag:string}}};
export function draftRemoval<T extends DraftIdentity>(current:T|undefined,tag:string,available:boolean):EditReplacement<T|undefined>{
 if(!available||!current||!validNewCountryTag(tag)||current.plan.request.tag!==tag)throw Error('New country draft is unavailable or selection is stale');
 return {id:1,before:current,after:undefined};
}
type Transfer<T>={before:T;after:T};
export function draftTerritoryChanges<T extends {id:number}>(before:readonly Transfer<T>[],after:readonly Transfer<T>[],current:(id:number)=>T|undefined):EditReplacement<T|undefined>[]{
 const index=(rows:readonly Transfer<T>[])=>{const result=new Map<number,Transfer<T>>();for(const row of rows){const id=row.before.id;if(!Number.isSafeInteger(id)||id<=0||row.after.id!==id||result.has(id))throw Error('Invalid or duplicate territory state');result.set(id,row);}return result;};
 const old=index(before),next=index(after),union=new Set([...old.keys(),...next.keys()]);
 return [...union].map(id=>{const a=old.get(id),z=next.get(id),base=a?.before??z?.before;if(!base||a&&z&&a.before!==z.before)throw Error('Invalid original territory state');
  const expected=a?.after??base,target=z?.after??base;if(current(id)!==expected)throw Error('Territory changed; undo conflicting edits first');
  return {id,before:expected,after:target};
 });
}
