import {newSharedRequest,newSharedPath,type NewSharedRequest} from './shared-script-create.ts';
import {previewSharedRemoval} from './shared-script-removal.ts';
import type {DependencyReport} from './country-dependency-report.ts';
import {sharedDraftPath,type SharedScriptDraft} from './shared-script-draft.ts';
import {guardStudioOptions} from './studio-ui.ts';
import {editorLayout} from './studio-components.ts';
import {studioDialog} from './studio-ui.ts';
import {scanSharedScripts,sharedScriptDomain,type SharedScriptRecord,type SharedScriptSource} from './shared-script-catalog.ts';
import {sharedReferenceCandidates,previewSharedRecord} from './shared-script-references.ts';
import {sharedExportRequest,type SharedExportRequest} from './shared-script-export.ts';
import {inspectModDescriptor} from './mod-descriptor.ts';
import {readCatalogSources} from './source-catalog-scan.ts';
type Inventory={root:string;files:{path:string;bytes:number;text:boolean}[];warnings:string[]};
type Selected={selection_id:number;inventory:Inventory};
type Options={label:(key:string)=>string;vanilla:()=>Promise<Inventory>;selectMod:()=>Promise<Selected|null>;readVanilla:(path:string)=>Promise<string>;readMod:(id:number,path:string)=>Promise<string>;exportScript:(request:SharedExportRequest)=>Promise<string>;exportNew:(request:NewSharedRequest)=>Promise<string>;scanUses:(id:string)=>Promise<DependencyReport>;editable:()=>boolean;drafts:()=>readonly SharedScriptDraft[];applyDraft:(draft:SharedScriptDraft)=>Promise<void>;applyDiscard:(path:string)=>void};
export function mountSharedScriptBrowser(anchor:HTMLElement,o:Options){
 o=guardStudioOptions('sharedScripts',o);
 const button=document.createElement('button');button.type='button';button.dataset.studioDomain='sharedScripts';button.textContent=o.label('Shared scripts');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='sharedScripts';studioDialog(dialog);
 const heading=document.createElement('h2'),status=document.createElement('p'),vanilla=document.createElement('button'),mod=document.createElement('button'),close=document.createElement('button');
 heading.textContent=o.label('Shared scripts');status.setAttribute('role','status');
 for(const [b,k] of [[vanilla,'Load vanilla scripts'],[mod,'Select reference mod'],[close,'Close']] as const){b.type='button';b.textContent=o.label(k);}
 const domain=document.createElement('select');domain.setAttribute('aria-label',o.label('Script domain'));
 for(const [value,name] of [['','All sources'],['scripted_effects','Scripted effects'],['scripted_triggers','Scripted triggers'],['dynamic_modifiers','Dynamic modifiers'],['on_actions','On actions']])domain.append(new Option(o.label(name),value));
 const search=document.createElement('input');search.type='search';search.placeholder=o.label('Filter entries');search.setAttribute('aria-label',search.placeholder);
 const list=document.createElement('select');list.size=16;list.setAttribute('aria-label',o.label('Entity list'));
 const count=document.createElement('small'),title=document.createElement('h3'),path=document.createElement('p'),raw=document.createElement('pre'),refs=document.createElement('pre'),diag=document.createElement('pre'),desc=document.createElement('pre');
 const editor=document.createElement('textarea');editor.rows=12;editor.spellcheck=false;editor.style.width='100%';editor.setAttribute('aria-label',o.label('Script edit preview'));
 const preview=document.createElement('button'),reset=document.createElement('button'),previewStatus=document.createElement('p'),output=document.createElement('pre');
 preview.type=reset.type='button';preview.textContent=o.label('Preview changes');reset.textContent=o.label('Reset preview');previewStatus.setAttribute('role','status');
 function details(label:string,...nodes:HTMLElement[]){const d=document.createElement('details'),s=document.createElement('summary');s.textContent=o.label(label);d.append(s,...nodes);return d;}
 const publish=document.createElement('button');publish.type='button';publish.textContent=o.label('Export standalone script');publish.disabled=true;
 const stage=document.createElement('button');stage.type='button';stage.textContent=o.label('Apply script draft');stage.disabled=true;
 const draftList=document.createElement('select'),draftRaw=document.createElement('pre'),draftRemove=document.createElement('button'),draftStatus=document.createElement('p');
 draftList.size=6;draftList.setAttribute('aria-label',o.label('Project script drafts'));draftRemove.type='button';draftRemove.textContent=o.label('Remove draft');draftStatus.setAttribute('role','status');
 function renderDrafts(){const keep=draftList.value;draftList.replaceChildren();for(const d of o.drafts())draftList.append(new Option(d.request.id+' · '+d.kind,sharedDraftPath(d)));if(Array.from(draftList.options).some(x=>x.value===keep))draftList.value=keep;else draftList.selectedIndex=draftList.options.length?0:-1;showDraft();}
 function showDraft(){const d=o.drafts().find(d=>sharedDraftPath(d)===draftList.value);draftRemove.disabled=!d||!o.editable();draftRaw.textContent=d?(d.kind==='create'?d.request.raw:d.request.replacement):'';}
 draftList.addEventListener('change',showDraft);draftRemove.addEventListener('click',()=>{try{if(!draftList.value||!window.confirm(o.label('Remove draft')+'?'))return;o.applyDiscard(draftList.value);renderDrafts();}catch(e){draftStatus.textContent=String(e);}});
 const draftBox=details('Project script drafts',draftList,draftRaw,draftRemove,draftStatus);
 const editorBox=details('Script edit preview',editor,preview,reset,stage,publish,previewStatus,output);
 const refBox=details('Textual reference candidates',refs),diagBox=details('Source diagnostics',diag),descriptorBox=details('Mod descriptor',desc);
 const scanUses=document.createElement('button'),removePreview=document.createElement('button'),useStatus=document.createElement('p'),useRows=document.createElement('pre'),removeOutput=document.createElement('pre'),removeNotice=document.createElement('small');
 scanUses.type=removePreview.type='button';scanUses.textContent=o.label('Inspect incoming references');removePreview.textContent=o.label('Preview definition removal');
 removeNotice.textContent=o.label('Text preview only. Zero matches do not prove safe deletion; DLC archives, other mods and dynamic references are not resolved.');
 useStatus.setAttribute('role','status');const removalBox=details('Removal research',removeNotice,scanUses,useStatus,useRows,removePreview,removeOutput);
 let useGeneration=0;
 scanUses.addEventListener('click',async()=>{
  const r=selected();if(!r||!vanillaLoaded||!/^([A-Za-z0-9_]{4,128})$/.test(r.id))return;
  const token=++useGeneration;scanUses.disabled=true;useStatus.textContent=o.label('Loading source catalog…');useRows.textContent='';
  try{const report=await o.scanUses(r.id);if(token!==useGeneration||!dialog.open)return;
   useStatus.textContent=report.total_hits+' · '+report.text_files+' '+o.label('Text files')+(report.limited||report.truncated||report.issue_count?' · '+o.label('Incomplete source inventory'):'');
   useRows.textContent=[...report.hits.slice(0,500).map(h=>h.path+(h.line===null?'':':'+h.line+':'+h.column)+' · '+h.kind+' · '+h.token),...report.issues.slice(0,50)].join('\n');
  }catch(e){if(token===useGeneration)useStatus.textContent=String(e);}
  finally{if(token===useGeneration)scanUses.disabled=false;}
 });
 removePreview.addEventListener('click',()=>{const r=selected();if(!r||!editablePreview)return;try{
  const source=sources.get(r.path);if(source===undefined)throw Error('Missing source');
  const next=previewSharedRemoval(source,r);removeOutput.textContent=next.slice(0,120000)+(next.length>120000?'\n…':'');
 }catch(e){removeOutput.textContent=String(e);}});
 const newDomain=document.createElement('select'),newId=document.createElement('input'),newRaw=document.createElement('textarea'),newPrepare=document.createElement('button'),newDiscard=document.createElement('button'),newPublish=document.createElement('button'),newStatus=document.createElement('p');
 newDomain.setAttribute('aria-label',o.label('Script domain'));for(const [value,name] of [['scripted_effects','Scripted effects'],['scripted_triggers','Scripted triggers'],['dynamic_modifiers','Dynamic modifiers']])newDomain.append(new Option(o.label(name),value));
 newId.placeholder=o.label('New script ID');newId.setAttribute('aria-label',newId.placeholder);
 newRaw.rows=10;newRaw.spellcheck=false;newRaw.style.width='100%';newRaw.setAttribute('aria-label',o.label('New script source'));
 for(const [b,k] of [[newPrepare,'Prepare new script'],[newDiscard,'Discard new script draft'],[newPublish,'Export standalone script']] as const){b.type='button';b.textContent=o.label(k);}
 newStatus.setAttribute('role','status');const newStage=document.createElement('button');newStage.type='button';newStage.textContent=o.label('Apply script draft');const newBox=details('New script',newDomain,newId,newPrepare,newRaw,newDiscard,newStage,newPublish,newStatus);
 let newDraft:{domain:string;id:string}|undefined,vanillaLoaded=false;
 function syncNew(){const enabled=vanillaLoaded&&editablePreview&&!loading&&!publishing;newPrepare.disabled=!enabled||!!newDraft;newDomain.disabled=newId.disabled=!!newDraft||!enabled;newRaw.disabled=newPublish.disabled=!enabled||!newDraft;newDiscard.disabled=publishing||!newDraft;newStage.disabled=!enabled||!newDraft||!o.editable();}
 function discardNew(){newDraft=undefined;newRaw.value='';newId.value='';newStatus.textContent='';syncNew();}
 newPrepare.addEventListener('click',()=>{if(!vanillaLoaded||!editablePreview||newDraft)return;try{
  const request=newSharedRequest(newDomain.value,newId.value,newId.value+' = {\n}',records,true);
  newDraft={domain:request.domain,id:request.id};newRaw.value=request.raw;newStatus.textContent=newSharedPath(request);syncNew();
 }catch(e){newStatus.textContent=String(e);}});
 newDiscard.addEventListener('click',()=>{if(!publishing&&newDraft&&window.confirm(o.label('Discard new script draft?')))discardNew();});
 newPublish.addEventListener('click',async()=>{if(!newDraft||publishing||!vanillaLoaded||!editablePreview)return;try{
  const request=newSharedRequest(newDraft.domain,newDraft.id,newRaw.value,records,true);
  if(!window.confirm(o.label('Export one native script file as a separate mod? Game behavior is not verified.')))return;
  publishing=true;vanilla.disabled=mod.disabled=publish.disabled=true;syncNew();
  const result=await o.exportNew(request);if(dialog.open)newStatus.textContent=result;
 }catch(e){if(dialog.open)newStatus.textContent=String(e);}
 finally{publishing=false;vanilla.disabled=mod.disabled=false;syncNew();publish.disabled=!selected()||!editablePreview||selected()?.layerId!=='vanilla'||selected()?.domain==='on_actions';}});
 newStage.addEventListener('click',async()=>{if(!newDraft||publishing||!vanillaLoaded||!editablePreview||!o.editable())return;try{const request=newSharedRequest(newDraft.domain,newDraft.id,newRaw.value,records,true);await o.applyDraft({kind:'create',request});discardNew();renderDrafts();draftStatus.textContent=o.label('Script draft applied');}catch(e){newStatus.textContent=String(e);}});
 let records:SharedScriptRecord[]=[],sources=new Map<string,string>(),ticket=0,loading=false,editablePreview=false,publishing=false;
 function selected(){return list.selectedIndex<0?undefined:records[Number(list.value)];}
 function inspect(){
  const r=selected();useGeneration++;useStatus.textContent='';useRows.textContent='';removeOutput.textContent='';scanUses.disabled=!r||!vanillaLoaded||!/^([A-Za-z0-9_]{4,128})$/.test(r.id);removePreview.disabled=!r||!editablePreview||r.domain==='on_actions';title.textContent=r?.id??'—';path.textContent=r?r.layerId+' · '+r.path:'';raw.textContent=r?.raw??'';
  editor.value=r?.raw??'';const staged=r&&o.drafts().find(d=>d.kind==='replace'&&d.request.path===r.path&&d.request.id===r.id);if(staged?.kind==='replace')editor.value=staged.request.replacement;stage.disabled=!r||!editablePreview||r.layerId!=='vanilla'||r.domain==='on_actions'||!o.editable();publish.disabled=publishing||!r||!editablePreview||r.layerId!=='vanilla'||r.domain==='on_actions';preview.disabled=!r||!editablePreview;reset.disabled=!r;editor.disabled=!r||!editablePreview;output.textContent='';previewStatus.textContent=o.label('Preview only — not saved or exported');
  refs.textContent='';if(!r)return;
  try{const rootSource=sources.get(r.path);if(rootSource===undefined)return;
   const parsed=sharedReferenceCandidates(r.raw,records,r.start).filter(x=>x.offset!==r.start);
   refs.textContent=parsed.map(x=>x.domain+' · '+x.id+' · '+x.candidates.length+' → '+x.candidates.map(c=>c.path).join(', ')).join('\n');
  }catch(e){refs.textContent=String(e);}
 }
 function render(){
  const old=list.value;list.replaceChildren();let total=0,shown=0;
  const q=search.value.trim().toLowerCase();
  for(const [i,r] of records.entries()){
   if(domain.value&&domain.value!==r.domain)continue;
   if(q&&!(r.id+' '+r.path).toLowerCase().includes(q))continue;
   total++;if(shown>=500)continue;shown++;list.append(new Option(r.id+' · '+r.domain,String(i)));
  }
  count.textContent=shown+' / '+total;
  if(Array.from(list.options).some(x=>x.value===old))list.value=old;else list.selectedIndex=list.options.length?0:-1;
  inspect();
 }
 function clear(){vanillaLoaded=false;discardNew();records=[];sources.clear();editablePreview=false;syncNew();desc.textContent='';diag.textContent='';render();}
 async function load(reference:boolean){
  if(loading||publishing)return;if(newDraft&&!window.confirm(o.label('Discard new script draft?')))return;loading=true;const current=++ticket;clear();vanilla.disabled=mod.disabled=true;status.textContent=o.label('Loading source catalog…');
  const active=()=>ticket===current&&dialog.open;
  try{
   const chosen=reference?await o.selectMod():null;if(!active())return;
   if(reference&&!chosen){status.textContent=o.label('Read only');return;}
   const inv=chosen?chosen.inventory:await o.vanilla();if(!active())return;
   const read=chosen?(p:string)=>o.readMod(chosen.selection_id,p):o.readVanilla;
   const paths=inv.files.filter(f=>f.text&&sharedScriptDomain(f.path)!==undefined).map(f=>f.path);
   if(paths.length>5000)throw Error('Shared script file limit');
   const readResult=await readCatalogSources(paths,read,160*1024*1024,active);if(!active())return;
   const sourceList:SharedScriptSource[]=readResult.value.map(s=>({...s,layerId:reference?'reference':'vanilla'}));
   const scan=scanSharedScripts(sourceList);const diagnostics=[...inv.warnings,...readResult.diagnostics,...scan.diagnostics];
   if(chosen&&inv.files.some(f=>f.path==='descriptor.mod')){
    try{const d=inspectModDescriptor(await read('descriptor.mod'));if(!active())return;desc.textContent=d.raw;diagnostics.push(...d.diagnostics);}
    catch(e){diagnostics.push('descriptor.mod: '+String(e));}
   }
   if(!active())return;records=scan.records;sources=new Map(sourceList.map(s=>[s.path,s.raw]));
   editablePreview=readResult.complete&&scan.complete&&diagnostics.length===0;vanillaLoaded=!reference;
   diag.textContent=diagnostics.join('\n');diagBox.open=diagnostics.length>0;
   status.textContent=records.length+' · '+scan.recognizedFiles+' / '+paths.length+' · '+o.label(editablePreview?(reference?'Read only':'Script source loaded'):'Incomplete source inventory');
   render();
  }catch(e){if(active())status.textContent=String(e);}
  finally{if(ticket===current){loading=false;vanilla.disabled=mod.disabled=false;syncNew();}}
 }
 preview.addEventListener('click',()=>{const r=selected();if(!r||!editablePreview)return;try{const source=sources.get(r.path);if(source===undefined)throw Error('Missing source');
  const next=previewSharedRecord(source,r,editor.value);output.textContent=next.slice(0,120000)+(next.length>120000?'\n…':'');previewStatus.textContent=o.label('Preview only — not saved or exported');
 }catch(e){output.textContent='';previewStatus.textContent=String(e);}});
 stage.addEventListener('click',async()=>{const r=selected();if(!r||!editablePreview||!o.editable())return;try{const original=sources.get(r.path);if(original===undefined)throw Error('Missing source');await o.applyDraft({kind:'replace',request:sharedExportRequest(original,r,editor.value)});renderDrafts();previewStatus.textContent=o.label('Script draft applied');}catch(e){previewStatus.textContent=String(e);}});
 publish.addEventListener('click',async()=>{const r=selected();if(!r||!editablePreview||publishing)return;
  try{const original=sources.get(r.path);if(original===undefined)throw Error('Missing source');
   const request=sharedExportRequest(original,r,editor.value);
   if(!window.confirm(o.label('Export one native script file as a separate mod? Game behavior is not verified.')))return;
   publishing=true;publish.disabled=true;vanilla.disabled=mod.disabled=true;syncNew();
   const path=await o.exportScript(request);if(dialog.open)previewStatus.textContent=path;
  }catch(e){if(dialog.open)previewStatus.textContent=String(e);}
  finally{publishing=false;vanilla.disabled=mod.disabled=false;syncNew();publish.disabled=!selected()||!editablePreview||selected()?.layerId!=='vanilla'||selected()?.domain==='on_actions';}
 });
 reset.addEventListener('click',inspect);list.addEventListener('change',inspect);domain.addEventListener('change',render);search.addEventListener('input',render);
 vanilla.addEventListener('click',()=>void load(false));mod.addEventListener('click',()=>void load(true));close.addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{ticket++;loading=false;vanilla.disabled=mod.disabled=false;clear();});
 const rawBox=details('Raw source',raw);rawBox.open=true;
 editorLayout(dialog,o.label,{heading,status,navigation:[vanilla,mod,domain,search,list,count],content:[title,path,rawBox,refBox,editorBox,newBox,draftBox,removalBox,descriptorBox,diagBox],close});document.body.append(dialog);
 syncNew();button.addEventListener('click',()=>{dialog.show();renderDrafts();void load(false);});
}
