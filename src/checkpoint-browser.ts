import {checkpointSummary} from './checkpoint-preview.ts';
type Entry={id:string;bytes:number;created_ms:number};
type Listing={entries:Entry[];skipped:number;truncated:boolean};
type Options={label:(key:string)=>string;list:()=>Promise<Listing>;read:(id:string)=>Promise<string>;readForRestore:(id:string)=>Promise<string>;restore:(raw:string)=>void;canRestore:()=>boolean;checkRestore:(raw:string)=>void};
export function mountCheckpointBrowser(button:HTMLButtonElement,o:Options){
 const dialog=document.createElement('dialog');dialog.id='v-checkpoint-dialog';
 const title=document.createElement('h2'),status=document.createElement('p');status.setAttribute('role','status');
 const list=document.createElement('select');list.size=8;list.style.width='100%';
 const summary=document.createElement('dl'),notice=document.createElement('p'),actions=document.createElement('div');actions.className='v-export-actions';
 const reload=document.createElement('button'),inspect=document.createElement('button'),restore=document.createElement('button'),close=document.createElement('button');reload.type=inspect.type=restore.type=close.type='button';restore.disabled=true;
 const diagnostic=document.createElement('details'),diagnosticTitle=document.createElement('summary'),diagnosticBody=document.createElement('pre');diagnostic.append(diagnosticTitle,diagnosticBody);diagnostic.hidden=true;
 actions.append(reload,inspect,restore,close);dialog.append(title,status,list,summary,notice,diagnostic,actions);document.body.append(dialog);
 let generation=0;let entries:Entry[]=[];let checkedId:string|undefined,restoring=false;
 function labels(){title.textContent=o.label('Saved checkpoints');list.setAttribute('aria-label',title.textContent);reload.textContent=o.label('Refresh checkpoints');inspect.textContent=o.label('Inspect checkpoint');close.textContent=o.label('Close');restore.textContent=o.label('Restore checkpoint');notice.textContent=o.label('Restore: supported map properties, transport, placement and environment.');diagnosticTitle.textContent=o.label('Technical details');}
 function clearPreview(){checkedId=undefined;restore.disabled=true;notice.textContent=o.label('Restore: supported map properties, transport, placement and environment.');summary.replaceChildren();diagnostic.hidden=true;diagnostic.open=false;diagnosticBody.textContent='';}
 function failure(e:unknown){status.textContent=o.label('Checkpoint inspection failed');diagnostic.hidden=false;diagnosticBody.textContent=String(e);}
 async function load(){const ticket=++generation;clearPreview();entries=[];list.replaceChildren();inspect.disabled=true;reload.disabled=true;status.textContent=o.label('Loading checkpoints…');
  try{const data=await o.list();if(ticket!==generation||!dialog.open)return;entries=data.entries;
   for(const entry of entries){const opt=document.createElement('option');opt.value=entry.id;opt.textContent=new Date(entry.created_ms).toLocaleString()+' · '+(entry.bytes/1024).toFixed(1)+' KiB';opt.title=entry.id;list.append(opt);}
   list.selectedIndex=-1;status.textContent=entries.length?o.label('Saved checkpoints')+' · '+entries.length:o.label('No saved checkpoints');
   if(data.skipped||data.truncated){diagnostic.hidden=false;diagnosticBody.textContent=[o.label('Skipped checkpoint files')+': '+data.skipped,data.truncated?o.label('Showing latest 500 checkpoints'):''].filter(Boolean).join('\n');}
  }catch(e){if(ticket===generation&&dialog.open)failure(e);}finally{if(ticket===generation)reload.disabled=false;}
 }
 list.addEventListener('change',()=>{generation++;clearPreview();reload.disabled=false;inspect.disabled=!entries.some(e=>e.id===list.value);status.textContent=o.label('Select inspect to verify checkpoint');});
 inspect.addEventListener('click',async()=>{const id=list.value;if(!entries.some(e=>e.id===id))return;const ticket=++generation;clearPreview();inspect.disabled=true;status.textContent=o.label('Checking checkpoint…');
  try{const raw=await o.read(id);if(ticket!==generation||!dialog.open)return;for(const row of checkpointSummary(raw)){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=o.label(row.domain);dd.textContent=String(row.count);summary.append(dt,dd);}status.textContent=o.label('Checksum and map baseline verified');try{o.checkRestore(raw);checkedId=id;restore.disabled=!o.canRestore();if(restore.disabled)notice.textContent=o.label('Start a clean session before restoring.');}catch(e){notice.textContent=o.label('Checkpoint contains unsupported restore changes.');diagnostic.hidden=false;diagnosticBody.textContent=String(e);}}
  catch(e){if(ticket===generation&&dialog.open)failure(e);}finally{if(ticket===generation)inspect.disabled=false;}
 });
 restore.addEventListener('click',async()=>{const id=checkedId;if(!id||id!==list.value||!o.canRestore()||restoring)return;const ticket=++generation;restoring=true;restore.disabled=inspect.disabled=reload.disabled=list.disabled=close.disabled=true;status.textContent=o.label('Restoring checkpoint…');try{const raw=await o.readForRestore(id);if(ticket!==generation||!dialog.open)return;o.checkRestore(raw);if(!o.canRestore())throw Error('Session no longer clean');o.restore(raw);dialog.close();}catch(e){if(ticket===generation&&dialog.open){failure(e);status.textContent=o.label('Checkpoint restoration failed');}}finally{restoring=false;list.disabled=close.disabled=reload.disabled=false;if(dialog.open){inspect.disabled=false;restore.disabled=true;}}});
 dialog.addEventListener('cancel',e=>{if(restoring)e.preventDefault();});reload.addEventListener('click',()=>void load());close.addEventListener('click',()=>{if(!restoring)dialog.close();});dialog.addEventListener('close',()=>{generation++;entries=[];clearPreview();list.replaceChildren();});
 button.addEventListener('click',()=>{if(dialog.open)return;labels();dialog.showModal();void load();});
}
