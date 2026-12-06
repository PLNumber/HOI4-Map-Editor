type Entry={id:string;manifest_present:boolean};
type Listing={entries:Entry[];skipped:number;truncated:boolean};
type Report={id:string;path:string;mod_folder:string;launcher_file:string;files:number;bytes:number;replace_paths:string[]};
type Options={label:(key:string)=>string;list:()=>Promise<Listing>;verify:(id:string)=>Promise<Report>};
export function mountExportBrowser(button:HTMLButtonElement,o:Options){
 const dialog=document.createElement('dialog');dialog.id='v-export-browser';dialog.className='checkpoint-browser';
 const heading=document.createElement('div');heading.className='checkpoint-heading';
 const title=document.createElement('h2'),reload=document.createElement('button');reload.type='button';reload.textContent='↻';heading.append(title,reload);
 const list=document.createElement('select');list.size=6;
 const status=document.createElement('p');status.setAttribute('role','status');status.className='checkpoint-status';
 const info=document.createElement('div');info.className='export-package-info';
 const counts=document.createElement('p'),instructions=document.createElement('p'),path=document.createElement('input');path.readOnly=true;path.type='text';info.append(counts,instructions,path);info.hidden=true;
 const diagnostic=document.createElement('details'),summary=document.createElement('summary'),body=document.createElement('pre');diagnostic.append(summary,body);diagnostic.hidden=true;
 const actions=document.createElement('div');actions.className='v-export-actions';
 const close=document.createElement('button'),verify=document.createElement('button');close.type=verify.type='button';verify.className='v-primary';verify.disabled=true;actions.append(close,verify);
 dialog.append(heading,list,status,info,diagnostic,actions);document.body.append(dialog);
 let generation=0,entries:Entry[]=[],notes:string[]=[];
 function label(key:string){return o.label(key);}
 function state(key:string,kind='idle'){status.textContent=label(key);status.dataset.state=kind;}
 function details(extra?:unknown){const lines=[...notes,...(extra===undefined?[]:[String(extra)])];diagnostic.hidden=!lines.length;diagnostic.open=false;body.textContent=lines.join('\n');}
 function reset(){info.hidden=true;path.value='';details();}
 function selection(){generation++;reset();const row=entries.find(e=>e.id===list.value);verify.disabled=!row?.manifest_present;state(!row?'No exported packages':row.manifest_present?'Package not yet reverified':'Legacy package: no verification manifest',row&&!row.manifest_present?'warning':'idle');}
 async function load(preferred?:string){const ticket=++generation;entries=[];notes=[];reset();list.replaceChildren();verify.disabled=reload.disabled=list.disabled=true;state('Loading exported packages…','busy');
  try{const data=await o.list();if(ticket!==generation||!dialog.open)return;entries=data.entries;notes=[data.skipped?label('Ignored incomplete or unrelated entries')+': '+data.skipped:'',data.truncated?label('Showing latest 500 packages'):''].filter(Boolean);
   for(const row of entries){const option=new Option(row.id,row.id);list.append(option);}
   list.selectedIndex=entries.length?Math.max(0,entries.findIndex(e=>e.id===preferred)):-1;list.disabled=reload.disabled=false;selection();
  }catch(error){if(ticket===generation&&dialog.open){state('Package listing failed','warning');details(error);}}
  finally{if(ticket===generation){reload.disabled=list.disabled=false;}}
 }
 list.addEventListener('change',selection);
 verify.addEventListener('click',async()=>{const id=list.value;if(!entries.some(e=>e.id===id&&e.manifest_present))return;const ticket=++generation;reset();verify.disabled=true;state('Verifying package…','busy');
  try{const report=await o.verify(id);if(ticket!==generation||!dialog.open||list.value!==id)return;if(report.id!==id)throw Error('Package identity changed');
   counts.textContent=label('Package files')+': '+report.files+' · '+(report.bytes/1048576).toFixed(2)+' MiB';
   instructions.textContent=label('Copy both items to the HOI4 mod folder:')+' '+report.launcher_file+' + '+report.mod_folder+'/';path.value=report.path;path.title=report.path;info.hidden=false;
   state('Package checksums verified','ready');if(report.replace_paths.length)details(label('Replaced directories')+': '+report.replace_paths.join(', '));
  }catch(error){if(ticket===generation&&dialog.open){state('Package verification failed','warning');details(error);}}
  finally{if(ticket===generation)verify.disabled=false;}
 });
 function open(preferred?:string){if(dialog.open)return;title.textContent=label('Exported mods');reload.title=label('Refresh packages');reload.setAttribute('aria-label',reload.title);list.setAttribute('aria-label',title.textContent);path.setAttribute('aria-label',label('Package location'));summary.textContent=label('Technical details');close.textContent=label('Close');verify.textContent=label('Verify package');dialog.showModal();void load(preferred);}
 reload.addEventListener('click',()=>void load(list.value));close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;entries=[];reset();});button.addEventListener('click',()=>open());
 return {open};
}
