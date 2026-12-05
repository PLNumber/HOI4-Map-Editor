import {validateAdvisorRules,type AdvisorRules} from './character-advisor-rules.ts';
export function advisorRulesFields(label:(s:string)=>string,d?:AdvisorRules){
 const root=document.createElement('details');const title=document.createElement('summary');title.textContent=label('Advisor conditions and AI');root.append(title);
 const description=document.createElement('p');description.textContent=label('Each line is an AND condition: always yes/no, has_country_flag FLAG, not_country_flag FLAG, has_global_flag FLAG, not_global_flag FLAG. Flags are script symbols, not automatically set.');root.append(description);
 function field<T extends HTMLElement>(name:string,input:T){const l=document.createElement('label');l.style.display='block';l.textContent=label(name)+' ';l.append(input);root.append(l);return input;}
 const allowed=field('Allowed',document.createElement('select'));for(const [value,text] of [['','Game default'],['yes','Always allowed'],['no','Never allowed']]){const o=document.createElement('option');o.value=value;o.textContent=label(text);allowed.append(o);}allowed.value=d?.allowed===undefined?'':d.allowed?'yes':'no';
 const visible=field('Visible conditions',document.createElement('textarea'));visible.rows=3;visible.value=d?.visible.join('\n')??'';
 const available=field('Hiring conditions',document.createElement('textarea'));available.rows=3;available.value=d?.available.join('\n')??'';
 const weight=field('AI factor',document.createElement('input'));weight.type='text';weight.placeholder='1.000';weight.value=d?.aiFactor??'';
 root.open=!!d;
 const readLines=(s:string)=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 function read():AdvisorRules|undefined{const result:AdvisorRules={allowed:allowed.value===''?undefined:allowed.value==='yes',visible:readLines(visible.value),available:readLines(available.value),aiFactor:weight.value.trim()||undefined};validateAdvisorRules(result);return result.allowed===undefined&&!result.visible.length&&!result.available.length&&result.aiFactor===undefined?undefined:result;}
 return {root,read};
}
