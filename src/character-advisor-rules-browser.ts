import {conditionBuilder,lifecycleEffectBuilder} from './studio-condition-builder.ts';
import {editorTabs} from './studio-ui.ts';
import {validateAdvisorRules,type AdvisorRules} from './character-advisor-rules.ts';
export function advisorRulesFields(label:(s:string)=>string,d?:AdvisorRules,focusIds:()=>readonly string[]=()=>[]){
 const root=document.createElement('details');const title=document.createElement('summary');title.textContent=label('Advisor conditions and AI');root.append(title);
 const description=document.createElement('p');description.textContent=label('Each line is an AND condition: always yes/no, has_country_flag FLAG, not_country_flag FLAG, has_global_flag FLAG, not_global_flag FLAG. Use any: has_country_flag A | has_global_flag B for an OR group. Each other line is AND. Focus conditions: has_completed_focus ID or not_completed_focus ID. Flags are script symbols.');root.append(description);
 function field<T extends HTMLElement>(name:string,input:T){const l=document.createElement('label');l.style.display='block';l.textContent=label(name)+' ';l.append(input);root.append(l);return input;}
 const allowed=field('Allowed',document.createElement('select'));for(const [value,text] of [['','Game default'],['yes','Always allowed'],['no','Never allowed']]){const o=document.createElement('option');o.value=value;o.textContent=label(text);allowed.append(o);}allowed.value=d?.allowed===undefined?'':d.allowed?'yes':'no';
 const visible=field('Visible conditions',document.createElement('textarea'));visible.rows=3;visible.value=d?.visible.join('\n')??'';
 const available=field('Hiring conditions',document.createElement('textarea'));available.rows=3;available.value=d?.available.join('\n')??'';
 const weight=field('AI factor',document.createElement('input'));weight.type='text';weight.placeholder='1.000';weight.value=d?.aiFactor??'';
 const effects=document.createElement('p');effects.textContent=label('Effects: one per line, set_character_flag FLAG, clr_character_flag FLAG, set_country_flag FLAG, clr_country_flag FLAG, set_global_flag FLAG or clr_global_flag FLAG. Country effects use owner scope.');root.append(effects);
 const onAdd=field('On hire effects',document.createElement('textarea'));onAdd.rows=3;onAdd.value=d?.onAdd?.join('\n')??'';
 const onRemove=field('On dismissal effects',document.createElement('textarea'));onRemove.rows=3;onRemove.value=d?.onRemove?.join('\n')??'';
 const visibleBuilder=conditionBuilder(visible,label,focusIds),availableBuilder=conditionBuilder(available,label,focusIds);const visibleLabel=visible.parentElement!,availableLabel=available.parentElement!,allowedLabel=allowed.parentElement!,weightLabel=weight.parentElement!,addLabel=onAdd.parentElement!,removeLabel=onRemove.parentElement!;editorTabs(root,label,[{key:'eligibility',label:'Eligibility',nodes:[allowedLabel,description,visibleLabel,visibleBuilder.root,availableLabel,availableBuilder.root]},{key:'ai',label:'AI factor',nodes:[weightLabel]},{key:'effects',label:'Lifecycle effects',nodes:[effects,addLabel,lifecycleEffectBuilder(onAdd,label),removeLabel,lifecycleEffectBuilder(onRemove,label)]}]);root.open=!!d;
 const readLines=(s:string)=>s.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 function read():AdvisorRules|undefined{const result:AdvisorRules={allowed:allowed.value===''?undefined:allowed.value==='yes',visible:readLines(visible.value),available:readLines(available.value),aiFactor:weight.value.trim()||undefined,onAdd:readLines(onAdd.value),onRemove:readLines(onRemove.value)};validateAdvisorRules(result);return result.allowed===undefined&&!result.visible.length&&!result.available.length&&result.aiFactor===undefined&&!result.onAdd?.length&&!result.onRemove?.length?undefined:result;}
 return {root,read};
}
