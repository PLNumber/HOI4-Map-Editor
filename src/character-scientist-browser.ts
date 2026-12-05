import {referenceSearch} from './studio-components.ts';
import {visibilityField} from './character-visibility-browser.ts';
import type {ScientistCatalog,ScientistDraft} from './character-scientist.ts';
export function scientistFields(label:(s:string)=>string,focusIds:()=>readonly string[]=()=>[]){
 const root=document.createElement('fieldset');const legend=document.createElement('legend');legend.textContent=label('Scientist role');root.append(legend);
 const toggle=document.createElement('input');toggle.type='checkbox';const row=document.createElement('label');row.append(toggle,document.createTextNode(' '+label('Enable scientist role')));root.append(row);
 const body=document.createElement('div');root.append(body);
 const note=document.createElement('p');note.textContent=label('Blank skill uses the game default. Trait specialization restrictions are not simulated.');body.append(note);
 const skills=document.createElement('div');body.append(skills);
 const traits=document.createElement('select');traits.multiple=true;traits.size=6;traits.style.width='100%';const tr=document.createElement('label');tr.textContent=label('Scientist traits');tr.append(traits);body.append(tr);referenceSearch(traits,label);
 const visibility=visibilityField(label,true,focusIds);body.append(visibility.root);const fields=new Map<string,HTMLInputElement>();let catalog:ScientistCatalog|undefined;
 function sync(){body.hidden=!toggle.checked;for(const input of fields.values())input.disabled=!toggle.checked||!catalog;traits.disabled=!toggle.checked||!catalog;}
 toggle.addEventListener('change',sync);
 function reset(d?:ScientistDraft){visibility.reset(d?.visible);toggle.checked=!!d;toggle.disabled=!catalog;skills.replaceChildren();fields.clear();traits.replaceChildren();
  for(const id of [...new Set([...(catalog?.specializations??[]),...(d?.skills.map(s=>s.specialization)??[])])]){const l=document.createElement('label');l.style.display='block';l.textContent=id+' ';const i=document.createElement('input');i.type='number';i.min='1';i.max='10';i.step='1';i.placeholder='1';i.value=String(d?.skills.find(s=>s.specialization===id)?.level??'');i.disabled=!catalog;l.append(i);skills.append(l);fields.set(id,i);}
  for(const id of [...new Set([...(catalog?.traits??[]),...(d?.traits??[])])]){const opt=document.createElement('option');opt.value=id;opt.textContent=id;opt.selected=d?.traits.includes(id)??false;traits.append(opt);}traits.disabled=!catalog;sync();}
 function setCatalog(c:ScientistCatalog|undefined){catalog=c;reset();}
 function read():ScientistDraft|undefined{if(!toggle.checked)return undefined;if(!catalog)throw Error('Scientist definitions unavailable');return {skills:[...fields].filter(([,i])=>i.value!=='').map(([specialization,i])=>({specialization,level:Number(i.value)})),traits:[...traits.selectedOptions].map(o=>o.value),visible:visibility.read()};}
 reset();return {root,reset,read,setCatalog};
}
