import {referenceSearch,formActions,showStudioError} from './studio-components.ts';
import {decodeFlagTga} from './country-flags.ts';
import {IMAGE_ACCEPT,prepareImageImport} from './image-import.ts';
import {entityImagePreview,type PreviewAsset} from './entity-image-preview.ts';
import {IDEOLOGY_ICON_SIZE,ideologySpriteName,type IdeologyIconDraft,type IdeologyIconTarget} from './ideology-icons.ts';
type Options={loadImage:(reference:string)=>Promise<PreviewAsset>;label:(s:string)=>string;countries:()=>readonly string[];targets:(tag:string)=>readonly IdeologyIconTarget[];drafts:()=>readonly IdeologyIconDraft[];editable:()=>boolean;apply:(target:IdeologyIconTarget,bytes:number[]|null)=>Promise<string[]>};
export function ideologyIconPanel(o:Options){
 const root=document.createElement('fieldset');root.hidden=true;const legend=document.createElement('legend');legend.textContent=o.label('Custom ideology icons');const list=document.createElement('select');list.setAttribute('aria-label',o.label('Ideology icon target'));const canvas=document.createElement('canvas');const n=IDEOLOGY_ICON_SIZE;canvas.width=canvas.height=n;canvas.style.width=canvas.style.height='96px';canvas.style.imageRendering='pixelated';const input=document.createElement('input');input.type='file';input.accept=IMAGE_ACCEPT;const apply=document.createElement('button');apply.type='button';apply.textContent=o.label('Apply');const remove=document.createElement('button');remove.type='button';remove.textContent=o.label('Remove draft');const note=document.createElement('p');note.setAttribute('role','status');const country=document.createElement('select');country.setAttribute('aria-label',o.label('Ideology icon country'));const original=entityImagePreview(o.label,o.loadImage,64,64);original.root.classList.add('entity-icon-preview');root.append(legend,country,list,original.root,canvas,input,note);referenceSearch(country,o.label);referenceSearch(list,o.label);formActions(root,[apply,remove]);
 let targets:IdeologyIconTarget[]=[],prepared:number[]|undefined,ticket=0,busy=false;
 const selected=()=>targets[Number(list.value)];
 function draw(bytes?:number[]){const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');ctx.clearRect(0,0,n,n);if(bytes){const image=decodeFlagTga(Uint8Array.from(bytes));ctx.putImageData(new ImageData(new Uint8ClampedArray(image.rgba),n,n),0,0);}}
 function current(){const t=selected();return t&&o.drafts().find(d=>d.id===t.id&&d.domain===t.domain&&d.tag===t.tag);}
 function controls(){list.disabled=country.disabled=busy;input.disabled=busy||!selected()||!o.editable();apply.disabled=!prepared||input.disabled;remove.disabled=!current()||input.disabled;}
 function select(){ticket++;prepared=undefined;input.value='';draw(current()?.bytes);const t=selected();original.set(t?.binding?[{label:'Original image',reference:t.binding.texture}]:[]);note.title='';note.textContent=t?ideologySpriteName(t)+' · '+n+' × '+n:'';controls();}
 function reset(){original.reset();ticket++;targets=[];country.replaceChildren();list.replaceChildren();prepared=undefined;input.value='';root.hidden=true;draw();controls();}
 function refresh(){const prior=selected(),tag=country.value;country.replaceChildren();for(const value of ['',...o.countries()]){const opt=document.createElement('option');opt.value=value;opt.textContent=value||o.label('General ideology icon');country.append(opt);}country.value=o.countries().includes(tag)?tag:'';targets=[...o.targets(country.value)];list.replaceChildren();targets.forEach((t,i)=>{const option=document.createElement('option');option.value=String(i);option.textContent=ideologySpriteName(t);list.append(option);});const index=prior?targets.findIndex(t=>t.id===prior.id&&t.domain===prior.domain&&t.tag===prior.tag):-1;if(index>=0)list.value=String(index);root.hidden=!targets.length&&!o.countries().length;select();}
 list.addEventListener('change',select);country.addEventListener('change',refresh);
 input.addEventListener('change',async()=>{const file=input.files?.[0],t=selected();if(!file||!t||busy)return;const id=++ticket;prepared=undefined;controls();try{const [next]=await prepareImageImport(file,[{width:n,height:n,fit:'contain'}]);if(id!==ticket)return;prepared=next;draw(prepared);note.textContent=o.label('Icon preview only — apply to stage');controls();}catch(err){if(id===ticket){showStudioError(note,err);controls();}}});
 async function commit(bytes:number[]|null){
  const t=selected();if(!t||busy||!o.editable())return;
  const id=++ticket;busy=true;controls();note.textContent=o.label('Validating image references…');
  try{const paths=await o.apply(t,bytes);if(id!==ticket)return;select();note.textContent=o.label(bytes===null?'Draft removed':'Image references validated — draft staged')+(paths.length?' · '+paths.length+' '+o.label('Files'):'');note.title=paths.join('\n');}
  catch(err){if(id===ticket)showStudioError(note,err);}
  finally{busy=false;controls();}
 }
 apply.addEventListener('click',()=>{if(prepared)void commit(prepared);});
 remove.addEventListener('click',()=>{void commit(null);});
 controls();return {root,refresh,reset};
}
