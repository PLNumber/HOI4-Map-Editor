import {contentScriptBlocks,contentScriptFields,contentLogicGroups,contentScriptValue,patchContentScript,type ScriptContentKind} from './content-script-edit.ts';
import type {ContentChange,ContentDraft} from './content-draft.ts';
type Target={path:string;container:string;id:string;original:string};
type Options={label:(s:string)=>string;drafts:()=>readonly ContentDraft[];editable:()=>boolean;save:(target:Target,change:ContentChange,restore:boolean)=>Promise<void>};
export function contentScriptPanel(kind:ScriptContentKind,o:Options){
 const root=document.createElement('details'),summary=document.createElement('summary'),block=document.createElement('select'),logic=document.createElement('select'),field=document.createElement('select'),value=document.createElement('input'),boolean=document.createElement('select'),note=document.createElement('small'),apply=document.createElement('button'),restore=document.createElement('button'),remove=document.createElement('button'),status=document.createElement('p');
 summary.textContent=o.label('Conditions and effects');block.setAttribute('aria-label',o.label('Script block'));field.setAttribute('aria-label',o.label('Script field'));logic.setAttribute('aria-label',o.label('Logical group'));value.setAttribute('aria-label',o.label('Value'));boolean.setAttribute('aria-label',o.label('Value'));
 for(const b of contentScriptBlocks(kind))block.append(new Option(o.label(b),b));
 boolean.append(new Option(o.label('Yes'),'yes'),new Option(o.label('No'),'no'));value.type='number';apply.type=restore.type=remove.type='button';remove.textContent=o.label('Remove modifier');apply.textContent=o.label('Apply to project');restore.textContent=o.label('Restore project field');note.style.display='block';status.setAttribute('role','status');root.append(summary,block,logic,field,boolean,value,note,apply,remove,restore,status);
 let selected:Target|undefined,busy=false,generation=0,supported=false;
 const key=()=>block.value==='modifier'?'modifier.'+field.value:'script.'+block.value+'.'+(logic.value?logic.value+'.':'')+field.value;
 const spec=()=>contentScriptFields(kind,block.value).find(s=>s.key===field.value);
 const currentDraft=()=>selected&&o.drafts().find(d=>d.path===selected!.path);
 const activeChange=()=>currentDraft()?.changes.find(c=>c.kind===kind&&c.container===selected?.container&&c.id===selected?.id&&c.field===key());
 const raw=()=>currentDraft()?.modified??selected?.original??'';
 const input=()=>spec()?.type==='boolean'?boolean.value:value.value;
 function controls(){let valid=false;if(selected&&supported&&!busy&&o.editable()){try{valid=patchContentScript(raw(),kind,selected.container,selected.id,key(),input())!==raw();}catch{}}
  apply.disabled=!valid;restore.disabled=busy||!selected||!o.editable()||!activeChange();block.disabled=field.disabled=logic.disabled=busy;remove.hidden=block.value!=='modifier';remove.disabled=true;if(!remove.hidden&&selected&&supported&&!busy&&o.editable()){try{remove.disabled=contentScriptValue(raw(),kind,selected.container,selected.id,key())===undefined;}catch{}}boolean.disabled=value.disabled=busy||!supported||!o.editable();}
 function hydrate(){
  supported=false;status.textContent='';note.textContent='';const s=spec();boolean.hidden=s?.type!=='boolean';value.hidden=s?.type!=='number';value.min=String(s?.min??0);value.max=String(s?.max??0);value.step=s?.integer?'1':'any';value.value='';boolean.value='yes';
  if(selected&&s){try{const v=contentScriptValue(raw(),kind,selected.container,selected.id,key());supported=true;note.textContent=o.label(v===undefined?'New direct script field':'Original or staged value')+(v===undefined?'':': '+v);if(s.type==='boolean')boolean.value=v??'yes';else value.value=v??'0';}catch(e){status.textContent=String(e);}}
  controls();
 }
 function fields(){logic.replaceChildren();for(const g of contentLogicGroups(kind,block.value))logic.append(new Option(g||o.label('Direct scope'),g));logic.hidden=logic.options.length<=1;field.replaceChildren();for(const s of contentScriptFields(kind,block.value))field.append(new Option(o.label(s.key),s.key));hydrate();}
 function target(next:Target|undefined){if(selected?.path!==next?.path||selected?.id!==next?.id||selected?.container!==next?.container)generation++;selected=next;root.hidden=!next;hydrate();}
 async function save(revert:boolean,deleting=false){const t=selected;if(!t||busy||!o.editable()||revert&&!activeChange()||!revert&&!supported)return;
  const change:ContentChange={kind,container:t.container,id:t.id,field:key(),value:deleting?'remove':input()};const ticket=generation;busy=true;controls();
  try{await o.save(t,change,revert);if(ticket===generation){hydrate();status.textContent=o.label('Project content updated');}}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}
 }
 block.addEventListener('change',fields);logic.addEventListener('change',hydrate);remove.addEventListener('click',()=>{if(!remove.disabled&&window.confirm(o.label('Remove modifier?')))void save(false,true);});field.addEventListener('change',hydrate);value.addEventListener('input',controls);boolean.addEventListener('change',controls);apply.addEventListener('click',()=>void save(false));restore.addEventListener('click',()=>void save(true));fields();root.hidden=true;return {root,target};
}
