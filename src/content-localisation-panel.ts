import {contentLocPath,findContentLocSlot,contentLocKey,type ContentLocKind} from './content-localisation.ts';
import {readCatalogSources} from './source-catalog-scan.ts';
import type {ContentChange,ContentDraft} from './content-draft.ts';
type Options={label:(s:string)=>string;paths:()=>readonly string[];read:(p:string)=>Promise<string>;drafts:()=>readonly ContentDraft[];editable:()=>boolean;applyContent:(path:string,original:string,change:ContentChange,restore?:boolean)=>Promise<void>};
export function contentLocOverrides(drafts:readonly ContentDraft[],kind:ContentLocKind){
 return drafts.flatMap(d=>d.changes.filter(c=>c.kind===kind&&(c.field==='name'||c.field==='description')).map(c=>({key:contentLocKey(c.id,c.field),language:c.container,value:c.value})));
}
export function contentLocalisationPanel(o:Options,kind:ContentLocKind,changed:()=>void){
 const root=document.createElement('details'),summary=document.createElement('summary'),language=document.createElement('select'),field=document.createElement('select'),load=document.createElement('button'),value=document.createElement('textarea'),original=document.createElement('small'),apply=document.createElement('button'),restore=document.createElement('button'),status=document.createElement('p');
 summary.textContent=o.label('Content localisation');
 for(const [key,name] of [['english','English'],['korean','한국어']])language.append(new Option(name,key));
 for(const [key,name] of [['name','Name'],['description','Description']])field.append(new Option(o.label(name),key));
 language.setAttribute('aria-label',o.label('Localisation language'));field.setAttribute('aria-label',o.label('Localisation field'));value.setAttribute('aria-label',o.label('Localisation text'));value.rows=3;value.maxLength=2000;value.style.width='100%';
 for(const b of [load,apply,restore])b.type='button';load.textContent=o.label('Load localisation');apply.textContent=o.label('Apply');restore.textContent=o.label('Restore original');original.style.display='block';status.setAttribute('role','status');root.append(summary,language,field,load,original,value,apply,restore,status);
 let id='',generation=0,busy=false,slot:(NonNullable<ReturnType<typeof findContentLocSlot>> & {missing?:boolean})|undefined;
 const cache=new Map<string,{path:string;raw:string}[]>();
 function change(v:string):ContentChange{return {kind,container:language.value,id,field:field.value,value:v};}
 function current(){return slot&&o.drafts().find(d=>d.path===slot!.path)?.changes.find(c=>c.kind===kind&&c.container===language.value&&c.id===id&&c.field===field.value);}
 function controls(){load.disabled=busy||!id;apply.disabled=busy||!slot||!o.editable();restore.disabled=apply.disabled||!current();value.disabled=apply.disabled;language.disabled=field.disabled=busy;}
 function hydrate(){slot=undefined;value.value='';original.textContent='';status.textContent='';if(id&&cache.has(language.value)){try{slot=findContentLocSlot(cache.get(language.value)!,language.value,id,field.value);if(slot){if(!contentLocPath(slot.path,kind,language.value))throw Error(o.label('Localisation key exists in another domain'));original.textContent=o.label('Original value')+': '+slot.value;value.value=current()?.value??slot.value;}else{
 const sources=cache.get(language.value)!;
 const prior=o.drafts().find(d=>d.changes.some(c=>c.kind===kind&&c.container===language.value&&c.id===id&&c.field===field.value));
 const target=prior?sources.find(s=>s.path===prior.path):sources.filter(s=>contentLocPath(s.path,kind,language.value)).sort((a,b)=>a.path.localeCompare(b.path))[0];
 if(target){slot={path:target.path,original:target.raw,value:'',missing:true};value.value=current()?.value??'';original.textContent=o.label('New localisation key')+' · '+target.path;}
 else status.textContent=o.label('No supported existing localisation');
 }}catch(e){slot=undefined;status.textContent=String(e);}}controls();}
 function target(next:string){if(next===id){controls();return;}id=next;generation++;root.hidden=!id;hydrate();}
 function clear(){generation++;id='';cache.clear();slot=undefined;root.hidden=true;hydrate();}
 async function read(){if(busy||!id)return;const ticket=++generation,lang=language.value;busy=true;controls();status.textContent=o.label('Loading source catalog…');try{const paths=o.paths().filter(p=>p.startsWith('localisation/'+lang+'/')&&p.toLowerCase().endsWith('_l_'+lang+'.yml'));if(!paths.length||paths.length>2000)throw Error('Localisation source inventory unavailable');const found=await readCatalogSources(paths,o.read,100*1024*1024,()=>ticket===generation);if(ticket!==generation)return;if(!found.complete)throw Error(found.diagnostics.join('\n'));cache.set(lang,found.value);hydrate();}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}}
 async function save(revert:boolean){if(!slot||busy||!o.editable())return;const ticket=generation,selected=slot,edit=change(value.value.trim());busy=true;controls();try{await o.applyContent(selected.path,selected.original,edit,revert);if(ticket!==generation)return;hydrate();changed();status.textContent=o.label('Project content updated');}catch(e){if(ticket===generation)status.textContent=String(e);}finally{busy=false;controls();}}
 language.addEventListener('change',()=>{generation++;hydrate();});field.addEventListener('change',()=>{generation++;hydrate();});load.addEventListener('click',()=>void read());apply.addEventListener('click',()=>void save(false));restore.addEventListener('click',()=>void save(true));root.hidden=true;controls();return {root,target,clear};
}
