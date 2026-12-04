import {sourceIdeologyIds,validateIdeologyDrafts,type IdeologyDraft} from './ideology-create.ts';
type Options={label:(s:string)=>string;paths:()=>readonly string[];readOriginal:(path:string)=>Promise<string>;drafts:()=>readonly IdeologyDraft[];editable:()=>boolean;apply:(source:ReturnType<typeof sourceIdeologyIds>,drafts:IdeologyDraft[])=>void};
export function mountIdeologyBrowser(anchor:HTMLElement,o:Options){
 const button=document.createElement('button');button.type='button';button.textContent=o.label('Ideologies');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.style.width='min(760px,90vw)';dialog.style.maxHeight='85vh';
 const title=document.createElement('h2');title.textContent=o.label('Ideology authoring');
 const note=document.createElement('p');note.setAttribute('role','status');const list=document.createElement('select');list.size=10;list.style.width='100%';
 const form=document.createElement('form');const fields=(label:string,type='text')=>{const l=document.createElement('label');l.style.display='block';l.textContent=o.label(label)+' ';const i=document.createElement('input');i.type=type;i.required=true;i.maxLength=100;l.append(i);form.append(l);return i;};
 const id=fields('Ideology group ID'),name=fields('Ideology name'),description=fields('Ideology description'),color=fields('Ideology color','color'),typeId=fields('Ideology type ID'),typeName=fields('Ideology type name');
 const save=document.createElement('button');save.type='submit';save.textContent=o.label('Apply');
 const remove=document.createElement('button');remove.type='button';remove.textContent=o.label('Remove draft');
 const add=document.createElement('button');add.type='button';add.textContent=o.label('Create ideology');
 const close=document.createElement('button');close.type='button';close.textContent=o.label('Close');
 let source:ReturnType<typeof sourceIdeologyIds>|undefined,selected:string|undefined,generation=0;
 function reset(){selected=undefined;form.hidden=true;remove.hidden=true;id.readOnly=false;id.value=name.value=description.value=typeId.value=typeName.value='';color.value='#527ca0';}
 function render(){list.replaceChildren();if(!source)return;const reg=validateIdeologyDrafts(source,o.drafts());for(const e of reg.list('ideology')){const option=document.createElement('option');option.value=e.id;option.textContent=e.id+(e.label?' · '+e.label:'')+(e.origin==='draft'?' · '+o.label('Draft'):'');list.append(option);}add.disabled=!o.editable();reset();}
 list.addEventListener('change',()=>{reset();const d=o.drafts().find(d=>d.id===list.value);if(!d||!o.editable())return;selected=d.id;id.value=d.id;id.readOnly=true;name.value=d.name;description.value=d.description;color.value=d.color;typeId.value=d.typeId;typeName.value=d.typeName;form.hidden=false;remove.hidden=false;});
 add.addEventListener('click',()=>{reset();if(source&&o.editable())form.hidden=false;});
 form.addEventListener('submit',e=>{e.preventDefault();if(!source||!o.editable())return;try{const d={id:id.value.trim(),name:name.value.trim(),description:description.value.trim(),color:color.value,typeId:typeId.value.trim(),typeName:typeName.value.trim()};const next=[...o.drafts().filter(x=>x.id!==selected),d];validateIdeologyDrafts(source,next);o.apply(source,next);render();note.textContent=o.label('Ideology draft saved');}catch(err){note.textContent=String(err);}});
 remove.addEventListener('click',()=>{if(!source||!selected||!o.editable())return;try{o.apply(source,o.drafts().filter(d=>d.id!==selected));render();}catch(err){note.textContent=String(err);}});
 close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;});
 button.addEventListener('click',async()=>{dialog.showModal();const ticket=++generation;source=undefined;reset();list.replaceChildren();add.disabled=true;note.textContent=o.label('Loading ideology definitions…');try{const paths=o.paths().filter(p=>/^common\/ideologies\/[^/\\:]+\.txt$/i.test(p));if(!paths.length||paths.length>500||o.paths().some(p=>/^common\/ideologies\/.+\/.+\.txt$/i.test(p)))throw Error('Flat ideology source inventory required');const raws:string[]=[];for(const p of paths){raws.push(await o.readOriginal(p));if(ticket!==generation||!dialog.open)return;}source=sourceIdeologyIds(raws);render();note.textContent=o.label('Original ideologies are read-only here. Create an independent group and type; icon and rules are not generated.');}catch(err){if(ticket===generation)note.textContent=String(err);}});
 form.append(save,remove);dialog.append(title,note,list,add,form,close);document.body.append(dialog);reset();
}
