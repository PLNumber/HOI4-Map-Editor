import {showStudioError} from './studio-components.ts';
import {editorTabs} from './studio-ui.ts';
import {formActions} from './studio-components.ts';
import {guardStudioOptions} from './studio-ui.ts';
import {planAdvisorCategory,type AdvisorCategoryDraft,type IdeaTagSource} from './advisor-category-create.ts';
type Options={label:(s:string)=>string;editable:()=>boolean;load:()=>Promise<readonly IdeaTagSource[]>;draft:()=>AdvisorCategoryDraft|null;apply:(draft:AdvisorCategoryDraft|null)=>void};
export function mountAdvisorCategoryEditor(anchor:HTMLElement,o:Options){
 o=guardStudioOptions('advisorCategories',o);
 const button=document.createElement('button');button.type='button';button.textContent=o.label('Advisor categories');button.dataset.studioDomain='advisorCategories';anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='advisorCategories';dialog.className='v-state-dialog';document.body.append(dialog);
 const form=document.createElement('form');dialog.append(form);
 const heading=document.createElement('h2');heading.textContent=o.label('Advisor categories');form.append(heading);
 const note=document.createElement('p');note.textContent=o.label('Create one category draft or extend an existing character category. Game GUI layout and localisation are not generated.');form.append(note);
 function field<T extends HTMLElement>(name:string,element:T):T{const row=document.createElement('label');row.textContent=o.label(name)+' ';row.append(element);form.append(row);return element;}
 const path=field('Idea tag source',document.createElement('select'));
 const mode=field('Operation',document.createElement('select'));
 for(const [value,label] of [['new','New category'],['extend','Extend category']]){const x=document.createElement('option');x.value=value;x.textContent=o.label(label);mode.append(x);}
 const category=field('Category ID',document.createElement('input'));category.required=true;
 const ledger=field('Advisor ledger',document.createElement('select'));
 for(const value of ['civilian','invalid']){const x=document.createElement('option');x.value=value;x.textContent=value;ledger.append(x);}
 const slots=field('Slot IDs and capacity (one per line, e.g. custom_minister 2)',document.createElement('textarea'));slots.required=true;slots.rows=5;
 const message=document.createElement('p');message.setAttribute('role','status');form.append(message);
 const preview=document.createElement('pre');preview.style.maxHeight='200px';preview.style.overflow='auto';preview.style.whiteSpace='pre-wrap';form.append(preview);
 const check=document.createElement('button');check.type='button';check.textContent=o.label('Preview');
 const apply=document.createElement('button');apply.type='submit';apply.textContent=o.label('Apply changes');
 const remove=document.createElement('button');remove.type='button';remove.textContent=o.label('Remove draft');
 const close=document.createElement('button');close.type='button';close.textContent=o.label('Close');close.addEventListener('click',()=>dialog.close());const categoryTabs=editorTabs(form,o.label,[{key:'basic',label:'Basic information',nodes:[path.parentElement!,mode.parentElement!,category.parentElement!,ledger.parentElement!]},{key:'slots',label:'Advisor slots',nodes:[slots.parentElement!]},{key:'preview',label:'Preview',nodes:[preview]}]);formActions(form,[check,apply,remove,close]);
 let sources:readonly IdeaTagSource[]=[];let ticket=0;
 const sync=()=>{ledger.disabled=mode.value==='extend';};
 mode.addEventListener('change',sync);
 function read():AdvisorCategoryDraft{const rows=slots.value.trim().split(/\r?\n/).filter(x=>x.trim()).map(line=>{const m=/^\s*([A-Za-z][A-Za-z0-9_]{0,63})\s+([1-6])\s*$/.exec(line);if(!m)throw Error('Enter a slot ID and capacity 1–6 on each line');return {id:m[1],capacity:Number(m[2])};});return {path:path.value,category:category.value.trim(),mode:mode.value==='extend'?'extend':'new',ledger:mode.value==='extend'?undefined:ledger.value==='invalid'?'invalid':'civilian',slots:rows};}
 function inspect(){const d=read();const p=planAdvisorCategory(sources,d);preview.textContent=p.catalog.filter(s=>d.slots.some(x=>x.id===s.id)).map(s=>s.category+' / '+s.id+' × '+s.capacity+(s.requiresLedger?' · army/navy/air ledger required':'')).join('\n');return d;}
 check.addEventListener('click',()=>{try{inspect();categoryTabs.select('preview');message.textContent=o.label('Preview');}catch(err){preview.textContent='';showStudioError(message,err);}});
 form.addEventListener('submit',ev=>{ev.preventDefault();try{if(!o.editable())throw Error('Editing unavailable');o.apply(inspect());dialog.close();}catch(err){showStudioError(message,err);}});
 remove.addEventListener('click',()=>{try{if(!o.editable())throw Error('Editing unavailable');o.apply(null);dialog.close();}catch(err){showStudioError(message,err);}});
 button.addEventListener('click',async()=>{dialog.show();categoryTabs.select('basic');const current=++ticket;apply.disabled=check.disabled=remove.disabled=true;message.textContent=o.label('Loading…');preview.textContent='';sources=[];try{sources=await o.load();if(current!==ticket||!dialog.open)return;path.replaceChildren();for(const s of sources){const opt=document.createElement('option');opt.value=s.path;opt.textContent=s.path;path.append(opt);}const d=o.draft();if(d)path.value=d.path;mode.value=d?.mode??'new';category.value=d?.category??'';ledger.value=d?.ledger??'civilian';slots.value=d?.slots.map(s=>s.id+' '+s.capacity).join('\n')??'';sync();check.disabled=false;apply.disabled=!o.editable();remove.disabled=!o.editable()||!d;message.textContent='';}catch(err){if(current===ticket&&dialog.open)showStudioError(message,err);}});
 dialog.addEventListener('close',()=>{ticket++;});
}
