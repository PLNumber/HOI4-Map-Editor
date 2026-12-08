import {conditionalTriggerFields,conditionalEffectFields,conditionalEffectBlocks,conditionalEffectExists,conditionalEffectValue,patchConditionalEffect,patchConditionalGroup,type ScriptContentKind} from './content-script-edit.ts';
import type {ContentChange,ContentDraft} from './content-draft.ts';
type Target={path:string;container:string;id:string;original:string};
type Options={label:(s:string)=>string;drafts:()=>readonly ContentDraft[];editable:()=>boolean;save:(target:Target,change:ContentChange,restore:boolean)=>Promise<void>};
export function conditionalEffectPanel(kind:ScriptContentKind,o:Options){
 const root=document.createElement('details'),summary=document.createElement('summary'),block=document.createElement('select'),depth=document.createElement('select'),trigger=document.createElement('select'),truth=document.createElement('select'),effect=document.createElement('select'),amount=document.createElement('input'),create=document.createElement('button'),remove=document.createElement('button'),restore=document.createElement('button'),saveTrigger=document.createElement('button'),saveEffect=document.createElement('button'),restoreTrigger=document.createElement('button'),restoreEffect=document.createElement('button'),status=document.createElement('p');
 summary.textContent=o.label('Conditional effects');for(const [el,key] of [[block,'Script block'],[depth,'Conditional depth'],[trigger,'Conditions'],[truth,'Value'],[effect,'Effect'],[amount,'Value']] as const)el.setAttribute('aria-label',o.label(key));
 for(const b of conditionalEffectBlocks(kind))block.append(new Option(o.label(b),b));
 depth.append(new Option('if','1'),new Option('if / if','2'));for(const s of conditionalTriggerFields)trigger.append(new Option(o.label(s.key),s.key));truth.append(new Option(o.label('Yes'),'yes'),new Option(o.label('No'),'no'));for(const s of conditionalEffectFields)effect.append(new Option(o.label(s.key),s.key));amount.type='number';amount.step='any';
 for(const [btn,label] of [[create,'Create conditional effect'],[remove,'Remove conditional effect'],[restore,'Restore conditional effect'],[saveTrigger,'Apply condition'],[saveEffect,'Apply effect'],[restoreTrigger,'Restore condition'],[restoreEffect,'Restore effect']] as const){btn.type='button';btn.textContent=o.label(label);}
 root.append(summary,block,depth,trigger,truth,effect,amount,create,saveTrigger,restoreTrigger,saveEffect,restoreEffect,remove,restore,status);status.setAttribute('role','status');
 let selected:Target|undefined,busy=false,generation=0;
 const draft=()=>selected&&o.drafts().find(d=>d.path===selected!.path);
 const raw=()=>draft()?.modified??selected?.original??'';
 const group=()=> 'script_if_group.'+block.value+'.'+depth.value;
 const key=(side:'limit'|'effect')=>'script_if.'+block.value+'.'+depth.value+'.'+side+'.'+(side==='limit'?trigger.value:effect.value);
 const has=(field:string)=>!!draft()?.changes.some(c=>c.kind===kind&&c.id===selected?.id&&c.container===selected?.container&&c.field===field);
 const seed=()=>trigger.value+'='+truth.value+';'+effect.value+'='+amount.value;
 function controls(){const t=selected,ready=!!t&&!busy&&o.editable();
  for(const b of [create,remove,saveTrigger,saveEffect,restore,restoreTrigger,restoreEffect])b.disabled=true;
  for(const e of [block,depth,trigger,truth,effect,amount])e.disabled=busy;
  if(!ready||!t)return;
  restore.disabled=!has(group());restoreTrigger.disabled=!has(key('limit'));restoreEffect.disabled=!has(key('effect'));
  try{create.disabled=patchConditionalGroup(raw(),kind,t.container,t.id,group(),seed())===raw();}catch{}
  try{remove.disabled=patchConditionalGroup(raw(),kind,t.container,t.id,group(),'remove')===raw();}catch{}
  try{saveTrigger.disabled=patchConditionalEffect(raw(),kind,t.container,t.id,key('limit'),truth.value)===raw();}catch{}
  try{saveEffect.disabled=patchConditionalEffect(raw(),kind,t.container,t.id,key('effect'),amount.value)===raw();}catch{}
 }
 function hydrate(){truth.value='yes';amount.value='0';status.textContent='';const t=selected;if(t){try{
  const exists=conditionalEffectExists(raw(),kind,t.container,t.id,block.value,Number(depth.value));
  if(exists){try{truth.value=conditionalEffectValue(raw(),kind,t.container,t.id,key('limit'))??'yes';}catch{}try{amount.value=conditionalEffectValue(raw(),kind,t.container,t.id,key('effect'))??'0';}catch{}}
  status.textContent=o.label(exists?'Existing conditional effect':'New conditional effect');
 }catch(e){status.textContent=String(e);}}controls();}
 async function save(field:string,value:string,revert=false){const t=selected;if(!t||busy||!o.editable())return;const ticket=generation;busy=true;controls();try{await o.save(t,{kind,container:t.container,id:t.id,field,value},revert);if(ticket===generation){hydrate();status.textContent=o.label('Project content updated');}}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}}
 create.addEventListener('click',()=>void save(group(),seed()));remove.addEventListener('click',()=>{if(window.confirm(o.label('Remove conditional effect?')))void save(group(),'remove');});restore.addEventListener('click',()=>void save(group(),'remove',true));saveTrigger.addEventListener('click',()=>void save(key('limit'),truth.value));saveEffect.addEventListener('click',()=>void save(key('effect'),amount.value));restoreTrigger.addEventListener('click',()=>void save(key('limit'),truth.value,true));restoreEffect.addEventListener('click',()=>void save(key('effect'),amount.value,true));
 for(const e of [block,depth,trigger,effect])e.addEventListener('change',hydrate);truth.addEventListener('change',controls);amount.addEventListener('input',controls);
 function target(next:Target|undefined){if(selected?.path!==next?.path||selected?.id!==next?.id||selected?.container!==next?.container)generation++;selected=next;root.hidden=!next;hydrate();}
 root.hidden=true;return {root,target};
}
