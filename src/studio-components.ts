import {studioOptionVisibility,referencePage} from './studio-search-model.ts';
type Label=(key:string)=>string;
// Keep the existing select element, values and change listeners; filter only presentation.
export function searchableSelect(select:HTMLSelectElement,label:Label){
 const root=document.createElement('span');root.className='studio-searchable-select';
 const input=document.createElement('input');input.type='search';input.placeholder=label('Filter entries');input.setAttribute('aria-label',label('Filter entries'));
 const count=document.createElement('small');count.className='studio-list-count';count.setAttribute('aria-live','polite');
 function update(){const options=Array.from(select.options);const visible=studioOptionVisibility(input.value,options.map(o=>({value:o.value,label:o.textContent??'',selected:o.selected})));options.forEach((o,i)=>{o.hidden=!visible[i];});count.textContent=visible.filter(Boolean).length+' / '+options.length;input.disabled=select.disabled;root.hidden=select.hidden;}
 input.addEventListener('input',update);select.addEventListener('change',update);
 new MutationObserver(update).observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected']});new MutationObserver(update).observe(select,{attributes:true,attributeFilter:['hidden']});root.append(input,select,count);update();
 return {root,reset:()=>{input.value='';update();},update};
}
export function formActions(parent:HTMLElement,nodes:HTMLElement[]){
 const row=document.createElement('div');row.className='studio-form-actions';for(const n of nodes){if(n instanceof HTMLButtonElement&&n.type==='submit')n.classList.add('v-primary');row.append(n);}parent.append(row);return row;
}
export function editorLayout(dialog:HTMLDialogElement,label:Label,options:{heading:HTMLElement;status:HTMLElement;navigation:HTMLElement[];content:HTMLElement[];close:HTMLButtonElement}){
 const head=document.createElement('div');head.className='studio-editor-heading';const words=document.createElement('div');words.className='studio-editor-title';words.append(options.heading,options.status);head.append(words,options.close);
 const grid=document.createElement('div');grid.className='studio-editor-grid';
 const list=document.createElement('aside');list.className='studio-editor-list';list.setAttribute('aria-label',label('Entity list'));const caption=document.createElement('h3');caption.textContent=label('Entity list');list.append(caption,...options.navigation);
 const detail=document.createElement('section');detail.className='studio-editor-detail';detail.setAttribute('aria-label',label('Properties'));detail.append(...options.content);
 grid.append(list,detail);dialog.append(head,grid);
 for(const el of list.querySelectorAll('select'))if(!el.multiple&&el.size<=1&&el.parentElement?.classList.contains('studio-searchable-select'))el.size=12;
 return {list,detail};
}
let refSerial=0;
// Checkbox-style reference picker backed by the same original select; no new authoring state.
export function referenceSearch(select:HTMLSelectElement,label:Label){
 const parent=select.parentElement;if(!parent||select.closest('.studio-reference-search'))return;
 const mark=document.createComment('reference select');parent.insertBefore(mark,select);
 if(!select.multiple||select.required){const search=searchableSelect(select,label);search.root.classList.add('studio-reference-search');mark.replaceWith(search.root);return search;}
 const root=document.createElement('span');root.className='studio-reference-search studio-reference-multi';
 const name=select.getAttribute('aria-label')||parent.textContent?.trim()||label('References');
 const input=document.createElement('input');input.type='search';input.placeholder=label('Filter entries');input.setAttribute('aria-label',name+' · '+label('Filter entries'));
 const selected=document.createElement('span');selected.className='studio-selected-refs';selected.setAttribute('aria-label',label('Selected references'));
 const count=document.createElement('small');count.className='studio-list-count';count.setAttribute('aria-live','polite');
 const results=document.createElement('span');results.className='studio-reference-results';results.setAttribute('role','group');results.setAttribute('aria-label',name);
 const paging=document.createElement('span');paging.className='studio-list-paging';const prev=document.createElement('button'),next=document.createElement('button'),pageText=document.createElement('span');prev.type=next.type='button';prev.textContent='‹';next.textContent='›';prev.setAttribute('aria-label',label('Previous page'));next.setAttribute('aria-label',label('Next page'));paging.append(prev,pageText,next);
 let page=0;let serial=++refSerial;
 function change(index:number,value:boolean){const option=select.options[index];if(!option||select.disabled||option.disabled||option.parentElement instanceof HTMLOptGroupElement&&option.parentElement.disabled)return;option.selected=value;select.dispatchEvent(new Event('change',{bubbles:true}));}
 function update(focusIndex?:number){
  const options=Array.from(select.options);const rows=options.map(o=>({value:o.value,label:o.textContent??o.value,selected:o.selected}));const p=referencePage(input.value,rows,page);page=p.page;root.hidden=select.hidden;input.disabled=select.disabled;
  selected.replaceChildren();for(const [index,o] of options.entries()){if(!o.selected)continue;const chip=document.createElement('button');chip.type='button';chip.className='studio-ref-chip';chip.textContent=(o.textContent??o.value)+' ×';chip.setAttribute('aria-label',label('Remove')+' '+(o.textContent??o.value));chip.disabled=select.disabled||o.disabled||o.parentElement instanceof HTMLOptGroupElement&&o.parentElement.disabled;chip.addEventListener('click',ev=>{ev.preventDefault();ev.stopPropagation();change(index,false);input.focus();});selected.append(chip);}
  if(!selected.childElementCount){const empty=document.createElement('small');empty.textContent=label('No references selected');selected.append(empty);}
  results.replaceChildren();let focus:HTMLInputElement|undefined;
  for(const row of p.rows){const item=document.createElement('span');item.className='studio-reference-option';const check=document.createElement('input');check.type='checkbox';check.id='studio-ref-'+serial+'-'+row.index;check.checked=row.selected;const opt=options[row.index];check.disabled=select.disabled||opt.disabled||opt.parentElement instanceof HTMLOptGroupElement&&opt.parentElement.disabled;check.setAttribute('aria-label',row.label);const text=document.createElement('span');text.textContent=row.label;item.append(check,text);check.addEventListener('change',ev=>{ev.stopPropagation();change(row.index,check.checked);update(row.index);});item.addEventListener('click',ev=>{ev.stopPropagation();if(ev.target!==check&&!check.disabled){ev.preventDefault();change(row.index,!check.checked);update(row.index);}});if(row.index===focusIndex)focus=check;results.append(item);}
  if(!p.total){const empty=document.createElement('small');empty.textContent=label('No matching entries');results.append(empty);}
  count.textContent=label('Selected')+' '+rows.filter(o=>o.selected).length+' · '+p.total+' / '+rows.length;pageText.textContent=(page+1)+' / '+p.pages;prev.disabled=select.disabled||page===0;next.disabled=select.disabled||page+1>=p.pages;paging.hidden=p.pages<=1;focus?.focus();
 }
 input.addEventListener('input',()=>{page=0;update();});select.addEventListener('change',()=>update());prev.addEventListener('click',ev=>{ev.stopPropagation();page--;update();});next.addEventListener('click',ev=>{ev.stopPropagation();page++;update();});
 // The native multi-select is retained for all serializers and external listeners.
 select.classList.add('studio-reference-native');select.tabIndex=-1;select.setAttribute('aria-hidden','true');
 new MutationObserver(()=>update()).observe(select,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['disabled','selected','hidden']});
 root.append(input,selected,count,results,paging,select);mark.replaceWith(root);update();return {root,reset:()=>{input.value='';page=0;update();},update:()=>update()};
}
const errorObservers=new WeakMap<HTMLElement,MutationObserver>();
export function showStudioError(target:HTMLElement,error:unknown){
 errorObservers.get(target)?.disconnect();
 target.textContent=String(error);target.dataset.studioError='true';target.setAttribute('role','alert');
 const message=target.textContent;const observer=new MutationObserver(()=>{if(target.textContent!==message){delete target.dataset.studioError;target.setAttribute('role','status');observer.disconnect();errorObservers.delete(target);}});errorObservers.set(target,observer);observer.observe(target,{childList:true,characterData:true,subtree:true});
}
// Native constraint validation reports every invalid control synchronously. Show the first one.
const validationRoots=new WeakSet<HTMLElement>();
const firstInvalidEvents=new WeakMap<HTMLFormElement,Event>();
export function isFirstStudioInvalid(event:Event){const target=event.target;if(!(target instanceof HTMLInputElement||target instanceof HTMLSelectElement||target instanceof HTMLTextAreaElement)||!target.form)return false;const form=target.form;const prior=firstInvalidEvents.get(form);if(prior)return prior===event;firstInvalidEvents.set(form,event);queueMicrotask(()=>{if(firstInvalidEvents.get(form)===event)firstInvalidEvents.delete(form);});return true;}
export function installStudioValidation(root:HTMLElement,label:Label){
 if(validationRoots.has(root))return;validationRoots.add(root);
 let first:HTMLElement|undefined;let message:HTMLElement|undefined;
 root.addEventListener('invalid',event=>{const field=event.target;if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement)||!field.form)return;event.preventDefault();if(first||!isFirstStudioInvalid(event))return;root.querySelectorAll('[data-studio-invalid]').forEach(n=>n.removeAttribute('data-studio-invalid'));first=field;
  const name=field.getAttribute('aria-label')||field.labels?.[0]?.textContent?.trim()||field.name||(field instanceof HTMLSelectElement?'':field.placeholder)||label('Required field');
  message?.remove();message=document.createElement('p');message.className='studio-validation-error';message.setAttribute('role','alert');message.textContent=name+': '+field.validationMessage;field.form.prepend(message);field.setAttribute('data-studio-invalid','true');
  queueMicrotask(()=>{for(let parent=field.parentElement;parent;parent=parent.parentElement)if(parent instanceof HTMLDetailsElement)parent.open=true;field.focus();field.scrollIntoView({block:'nearest'});first=undefined;});
 },true);
 const clear=(event:Event)=>{const field=event.target;if(event.type==='submit'){root.querySelectorAll('[data-studio-invalid]').forEach(n=>n.removeAttribute('data-studio-invalid'));}else if(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement){if(!field.hasAttribute('data-studio-invalid')||!field.validity.valid)return;field.removeAttribute('data-studio-invalid');}else return;message?.remove();message=undefined;};
 root.addEventListener('input',clear);root.addEventListener('change',clear);root.addEventListener('submit',clear,true);
}
