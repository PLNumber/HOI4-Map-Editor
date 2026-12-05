import {conditionBuilder} from './studio-condition-builder.ts';
import {validateVisibility} from './character-advisor-rules.ts';
export function visibilityField(label:(s:string)=>string,owner=false,focusIds:()=>readonly string[]=()=>[]){
 const root=document.createElement('fieldset');const title=document.createElement('legend');title.textContent=label(owner?'Scientist visibility (owner country)':'Military visibility (country)');root.append(title);
 const input=document.createElement('textarea');input.rows=3;input.placeholder='has_completed_focus AAA_focus\nany: has_country_flag unlock | not_global_flag blocked';input.setAttribute('aria-label',title.textContent);root.append(input);const builder=conditionBuilder(input,label,focusIds,owner);root.append(builder.root);
 function reset(rows?:readonly string[]){input.value=rows?.join('\n')??'';builder.reset();}
 function read():string[]|undefined{const rows=input.value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);validateVisibility(rows);return rows.length?rows:undefined;}
 return {root,reset,read};
}
