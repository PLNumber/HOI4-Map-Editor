import {sourceIdeologyIds,validateIdeologyDrafts,MAX_IDEOLOGY_TYPES,type IdeologyDraft,type IdeologyTypeDraft} from './ideology-create.ts';
import {ideologyColorTargets,type IdeologyColorEdit,type IdeologyColorTarget} from './ideology-color.ts';
type Options={colorEdits:()=>readonly IdeologyColorEdit[];applyColor:(edit:IdeologyColorEdit)=>void;label:(s:string)=>string;paths:()=>readonly string[];readOriginal:(path:string)=>Promise<string>;drafts:()=>readonly IdeologyDraft[];editable:()=>boolean;apply:(source:ReturnType<typeof sourceIdeologyIds>,drafts:IdeologyDraft[])=>void};
export function mountIdeologyBrowser(anchor:HTMLElement,o:Options){
 const button=document.createElement('button');button.type='button';button.textContent=o.label('Ideologies');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.style.width='min(760px,90vw)';dialog.style.maxHeight='85vh';
 const title=document.createElement('h2');title.textContent=o.label('Ideology authoring');
 const note=document.createElement('p');note.setAttribute('role','status');const list=document.createElement('select');list.size=10;list.style.width='100%';
 const form=document.createElement('form');const fields=(label:string,type='text',parent:HTMLElement=form)=>{const l=document.createElement('label');l.style.display='block';l.textContent=o.label(label)+' ';const i=document.createElement('input');i.type=type;i.required=true;i.maxLength=100;l.append(i);parent.append(l);return i;};
 const id=fields('Ideology group ID'),name=fields('Ideology name'),description=fields('Ideology description'),color=fields('Ideology color','color');
 const types=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent=o.label('Ideology types');types.append(legend);
 const typeRows=document.createElement('div');types.append(typeRows);
 const addType=document.createElement('button');addType.type='button';addType.textContent=o.label('Add ideology type');types.append(addType);form.append(types);
 const rows=new Map<HTMLElement,{id:HTMLInputElement;name:HTMLInputElement;description:HTMLInputElement;remove:HTMLButtonElement}>();
 function syncTypes(){addType.disabled=rows.size>=MAX_IDEOLOGY_TYPES;for(const r of rows.values())r.remove.disabled=rows.size<=1;}
 function appendType(value?:IdeologyTypeDraft){
  if(rows.size>=MAX_IDEOLOGY_TYPES)return;
  const row=document.createElement('fieldset');const id=fields('Ideology type ID','text',row),name=fields('Ideology type name','text',row),description=fields('Ideology type description','text',row);
  id.maxLength=64;id.value=value?.id??'';name.value=value?.name??'';description.value=value?.description??'';
  const remove=document.createElement('button');remove.type='button';remove.textContent=o.label('Remove ideology type');row.append(remove);
  remove.addEventListener('click',()=>{if(rows.size<=1)return;rows.delete(row);row.remove();syncTypes();});
  rows.set(row,{id,name,description,remove});typeRows.append(row);syncTypes();
 }
 addType.addEventListener('click',()=>appendType());
 const save=document.createElement('button');save.type='submit';save.textContent=o.label('Apply');
 const remove=document.createElement('button');remove.type='button';remove.textContent=o.label('Remove draft');
 const add=document.createElement('button');add.type='button';add.textContent=o.label('Create ideology');
 const close=document.createElement('button');close.type='button';close.textContent=o.label('Close');
 const originalForm=document.createElement('form');originalForm.hidden=true;
 const target=document.createElement('select');target.setAttribute('aria-label',o.label('Existing ideology color target'));const originalColor=document.createElement('input');originalColor.type='color';originalColor.setAttribute('aria-label',o.label('Ideology color'));const applyColor=document.createElement('button');applyColor.type='submit';applyColor.textContent=o.label('Apply');originalForm.append(target,originalColor,applyColor);
 let originals=new Map<string,string>(),colorTargets:IdeologyColorTarget[]=[],originalPath:string|undefined;
 let source:ReturnType<typeof sourceIdeologyIds>|undefined,selected:string|undefined,generation=0;
 function showColor(){const entry=colorTargets[Number(target.value)];if(!entry||!originalPath)return;originalColor.value=o.colorEdits().find(e=>e.path===originalPath&&e.group===entry.group&&e.typeId===entry.typeId)?.color??entry.color;}
 target.addEventListener('change',showColor);
 originalForm.addEventListener('submit',e=>{e.preventDefault();const entry=colorTargets[Number(target.value)];if(!entry||!originalPath||!o.editable())return;const raw=originals.get(originalPath);if(raw===undefined)return;try{o.applyColor({path:originalPath,original:raw,group:entry.group,typeId:entry.typeId,color:originalColor.value});note.textContent=o.label('Ideology draft saved');showColor();}catch(err){note.textContent=String(err);}});
 function selectOriginal(group:string){if(!source||!o.editable()||source.groups.filter(x=>x.toLowerCase()===group.toLowerCase()).length!==1)return;const matches=[...originals].filter(([,raw])=>sourceIdeologyIds([raw]).groups.includes(group));if(matches.length!==1)return;const [path,raw]=matches[0];colorTargets=ideologyColorTargets(raw,group);if(!colorTargets.length){note.textContent=o.label('No supported existing ideology color');return;}originalPath=path;target.replaceChildren();colorTargets.forEach((entry,i)=>{const opt=document.createElement('option');opt.value=String(i);opt.textContent=entry.typeId??o.label('Ideology group color');target.append(opt);});originalForm.hidden=false;showColor();}

 function reset(){selected=undefined;originalForm.hidden=true;originalPath=undefined;colorTargets=[];form.hidden=true;remove.hidden=true;id.readOnly=false;id.value=name.value=description.value='';color.value='#527ca0';rows.clear();typeRows.replaceChildren();appendType();}
 function render(){list.replaceChildren();if(!source)return;const reg=validateIdeologyDrafts(source,o.drafts());for(const e of reg.list('ideology')){const option=document.createElement('option');option.value=e.id;option.textContent=e.id+(e.label?' · '+e.label:'')+(e.origin==='draft'?' · '+o.label('Draft'):'');list.append(option);}add.disabled=!o.editable();reset();}
 list.addEventListener('change',()=>{reset();const d=o.drafts().find(d=>d.id===list.value);if(!d){selectOriginal(list.value);return;}if(!o.editable())return;selected=d.id;id.value=d.id;id.readOnly=true;name.value=d.name;description.value=d.description;color.value=d.color;rows.clear();typeRows.replaceChildren();for(const ty of d.types)appendType(ty);form.hidden=false;remove.hidden=false;});
 add.addEventListener('click',()=>{reset();if(source&&o.editable())form.hidden=false;});
 form.addEventListener('submit',e=>{e.preventDefault();if(!source||!o.editable())return;try{const d={id:id.value.trim(),name:name.value.trim(),description:description.value.trim(),color:color.value,types:[...rows.values()].map(r=>({id:r.id.value.trim(),name:r.name.value.trim(),description:r.description.value.trim()}))};const next=[...o.drafts().filter(x=>x.id!==selected),d];validateIdeologyDrafts(source,next);o.apply(source,next);render();note.textContent=o.label('Ideology draft saved');}catch(err){note.textContent=String(err);}});
 remove.addEventListener('click',()=>{if(!source||!selected||!o.editable())return;try{o.apply(source,o.drafts().filter(d=>d.id!==selected));render();}catch(err){note.textContent=String(err);}});
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;});
 button.addEventListener('click',async()=>{dialog.showModal();const ticket=++generation;source=undefined;originals=new Map();reset();list.replaceChildren();add.disabled=true;note.textContent=o.label('Loading ideology definitions…');try{const paths=o.paths().filter(p=>/^common\/ideologies\/[^/\\:]+\.txt$/i.test(p));if(!paths.length||paths.length>500||o.paths().some(p=>/^common\/ideologies\/.+\/.+\.txt$/i.test(p)))throw Error('Flat ideology source inventory required');const raws:string[]=[];for(const p of paths){const raw=await o.readOriginal(p);if(ticket!==generation||!dialog.open)return;raws.push(raw);originals.set(p,raw);}source=sourceIdeologyIds(raws);render();note.textContent=o.label('Existing explicit RGB colors can be edited. Other original properties are read-only; new groups can have multiple types.');}catch(err){if(ticket===generation)note.textContent=String(err);}});
 form.append(save,remove);dialog.append(title,note,list,add,form,originalForm,close);document.body.append(dialog);reset();
}
