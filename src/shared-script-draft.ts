import {prepareReplacements,type EditReplacement} from './edit-transaction.ts';
// Common project draft contract; no disk writes or implicit game load order.
import {scanSharedScripts} from './shared-script-catalog.ts';
import {sharedExportRequest,type SharedExportRequest} from './shared-script-export.ts';
import {newSharedRequest,newSharedPath,type NewSharedRequest} from './shared-script-create.ts';
export type SharedScriptDraft={kind:'replace';request:SharedExportRequest}|{kind:'create';request:NewSharedRequest};
export function sharedDraftPath(d:SharedScriptDraft):string{return d.kind==='replace'?d.request.path:newSharedPath(d.request);}
function object(value:unknown,keys:readonly string[]):Record<string,unknown>{
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid shared script draft object');
 const row=value as Record<string,unknown>;
 if(Object.keys(row).length!==keys.length||keys.some(k=>!Object.prototype.hasOwnProperty.call(row,k)))throw Error('Invalid shared script draft fields');
 return row;
}
function strings(row:Record<string,unknown>,keys:readonly string[]):void{
 if(keys.some(k=>typeof row[k]!=='string'))throw Error('Invalid shared script draft value');
}
export function validateSharedDraft(value:unknown):SharedScriptDraft{
 const d=object(value,['kind','request']);
 if(d.kind==='create'){
  const row=object(d.request,['domain','id','raw']);strings(row,['domain','id','raw']);
  const r=row as NewSharedRequest;
  return {kind:'create',request:newSharedRequest(r.domain,r.id,r.raw,[],true)};
 }
 if(d.kind==='replace'){
  const row=object(d.request,['path','id','original','replacement','expected']);strings(row,['path','id','original','replacement','expected']);
  const r=row as SharedExportRequest;
  if(!/^common\/(?:scripted_effects|scripted_triggers|dynamic_modifiers)\/[A-Za-z0-9_ -][A-Za-z0-9_. -]*\.txt$/.test(r.path))throw Error('Unsupported shared draft path');
  if([r.original,r.replacement,r.expected].some(x=>x.length>16*1024*1024))throw Error('Shared script exceeds source limit');
  const scan=scanSharedScripts([{layerId:'vanilla',path:r.path,raw:r.original}]);
  const candidates=scan.records.filter(x=>x.id.toLowerCase()===r.id.toLowerCase());
  if(!scan.complete||candidates.length!==1||candidates[0].id!==r.id)throw Error('Ambiguous shared script draft identity');
  const request=sharedExportRequest(r.original,candidates[0],r.replacement);
  if(request.expected!==r.expected)throw Error('Shared script preview mismatch');
  return {kind:'replace',request};
 }
 throw Error('Unsupported shared script draft kind');
}
export function validateSharedDrafts(values:readonly unknown[]):SharedScriptDraft[]{
 if(!Array.isArray(values)||values.length>16)throw Error('Shared script draft count limit');
 const paths=new Set<string>(),ids=new Set<string>();let bytes=0;
 return values.map(value=>{
  const d=validateSharedDraft(value),path=sharedDraftPath(d).toLowerCase(),id=d.request.id.toLowerCase();
  if(paths.has(path)||ids.has(id))throw Error('Conflicting shared script draft path or identity');
  paths.add(path);ids.add(id);
  bytes+=new TextEncoder().encode(JSON.stringify(d)).length;
  if(bytes>24*1024*1024)throw Error('Shared script draft byte limit');
  return d;
 });
}
export function upsertSharedDraft(before:readonly SharedScriptDraft[],value:SharedScriptDraft):SharedScriptDraft[]{
 const next=validateSharedDraft(value),path=sharedDraftPath(next),old=before.find(d=>sharedDraftPath(d).toLowerCase()===path.toLowerCase());
 if(old&&(sharedDraftPath(old)!==path||old.kind!==next.kind||old.request.id!==next.request.id))throw Error('One supported definition per file');
 if(old?.kind==='replace'&&next.kind==='replace'&&old.request.original!==next.request.original)throw Error('Shared script baseline changed');
 return validateSharedDrafts([...before.filter(d=>sharedDraftPath(d)!==path),next]);
}
export function removeSharedDraft(before:readonly SharedScriptDraft[],path:string):SharedScriptDraft[]{
 return validateSharedDrafts(before.filter(d=>sharedDraftPath(d)!==path));
}
// Optional field contract for the forthcoming common checkpoint integration.
export function sharedDraftFromPayload(raw:string):SharedScriptDraft[]|undefined{
 const value=JSON.parse(raw) as unknown;
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('Invalid project payload');
 const row=value as Record<string,unknown>;
 if(!Object.prototype.hasOwnProperty.call(row,'sharedScriptEdits'))return undefined;
 if(!Array.isArray(row.sharedScriptEdits)||!row.sharedScriptEdits.length)throw Error('Nonempty shared script drafts required');
 return validateSharedDrafts(row.sharedScriptEdits);
}

 // Journal compares object identity. Validate the exact replacement array but retain
 // that reference; allocating a new array here invalidates undo/redo immediately.
export function replaySharedDrafts(current:SharedScriptDraft[],entries:readonly EditReplacement<SharedScriptDraft[]>[]):SharedScriptDraft[]{
 const ready=prepareReplacements(entries,id=>id===1?current:undefined,e=>e.after);
 if(ready.length!==1)throw Error('Invalid shared script transaction');
 validateSharedDrafts(ready[0]);return ready[0];
}
