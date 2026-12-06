import {checkpointSummary} from './checkpoint-preview.ts';
type Entry={id:string;bytes:number;created_ms:number};
type Listing={entries:Entry[];skipped:number;truncated:boolean};
type Options={label:(key:string)=>string;list:()=>Promise<Listing>;read:(id:string)=>Promise<string>;readForRestore:(id:string)=>Promise<string>;restore:(raw:string)=>void;canRestore:()=>boolean;checkRestore:(raw:string)=>void};
export function mountCheckpointBrowser(button:HTMLButtonElement,o:Options){
 const dialog=document.createElement('dialog');dialog.id='v-checkpoint-dialog';
 const heading=document.createElement('div');heading.className='checkpoint-heading';
 const title=document.createElement('h2'),status=document.createElement('p');status.setAttribute('role','status');status.className='checkpoint-status';
 const list=document.createElement('select');list.size=6;
 const summary=document.createElement('dl'),actions=document.createElement('div');actions.className='v-export-actions';
 const reload=document.createElement('button'),restore=document.createElement('button'),close=document.createElement('button');reload.type=restore.type=close.type='button';restore.disabled=true;restore.className='v-primary';
 const diagnostic=document.createElement('details'),diagnosticTitle=document.createElement('summary'),diagnosticBody=document.createElement('pre');diagnostic.append(diagnosticTitle,diagnosticBody);diagnostic.hidden=true;
 heading.append(title,reload);actions.append(close,restore);dialog.append(heading,list,status,summary,diagnostic,actions);document.body.append(dialog);
 let generation=0,entries:Entry[]=[],checkedId:string|undefined,restoring=false,listingNotes:string[]=[];
 function labels(){title.textContent=o.label('Saved checkpoints');list.setAttribute('aria-label',title.textContent);reload.textContent='↻';reload.title=o.label('Refresh checkpoints');reload.setAttribute('aria-label',reload.title);close.textContent=o.label('Close');restore.textContent=o.label('Restore checkpoint');diagnosticTitle.textContent=o.label('Technical details');}
 function state(key:string,kind='idle'){status.textContent=o.label(key);status.dataset.state=kind;}
 function details(extra?:unknown){const messages=[...listingNotes,...(extra===undefined?[]:[String(extra)])];diagnostic.hidden=!messages.length;diagnostic.open=false;diagnosticBody.textContent=messages.join('\n');}
 function clearPreview(){checkedId=undefined;restore.disabled=true;summary.replaceChildren();details();}
 async function preview(){
  const id=list.value,ticket=++generation;clearPreview();if(!entries.some(e=>e.id===id))return;
  state('Checking checkpoint…','busy');
  try{
   const raw=await o.read(id);if(ticket!==generation||!dialog.open)return;
   const rows=checkpointSummary(raw).filter(r=>r.count>0);
   for(const row of rows){const dt=document.createElement('dt'),dd=document.createElement('dd'),tile=document.createElement('div');dt.textContent=o.label(row.domain);dd.textContent=String(row.count);tile.append(dt,dd);summary.append(tile);}
   if(!rows.length){state('Empty checkpoint','idle');return;}
   try{o.checkRestore(raw);}catch(error){state('Checkpoint contains unsupported restore changes.','warning');details(error);return;}
   checkedId=id;restore.disabled=!o.canRestore();state(restore.disabled?'Start a clean session before restoring.':'Preview verified; restore requires final validation.',''+(restore.disabled?'warning':'ready'));
  }catch(error){if(ticket===generation&&dialog.open){state('Checkpoint inspection failed','warning');details(error);}}
 }
 async function load(){
  const ticket=++generation;listingNotes=[];clearPreview();entries=[];list.replaceChildren();list.disabled=reload.disabled=true;state('Loading checkpoints…','busy');
  try{
   const data=await o.list();if(ticket!==generation||!dialog.open)return;entries=data.entries;
   for(const entry of entries){const opt=document.createElement('option');opt.value=entry.id;opt.textContent=new Date(entry.created_ms).toLocaleString()+' · '+(entry.bytes/1024).toFixed(1)+' KiB';opt.title=entry.id;list.append(opt);}
   listingNotes=[data.skipped?o.label('Skipped checkpoint files')+': '+data.skipped:'',data.truncated?o.label('Showing latest 500 checkpoints'):''].filter(Boolean);
   details();list.disabled=reload.disabled=false;
   if(entries.length){list.selectedIndex=0;await preview();}else state('No saved checkpoints');
  }catch(error){if(ticket===generation&&dialog.open){state('Checkpoint inspection failed','warning');details(error);}}
  finally{if(ticket===generation){list.disabled=reload.disabled=false;}}
 }
 list.addEventListener('change',()=>{if(!restoring)void preview();});
 restore.addEventListener('click',async()=>{
  const id=checkedId;if(!id||id!==list.value||!o.canRestore()||restoring)return;
  const ticket=++generation;restoring=true;restore.disabled=reload.disabled=list.disabled=close.disabled=true;state('Restoring checkpoint…','busy');
  try{const raw=await o.readForRestore(id);if(ticket!==generation||!dialog.open)return;o.checkRestore(raw);if(!o.canRestore())throw Error('Session no longer clean');o.restore(raw);dialog.close();}
  catch(error){if(ticket===generation&&dialog.open){checkedId=undefined;state('Checkpoint restoration failed','warning');details(error);}}
  finally{restoring=false;list.disabled=close.disabled=reload.disabled=false;restore.disabled=true;}
 });
 dialog.addEventListener('cancel',e=>{if(restoring)e.preventDefault();});reload.addEventListener('click',()=>void load());close.addEventListener('click',()=>{if(!restoring)dialog.close();});dialog.addEventListener('close',()=>{generation++;entries=[];listingNotes=[];clearPreview();list.replaceChildren();});
 button.addEventListener('click',()=>{if(dialog.open)return;labels();dialog.showModal();void load();});
}
