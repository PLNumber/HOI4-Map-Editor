// One journal entry can contain multiple file/entity replacements.
// The caller must preflight all entries before mutating its store.
export type EditReplacement<T>={id:number;before:T;after:T};
export type ApplyReplacements<T>=(entries:readonly EditReplacement<T>[])=>void;
export class TransactionJournal<T>{
 private past:EditReplacement<T>[][]=[];
 private future:EditReplacement<T>[][]=[];
 get canUndo(){return this.past.length>0;}
 get canRedo(){return this.future.length>0;}
 commit(entries:readonly EditReplacement<T>[],apply:ApplyReplacements<T>):boolean{
  const ids=new Set<number>(),batch:EditReplacement<T>[]=[];
  for(const e of entries){
   if(!Number.isSafeInteger(e.id)||e.id<=0||ids.has(e.id))throw Error('Invalid or duplicate transaction entity ID');
   ids.add(e.id);if(e.before!==e.after)batch.push({...e});
  }
  if(!batch.length)return false;
  apply(batch);
  this.past.push(batch);this.future=[];return true;
 }
 undo(apply:ApplyReplacements<T>):boolean{
  const batch=this.past[this.past.length-1];if(!batch)return false;
  apply(batch.map(e=>({id:e.id,before:e.after,after:e.before})));
  this.past.pop();this.future.push(batch);return true;
 }
 redo(apply:ApplyReplacements<T>):boolean{
  const batch=this.future[this.future.length-1];if(!batch)return false;
  apply(batch);this.future.pop();this.past.push(batch);return true;
 }
}
// All validation and projection completes before the caller publishes any entries.
export function prepareReplacements<T,U>(entries:readonly EditReplacement<T>[],current:(id:number)=>T|undefined,project:(e:EditReplacement<T>)=>U):U[]{
 const ids=new Set<number>();
 for(const e of entries){
  if(!Number.isSafeInteger(e.id)||e.id<=0||ids.has(e.id))throw Error('Invalid or duplicate replacement ID');
  ids.add(e.id);
  if(current(e.id)!==e.before)throw Error('Stale transaction entity: '+e.id);
 }
 return entries.map(project);
}
