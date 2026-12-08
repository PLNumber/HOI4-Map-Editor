import {stagedSpriteOptions} from './content-gfx-links.ts';
import type {GfxDraft} from './gfx-draft.ts';
import {scanIdeas,ideaRecords,directIdeaReferences,ideaCountryMatches,type IdeaRecord,type IdeaRecruitment} from './idea-catalog.ts';
import {scanCatalogRecords,readCatalogSources} from './source-catalog-scan.ts';
import {editorLayout} from './studio-components.ts';
import {contentLocalisationPanel,contentLocOverrides} from './content-localisation-panel.ts';
import {contentScriptPanel} from './content-script-panel.ts';
import {SourcePreviewFiles} from './source-preview-files.ts';
import {ideaPreviewFields,previewIdeaChange} from './idea-preview-edit.ts';
import {studioDialog,guardStudioOptions} from './studio-ui.ts';
import {contentPath,patchContent,stagedContentInsertion,type ContentDraft,type ContentChange} from './content-draft.ts';
import {matchesStudioSearch} from './studio-search-model.ts';
import {entityImagePreview,type PreviewAsset} from './entity-image-preview.ts';
import {emptyEntityDisplayCatalog,resolveEntityDisplayName,type EntityDisplayCatalog,type DisplayLanguage} from './display-localisation.ts';
type Options={drafts:()=>readonly ContentDraft[];gfxDrafts:()=>readonly GfxDraft[];editable:()=>boolean;applyContent:(path:string,original:string,change:ContentChange,restore?:boolean)=>Promise<void>;label:(s:string)=>string;paths:()=>readonly string[];read:(path:string)=>Promise<string>;loadImage:(reference:string)=>Promise<PreviewAsset>;displayLanguage:()=>DisplayLanguage;loadNames:()=>Promise<{catalog:EntityDisplayCatalog;diagnostics:string[]}>;countries:()=>readonly string[];name:(tag:string)=>string};
export function mountIdeaBrowser(anchor:HTMLElement,o:Options){
 o=guardStudioOptions('ideas',o);
 const button=document.createElement('button');button.type='button';button.dataset.studioDomain='ideas';button.textContent=o.label('Ideas and national spirits');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='ideas';studioDialog(dialog);
 const heading=document.createElement('h2'),status=document.createElement('p'),country=document.createElement('select'),category=document.createElement('select'),search=document.createElement('input'),list=document.createElement('select'),prev=document.createElement('button'),next=document.createElement('button'),pageLabel=document.createElement('small'),paging=document.createElement('div'),close=document.createElement('button');
 heading.textContent=o.label('Ideas and national spirits');status.setAttribute('role','status');country.setAttribute('aria-label',o.label('Initial idea country'));category.setAttribute('aria-label',o.label('Idea category'));search.type='search';search.placeholder=o.label('Filter entries');search.setAttribute('aria-label',search.placeholder);list.size=12;list.setAttribute('aria-label',o.label('Ideas and national spirits'));prev.type=next.type=close.type='button';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label',o.label('Previous page'));next.setAttribute('aria-label',o.label('Next page'));close.textContent=o.label('Close');paging.style.display='grid';paging.style.gridTemplateColumns='auto 1fr auto';paging.style.alignItems='center';paging.style.gap='6px';pageLabel.style.textAlign='center';paging.append(prev,pageLabel,next);
 const title=document.createElement('h3'),meta=document.createElement('small'),pictureNote=document.createElement('small'),image=entityImagePreview(o.label,o.loadImage,80,80),fields=document.createElement('dl'),raw=document.createElement('details'),summary=document.createElement('summary'),script=document.createElement('pre'),warning=document.createElement('small');summary.textContent=o.label('Raw source');script.style.whiteSpace='pre-wrap';script.style.overflowWrap='anywhere';raw.append(summary,script);warning.textContent=o.label('Direct initial idea references only — runtime ownership not inferred');for(const line of [meta,warning,pictureNote]){line.style.display='block';line.style.marginBottom='4px';line.style.overflowWrap='anywhere';}
 let records:IdeaRecord[]=[],references=new Map<string,IdeaRecruitment[]>(),names=emptyEntityDisplayCatalog(),page=0,generation=0;const previews=new SourcePreviewFiles();let previewReady=false,busy=false;const originals=new Map<string,string>();
 const draft=(path:string)=>o.drafts().find(d=>d.path===path);
 function loadPreviews(sources:readonly {path:string;raw:string}[]){originals.clear();for(const item of sources)originals.set(item.path,item.raw);previews.load(sources.map(item=>{const staged=draft(item.path);if(staged&&staged.original!==item.raw)throw Error('Stale staged content source');return {path:item.path,raw:staged?.modified??item.raw};}));}
 function canStage(path:string,change:ContentChange){const base=originals.get(path);if(busy||!previewReady||!o.editable()||base===undefined||!contentPath(path,change.kind))return false;try{patchContent(draft(path)?.modified??base,change);return true;}catch{return false;}}
 const edit=document.createElement('details'),editTitle=document.createElement('summary'),field=document.createElement('select'),value=document.createElement('input'),apply=document.createElement('button'),reset=document.createElement('button'),editStatus=document.createElement('p');editTitle.textContent=o.label('Idea edit preview');field.setAttribute('aria-label',o.label('Idea field'));value.setAttribute('aria-label',o.label('Value'));const picturePicker=document.createElement('select');picturePicker.setAttribute('aria-label',o.label('Project sprites'));picturePicker.addEventListener('change',()=>{if(picturePicker.value)value.value=picturePicker.value;});value.type='text';value.inputMode='decimal';apply.type=reset.type='button';apply.textContent=o.label('Preview changes');reset.textContent=o.label('Reset file preview');editStatus.setAttribute('role','status');const stage=document.createElement('button'),restore=document.createElement('button');stage.type=restore.type='button';stage.textContent=o.label('Apply to project');restore.textContent=o.label('Restore project field');edit.append(editTitle,field,value,picturePicker,apply,reset,stage,restore,editStatus);
 let editableFields:{key:string;value:string}[]=[];
 function selectedRecord(){return list.selectedIndex<0?undefined:records[Number(list.value)];}
 function changeFor(r:IdeaRecord,key:string,v:string):ContentChange{return {kind:'idea',container:r.category,id:r.id,field:key,value:v};}
 const author=document.createElement('details'),authorTitle=document.createElement('summary'),authorId=document.createElement('input'),authorPicture=document.createElement('input'),authorSprites=document.createElement('select'),authorCreate=document.createElement('button'),authorDuplicate=document.createElement('button'),authorRemove=document.createElement('button'),authorStatus=document.createElement('p');
 authorTitle.textContent=o.label('Create or duplicate national spirit');authorId.type=authorPicture.type='text';authorId.maxLength=128;authorPicture.maxLength=124;authorId.placeholder='TAG_new_spirit';authorPicture.placeholder='GFX_idea_…';
 author.append(authorTitle);
 for(const [key,input] of [['New national spirit ID',authorId],['Picture reference',authorPicture]] as const){const l=document.createElement('label');l.textContent=o.label(key)+' ';input.setAttribute('aria-label',o.label(key));l.append(input);author.append(l);}
 authorSprites.setAttribute('aria-label',o.label('Project sprites'));authorSprites.addEventListener('change',()=>{if(authorSprites.value)authorPicture.value=authorSprites.value;});
 authorCreate.type=authorDuplicate.type=authorRemove.type='button';authorRemove.textContent=o.label('Remove project-created entry');authorCreate.textContent=o.label('Create national spirit');authorDuplicate.textContent=o.label('Duplicate selected national spirit');authorStatus.setAttribute('role','status');author.append(authorSprites,authorCreate,authorDuplicate,authorRemove,authorStatus);
 function authorControls(){const r=selectedRecord(),allowed=!!(r?.category==='country'&&previewReady&&!r.issues.includes('Duplicate idea identity')&&o.editable()&&!busy);
  author.hidden=r?.category!=='country';authorCreate.disabled=authorDuplicate.disabled=!allowed;authorRemove.disabled=!(allowed&&r&&stagedContentInsertion(o.drafts(),r.path,'idea',r.category,r.id));
  authorSprites.replaceChildren(new Option(o.label('Project sprites'),''));
  for(const choice of stagedSpriteOptions(o.gfxDrafts(),'idea','GFX_'))authorSprites.append(new Option(choice.name,choice.value));
  authorSprites.hidden=authorSprites.options.length<=1;
 }
 function refreshRecords(){const effective=[...originals].map(([path,raw])=>({path,raw:draft(path)?.modified??raw}));const scan=scanIdeas(effective);if(!scan.complete)throw Error('Incomplete staged idea catalog');records=scan.value;}
 async function saveInsertion(duplicate:boolean){
  const r=selectedRecord();if(!r||r.category!=='country'||!previewReady||!o.editable()||busy||r.issues.includes('Duplicate idea identity'))return;
  const base=originals.get(r.path);if(base===undefined)return;
  const id=authorId.value.trim(),change:ContentChange={kind:'idea',container:'country',id,field:duplicate?'idea_duplicate':'idea_create',value:duplicate?r.id:authorPicture.value.trim()};
  try{if(records.some(n=>n.id.toLowerCase()===id.toLowerCase()))throw Error(o.label('Idea ID already exists'));patchContent(draft(r.path)?.modified??base,change);}catch(e){authorStatus.textContent=String(e);return;}
  if(previews.dirty(r.path)&&!window.confirm(o.label('Discard temporary previews for this file?')))return;
  const ticket=generation;busy=true;authorControls();stageControls();
  try{
   await o.applyContent(r.path,base,change);if(ticket!==generation||!dialog.open)return;
   previews.rebase(r.path,draft(r.path)?.modified??base);refreshRecords();
   country.value='';category.value='country';search.value=id;render(true);
   const index=records.findIndex(n=>n.path===r.path&&n.category==='country'&&n.id===id);
   if([...list.options].some(opt=>opt.value===String(index))){list.value=String(index);inspect();}
   authorId.value='';authorStatus.textContent=o.label('Project content updated');
  }catch(e){if(ticket===generation)authorStatus.textContent=String(e);}
  finally{busy=false;if(ticket===generation){authorControls();stageControls();}}
 }
 async function removeInsertedIdea(){
  const r=selectedRecord();if(!r||busy||!previewReady||!o.editable())return;
  const insertion=stagedContentInsertion(o.drafts(),r.path,'idea',r.category,r.id),base=originals.get(r.path);if(!insertion||base===undefined)return;
  if(!window.confirm(o.label('Remove project-created entry?')))return;
  if(previews.dirty(r.path)&&!window.confirm(o.label('Discard temporary previews for this file?')))return;
  const ticket=generation;busy=true;authorControls();stageControls();
  try{await o.applyContent(r.path,base,insertion,true);if(ticket!==generation||!dialog.open)return;previews.rebase(r.path,draft(r.path)?.modified??base);refreshRecords();search.value='';render(true);authorStatus.textContent=o.label('Project content updated');}
  catch(e){if(ticket===generation)authorStatus.textContent=String(e);}
  finally{busy=false;if(ticket===generation){authorControls();stageControls();}}
 }
 authorRemove.addEventListener('click',()=>void removeInsertedIdea());
 authorCreate.addEventListener('click',()=>void saveInsertion(false));authorDuplicate.addEventListener('click',()=>void saveInsertion(true));
 function stageControls(){const r=selectedRecord(),f=editableFields.find(f=>f.key===field.value);stage.disabled=!(r&&f&&canStage(r.path,changeFor(r,f.key,f.value))&&!r.issues.includes('Duplicate idea identity'));restore.disabled=!(r&&f&&!busy&&o.editable()&&draft(r.path)?.changes.some(c=>c.container===r.category&&c.id===r.id&&c.field===f.key));}
 function showField(){value.value=editableFields.find(f=>f.key===field.value)?.value??'';value.inputMode=field.value==='picture'?'text':'decimal';picturePicker.replaceChildren(new Option(o.label('Project sprites'),''));if(field.value==='picture')for(const choice of stagedSpriteOptions(o.gfxDrafts(),'idea',value.value))picturePicker.append(new Option(choice.name,choice.value));picturePicker.hidden=picturePicker.options.length<=1;apply.disabled=!field.value;stageControls();}
 async function stageField(revert:boolean){const r=selectedRecord(),key=field.value;if(!r||!key||busy||!o.editable())return;const base=originals.get(r.path);if(base===undefined)return;if(previews.dirty(r.path)&&!window.confirm(o.label('Discard temporary previews for this file?')))return;const ticket=generation;busy=true;stageControls();try{await o.applyContent(r.path,base,changeFor(r,key,value.value.trim()),revert);if(ticket!==generation||!dialog.open)return;previews.rebase(r.path,draft(r.path)?.modified??base);inspect();if(selectedRecord()===r){field.value=key;showField();}editStatus.textContent=o.label('Project content updated');}catch(e){if(ticket===generation)editStatus.textContent=String(e);}finally{busy=false;if(ticket===generation)stageControls();}}
 stage.addEventListener('click',()=>void stageField(false));restore.addEventListener('click',()=>void stageField(true));
 field.addEventListener('change',showField);
 apply.addEventListener('click',()=>{const r=selectedRecord();if(!r||!previewReady||r.issues.includes('Duplicate idea identity')||!field.value)return;try{const key=field.value,current=previews.current(r.path),next=previewIdeaChange(current,r.category,r.id,key,value.value.trim());previews.update(r.path,current,next);inspect();field.value=key;showField();}catch(e){editStatus.textContent=String(e);}});
 reset.addEventListener('click',()=>{const r=selectedRecord();if(r)previews.reset(r.path);inspect();});
 const locPanel=contentLocalisationPanel(o,'idea',()=>{const r=selectedRecord();if(r){const opt=list.options[list.selectedIndex];const name=display(r.id);if(opt)opt.textContent=(name===r.id?r.id:name+' · '+r.id)+(r.issues.length?' ⚠':'');}inspect();});
 const scriptPanel=contentScriptPanel('idea',{label:o.label,drafts:o.drafts,editable:()=>previewReady&&!busy&&o.editable(),save:async(t,c,revert)=>{
  if(busy||!previewReady||!o.editable())throw Error('Project editing unavailable');
  if(previews.dirty(t.path)&&!window.confirm(o.label('Discard temporary previews for this file?')))throw Error(o.label('Cancelled'));
  const ticket=generation;busy=true;
  try{await o.applyContent(t.path,t.original,c,revert);if(ticket!==generation||!dialog.open)return;previews.rebase(t.path,draft(t.path)?.modified??t.original);}
  finally{busy=false;if(ticket===generation&&dialog.open)inspect();}
 }});
 const display=(id:string)=>resolveEntityDisplayName(id,o.displayLanguage(),names,contentLocOverrides(o.drafts(),'idea'))??id;
 function inspect(){const original=selectedRecord();let record=original;editableFields=[];field.replaceChildren();if(original&&previewReady&&!original.issues.includes('Duplicate idea identity')){try{const current=previews.current(original.path);if(previews.dirty(original.path)||draft(original.path))record=ideaRecords({path:original.path,raw:current}).find(r=>r.id===original.id&&r.category===original.category)??original;editableFields=ideaPreviewFields(current,original.category,original.id);}catch{/* unsupported entries remain read-only */}}for(const f of editableFields)field.append(new Option(o.label(f.key),f.key));showField();authorControls();edit.hidden=!record;reset.disabled=!original||!previews.dirty(original.path);editStatus.textContent=o.label('Preview only — not saved or exported')+' · '+previews.count()+' '+o.label('Modified preview files');locPanel.target(record?.id??'');const base=record&&originals.get(record.path);scriptPanel.target(record?.category==='country'&&!record.issues.includes('Duplicate idea identity')&&base!==undefined?{path:record.path,container:record.category,id:record.id,original:base}:undefined);title.textContent=record?display(record.id):'—';title.title=record?.id??'';meta.textContent=record?[record.category,record.path,...record.issues.map(o.label)].join(' · '):'';image.reset();pictureNote.textContent='';fields.replaceChildren();script.textContent=record?.raw??'';if(!record)return;
  const refs=references.get(record.id)??[],rows:[string,string][]=[['Initial idea country',refs.map(r=>r.tag+' · '+o.name(r.tag)).filter((x,i,a)=>a.indexOf(x)===i).join(', ')||'—'],['Picture reference',record.picture??'—']];
  rows.push(...record.fields.filter(f=>f.key!=='picture').map(f=>[f.key,f.raw] as [string,string]));
  for(const [key,value] of rows){const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=o.label(key);dd.textContent=value;dd.style.whiteSpace='pre-wrap';dd.style.overflowWrap='anywhere';fields.append(dt,dd);}
  if(record.candidate){pictureNote.textContent=record.candidate+(record.picture&&record.candidate===record.picture?'':' · '+o.label('Image candidate — naming convention'));image.set([{label:record.id,reference:record.candidate}]);}
 }
 function render(reset=false){if(reset)page=0;const matches=records.map((r,i)=>({r,i})).filter(({r})=>(!category.value||r.category===category.value)&&ideaCountryMatches(r.id,country.value,references)&&matchesStudioSearch(search.value,r.id,display(r.id),r.path));const pages=Math.max(1,Math.ceil(matches.length/150));page=Math.max(0,Math.min(page,pages-1));list.replaceChildren();for(const {r,i} of matches.slice(page*150,(page+1)*150)){const name=display(r.id);list.append(new Option((name===r.id?r.id:name+' · '+r.id)+(r.issues.length?' ⚠':''),String(i)));}list.selectedIndex=list.options.length?0:-1;prev.disabled=page===0;next.disabled=page+1>=pages;pageLabel.textContent=(page+1)+' / '+pages+' · '+matches.length;inspect();}
 function filters(){country.replaceChildren(new Option(o.label('All countries'),''),new Option(o.label('No direct initial idea reference'),'none'));for(const tag of [...new Set([...o.countries(),...[...references.values()].flatMap(rs=>rs.map(r=>r.tag))])].sort()){const name=o.name(tag);country.append(new Option(name===tag?tag:name+' · '+tag,tag));}category.replaceChildren(new Option(o.label('All idea categories'),''));for(const group of [...new Set(records.map(r=>r.category))].sort())category.append(new Option(group==='country'?o.label('National spirits')+' · country':group,group));}
 country.addEventListener('change',()=>render(true));category.addEventListener('change',()=>render(true));search.addEventListener('input',()=>render(true));list.addEventListener('change',inspect);prev.addEventListener('click',()=>{page--;render();});next.addEventListener('click',()=>{page++;render();});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;records=[];locPanel.clear();references.clear();previews.clear();originals.clear();previewReady=false;list.replaceChildren();inspect();});
 editorLayout(dialog,o.label,{heading,status,navigation:[country,category,search,list,paging],content:[title,meta,warning,pictureNote,image.root,author,locPanel.root,scriptPanel.root,edit,fields,raw],close});document.body.append(dialog);
 button.addEventListener('click',async()=>{dialog.show();const ticket=++generation;const active=()=>ticket===generation&&dialog.open;records=[];references.clear();previews.clear();originals.clear();previewReady=false;names=emptyEntityDisplayCatalog();search.value='';filters();render(true);status.textContent=o.label('Loading source catalog…');try{
  const paths=o.paths(),ideaPaths=paths.filter(p=>/^common\/ideas\/.+\.txt$/i.test(p)),historyPaths=paths.filter(p=>/^history\/countries\/.+\.txt$/i.test(p));if(!ideaPaths.length||ideaPaths.length>2000||historyPaths.length>4000)throw Error('Idea source inventory unavailable or exceeds limits');
  const read=await readCatalogSources(ideaPaths,o.read,160*1024*1024,active),scan=scanIdeas(read.value),history=await readCatalogSources(historyPaths,o.read,80*1024*1024,active),refs=scanCatalogRecords(history.value,directIdeaReferences);if(!active())return;
  records=scan.value;loadPreviews(read.value);previewReady=read.complete&&scan.complete;if(previewReady)refreshRecords();for(const ref of refs.value){const list=references.get(ref.id)??[];list.push(ref);references.set(ref.id,list);}let nameDiagnostics:string[]=[];try{const found=await o.loadNames();if(!active())return;names=found.catalog;nameDiagnostics=found.diagnostics;}catch(e){nameDiagnostics=[String(e)];}if(!active())return;
  filters();render(true);const diagnostics=[...read.diagnostics,...scan.diagnostics,...history.diagnostics,...refs.diagnostics,...nameDiagnostics];status.textContent=records.length+' · '+o.label(previewReady&&o.editable()?'Bounded content editing':'Read only')+(!read.complete||!scan.complete||!history.complete||!refs.complete||diagnostics.length?' · '+o.label('Incomplete source inventory'):'');status.title=diagnostics.join('\n');
 }catch(e){if(active())status.textContent=String(e);}});
}
