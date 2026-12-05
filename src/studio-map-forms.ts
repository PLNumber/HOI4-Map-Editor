import {decodeTransportForm,encodeTransportForm,type TransportFormKind} from './studio-transport-model.ts';
import {matchesStudioSearch} from './studio-search-model.ts';
type Label=(key:string)=>string;
export function transportFields(kind:TransportFormKind,label:Label){
 const root=document.createElement('fieldset');root.className='studio-transport-fields';const legend=document.createElement('legend');legend.textContent=label('Record properties');root.append(legend);
 const grid=document.createElement('div');grid.className='studio-transport-grid';root.append(grid);
 const fields=new Map<string,HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>();
 function field(key:string,title:string,control:HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement){const row=document.createElement('label');row.textContent=label(title);control.setAttribute('aria-label',label(title));row.append(control);grid.append(row);fields.set(key,control);return control;}
 function number(key:string,title:string){const i=document.createElement('input');i.inputMode='numeric';field(key,title,i);return i;}
 function choice(key:string,title:string,values:[string,string][]){const select=document.createElement('select');for(const [value,text] of values){const o=document.createElement('option');o.value=value;o.textContent=label(text);select.append(o);}field(key,title,select);return select;}
 function text(key:string,title:string){return field(key,title,document.createElement('input'));}
 if(kind==='rail'){choice('level','Railway level',[1,2,3,4,5].map(n=>[String(n),String(n)]));const route=document.createElement('textarea');route.rows=5;route.placeholder='123 456 789';field('route','Ordered province IDs',route);}
 else if(kind==='supply'){choice('level','Supply node level',[['1','1']]);number('province','Province ID');}
 else{number('from','From province');number('to','To province');choice('type','Adjacency type',[['','Default'],['sea','Sea'],['impassable','Impassable']]);number('through','Through province (-1 if none)');number('startX','Start X');number('startY','Start Y');number('stopX','Stop X');number('stopY','Stop Y');text('rule','Passage rule ID');text('comment','Comment');}
 const preview=document.createElement('pre');preview.className='studio-native-preview';const hint=document.createElement('p');hint.className='v-state-note';hint.setAttribute('role','status');root.append(hint,preview);
 function read(){return encodeTransportForm(kind,Object.fromEntries([...fields].map(([key,control])=>[key,control.value])));}
 function update(){try{preview.textContent=read();hint.textContent=label('Native record preview');delete hint.dataset.studioError;}catch(err){preview.textContent='';hint.textContent=String(err);hint.dataset.studioError='true';}}
 function reset(raw:string){const values=decodeTransportForm(kind,raw);for(const [key,control] of fields){if(control instanceof HTMLSelectElement&&!Array.from(control.options).some(o=>o.value===values[key])){const o=document.createElement('option');o.value=values[key]??'';o.textContent=(values[key]??'')+' ⚠';o.dataset.legacy='true';control.append(o);}control.value=values[key]??'';for(const o of control instanceof HTMLSelectElement?Array.from(control.options):[])if(o.dataset.legacy&&o.value!==control.value)o.remove();}update();}
 function disabled(value:boolean){root.disabled=value;}
 root.addEventListener('input',update);root.addEventListener('change',update);return {root,read,reset,disabled};
}
// Filter checkboxes without mutating selection. Selected items remain visible even when outside the query.
export function memberFilter(picks:HTMLElement,checks:ReadonlyMap<number,HTMLInputElement>,label:Label){
 const wrap=document.createElement('div');wrap.className='studio-member-filter';const input=document.createElement('input');input.type='search';input.placeholder=label('Filter entries');input.setAttribute('aria-label',label('Filter entries'));const count=document.createElement('small');count.setAttribute('aria-live','polite');wrap.append(input,count);
 function update(){let selected=0,visible=0;for(const [id,check] of checks){const row=check.parentElement;if(!row)continue;if(check.checked)selected++;const show=check.checked||matchesStudioSearch(input.value,String(id),row.textContent??'');row.hidden=!show;if(show)visible++;}count.textContent=label('Selected')+' '+selected+' · '+visible+' / '+checks.size;}
 input.addEventListener('input',update);picks.addEventListener('change',update);picks.before(wrap);update();return wrap;
}
