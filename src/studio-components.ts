import {studioOptionVisibility} from './studio-search-model.ts';
type Label=(key:string)=>string;
// Keep the existing select element, values and change listeners; filter only presentation.
export function searchableSelect(select:HTMLSelectElement,label:Label){
 const root=document.createElement('div');root.className='studio-searchable-select';
 const input=document.createElement('input');input.type='search';input.placeholder=label('Filter entries');input.setAttribute('aria-label',label('Filter entries'));
 const count=document.createElement('small');count.className='studio-list-count';count.setAttribute('aria-live','polite');
 function update(){const options=Array.from(select.options);const visible=studioOptionVisibility(input.value,options.map(o=>({value:o.value,label:o.textContent??'',selected:o.selected})));options.forEach((o,i)=>{o.hidden=!visible[i];});count.textContent=visible.filter(Boolean).length+' / '+options.length;}
 input.addEventListener('input',update);select.addEventListener('change',update);
 new MutationObserver(update).observe(select,{childList:true,subtree:true,characterData:true});root.append(input,select,count);update();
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
export function referenceSearch(select:HTMLSelectElement,label:Label){
 const parent=select.parentElement;if(!parent)return;
 const mark=document.createComment('reference select');parent.insertBefore(mark,select);const search=searchableSelect(select,label);search.root.classList.add('studio-reference-search');mark.replaceWith(search.root);
 return search;
}
