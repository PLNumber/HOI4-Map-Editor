import {contentScriptBlocks,contentScriptFields,contentLogicGroups,contentLogicPaths,contentGroupExists,patchContentGroup,contentScriptValue,patchContentScript,type ScriptContentKind} from './content-script-edit.ts';
import {conditionalEffectPanel} from './conditional-effect-panel.ts';
import type {ContentChange,ContentDraft} from './content-draft.ts';
type Target={path:string;container:string;id:string;original:string};
type Options={label:(s:string)=>string;drafts:()=>readonly ContentDraft[];editable:()=>boolean;save:(target:Target,change:ContentChange,restore:boolean)=>Promise<void>};
export function contentScriptPanel(kind:ScriptContentKind,o:Options){
 const root=document.createElement('details'),summary=document.createElement('summary'),block=document.createElement('select'),logic=document.createElement('select'),field=document.createElement('select'),value=document.createElement('input'),boolean=document.createElement('select'),note=document.createElement('small'),apply=document.createElement('button'),restore=document.createElement('button'),remove=document.createElement('button'),groupCreate=document.createElement('button'),groupRemove=document.createElement('button'),groupRestore=document.createElement('button'),status=document.createElement('p');
 summary.textContent=o.label('Conditions and effects');block.setAttribute('aria-label',o.label('Script block'));field.setAttribute('aria-label',o.label('Script field'));logic.setAttribute('aria-label',o.label('Logical group'));value.setAttribute('aria-label',o.label('Value'));boolean.setAttribute('aria-label',o.label('Value'));
 for(const b of contentScriptBlocks(kind))block.append(new Option(o.label(b),b));
 boolean.append(new Option(o.label('Yes'),'yes'),new Option(o.label('No'),'no'));value.type='number';apply.type=restore.type=remove.type=groupCreate.type=groupRemove.type=groupRestore.type='button';groupCreate.textContent=o.label('Create group with condition');groupRemove.textContent=o.label('Remove logical group');groupRestore.textContent=o.label('Restore logical group');remove.textContent=o.label('Remove modifier');apply.textContent=o.label('Apply to project');restore.textContent=o.label('Restore project field');note.style.display='block';status.setAttribute('role','status');root.append(summary,block,logic,field,boolean,value,note,apply,remove,restore,groupCreate,groupRemove,groupRestore,status);
 const conditional=conditionalEffectPanel(kind,o);root.append(conditional.root);
 let selected:Target|undefined,busy=false,generation=0,supported=false,missingGroup=false;
 const key=()=>block.value==='modifier'?'modifier.'+field.value:'script.'+block.value+'.'+(logic.value?logic.value+'.':'')+field.value;
 const groupKey=()=> 'script_group.'+block.value+'.'+logic.value;
 const spec=()=>contentScriptFields(kind,block.value).find(s=>s.key===field.value);
 const currentDraft=()=>selected&&o.drafts().find(d=>d.path===selected!.path);
 const activeChange=()=>currentDraft()?.changes.find(c=>c.kind===kind&&c.container===selected?.container&&c.id===selected?.id&&c.field===key());
 const raw=()=>currentDraft()?.modified??selected?.original??'';
 const input=()=>spec()?.type==='boolean'?boolean.value:value.value;
 function controls(){let valid=false;if(selected&&supported&&!busy&&o.editable()){try{valid=patchContentScript(raw(),kind,selected.container,selected.id,key(),input())!==raw();}catch{}}
  apply.disabled=!valid;restore.disabled=busy||!selected||!o.editable()||!activeChange();block.disabled=field.disabled=logic.disabled=busy;remove.hidden=block.value!=='modifier';remove.disabled=true;if(!remove.hidden&&selected&&supported&&!busy&&o.editable()){try{remove.disabled=contentScriptValue(raw(),kind,selected.container,selected.id,key())===undefined;}catch{}}boolean.disabled=value.disabled=busy||!supported&&!missingGroup||!o.editable();
  const shown=!!logic.value,ready=!!selected&&o.editable()&&!busy;groupCreate.hidden=groupRemove.hidden=groupRestore.hidden=!shown;groupCreate.disabled=!ready||!missingGroup;groupRemove.disabled=true;groupRestore.disabled=!ready||!currentDraft()?.changes.some(c=>c.kind===kind&&c.container===selected?.container&&c.id===selected?.id&&c.field===groupKey());if(shown&&ready&&!missingGroup&&selected){try{groupRemove.disabled=patchContentGroup(raw(),kind,selected.container,selected.id,groupKey(),'remove')===raw();}catch{}}}
 function hydrate(){
  supported=false;missingGroup=false;status.textContent='';note.textContent='';const s=spec();boolean.hidden=s?.type!=='boolean';value.hidden=s?.type!=='number';value.min=String(s?.min??0);value.max=String(s?.max??0);value.step=s?.integer?'1':'any';value.value='';boolean.value='yes';
  if(selected&&s){try{const v=contentScriptValue(raw(),kind,selected.container,selected.id,key());supported=true;note.textContent=o.label(v===undefined?'New direct script field':'Original or staged value')+(v===undefined?'':': '+v);if(s.type==='boolean')boolean.value=v??'yes';else value.value=v??'0';}catch(e){if(logic.value){try{missingGroup=!contentGroupExists(raw(),kind,selected.container,selected.id,block.value,logic.value);}catch{}}status.textContent=missingGroup?o.label('Create group with condition'):String(e);}}
  controls();
 }
 function refreshLogic(){const previous=logic.value;logic.replaceChildren();let paths=contentLogicGroups(kind,block.value);if(selected){try{paths=contentLogicPaths(raw(),kind,selected.container,selected.id,block.value);}catch{}}for(const g of paths)logic.append(new Option(g?g.split('.').join(' / '):o.label('Direct scope'),g));if(paths.includes(previous))logic.value=previous;logic.hidden=logic.options.length<=1;}
 function fields(){refreshLogic();field.replaceChildren();for(const s of contentScriptFields(kind,block.value))field.append(new Option(o.label(s.key),s.key));hydrate();}
 function target(next:Target|undefined){if(selected?.path!==next?.path||selected?.id!==next?.id||selected?.container!==next?.container)generation++;selected=next;root.hidden=!next;conditional.target(next);refreshLogic();hydrate();}
 async function save(revert:boolean,deleting=false){const t=selected;if(!t||busy||!o.editable()||revert&&!activeChange()||!revert&&!supported)return;
  const change:ContentChange={kind,container:t.container,id:t.id,field:key(),value:deleting?'remove':input()};const ticket=generation;busy=true;controls();
  try{await o.save(t,change,revert);if(ticket===generation){hydrate();status.textContent=o.label('Project content updated');}}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}
 }
 async function saveGroup(mode:'create'|'remove'|'restore'){
 const t=selected;if(!t||busy||!logic.value||!o.editable())return;
 if(mode==='remove'&&!window.confirm(o.label('Remove logical group?')))return;
 const change:ContentChange={kind,container:t.container,id:t.id,field:groupKey(),value:mode==='create'?field.value+'='+boolean.value:'remove'};
 const ticket=generation;busy=true;controls();
 try{await o.save(t,change,mode==='restore');if(ticket===generation){refreshLogic();hydrate();status.textContent=o.label('Project content updated');}}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}
 }
 groupCreate.addEventListener('click',()=>void saveGroup('create'));groupRemove.addEventListener('click',()=>void saveGroup('remove'));groupRestore.addEventListener('click',()=>void saveGroup('restore'));
 block.addEventListener('change',fields);logic.addEventListener('change',hydrate);remove.addEventListener('click',()=>{if(!remove.disabled&&window.confirm(o.label('Remove modifier?')))void save(false,true);});field.addEventListener('change',hydrate);value.addEventListener('input',controls);boolean.addEventListener('change',controls);apply.addEventListener('click',()=>void save(false));restore.addEventListener('click',()=>void save(true));fields();root.hidden=true;return {root,target};
}
