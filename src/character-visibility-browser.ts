import {validateVisibility} from './character-advisor-rules.ts';
export function visibilityField(label:(s:string)=>string,owner=false){
 const root=document.createElement('label');root.style.display='block';root.textContent=label(owner?'Scientist visibility (owner country)':'Military visibility (country)')+' ';
 const input=document.createElement('textarea');input.rows=3;input.placeholder='has_completed_focus AAA_focus\nany: has_country_flag unlock | not_global_flag blocked';root.append(input);
 function reset(rows?:readonly string[]){input.value=rows?.join('\n')??'';}
 function read():string[]|undefined{const rows=input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);validateVisibility(rows);return rows.length?rows:undefined;}
 return {root,reset,read};
}
