import type {AssetInventory,AssetSource} from './asset-catalog.ts';
import {drawAssetPreview} from './asset-preview.ts';
type Options={label:(s:string)=>string;list:()=>Promise<AssetInventory>;read:(path:string)=>Promise<ArrayBuffer|number[]>};
export function mountAssetBrowser(button:HTMLButtonElement,o:Options){
 const d=document.createElement('dialog');d.id='v-asset-browser';
 const title=document.createElement('h2'),search=document.createElement('input'),list=document.createElement('select'),canvas=document.createElement('canvas'),status=document.createElement('p'),close=document.createElement('button');
 const layout=document.createElement('div');layout.className='asset-browser-layout';list.size=12;search.type='search';canvas.width=320;canvas.height=240;status.setAttribute('role','status');close.type='button';
 const panel=document.createElement('div');panel.append(canvas,status);layout.append(list,panel);d.append(title,search,layout,close);document.body.append(d);
 let files:AssetSource[]=[],generation=0,previewTicket=0;
 function filter(){previewTicket++;canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);const q=search.value.toLowerCase();const matching=files.filter(r=>r.path.toLowerCase().includes(q));list.replaceChildren(...matching.slice(0,300).map(r=>new Option(r.path,r.path)));list.selectedIndex=-1;status.textContent=Math.min(matching.length,300)+' / '+matching.length+(matching.length>300?' · '+o.label('Refine search to show more images'):'');}
 search.addEventListener('input',filter);
 list.addEventListener('change',async()=>{const path=list.value,ticket=++previewTicket;canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height);status.textContent=o.label('Loading image…');
  try{const raw=await o.read(path);if(ticket!==previewTicket||!d.open)return;const temporary=document.createElement('canvas');temporary.width=canvas.width;temporary.height=canvas.height;const img=await drawAssetPreview(temporary,path,new Uint8Array(raw));if(ticket!==previewTicket||!d.open)return;canvas.getContext('2d')?.drawImage(temporary,0,0);status.textContent=img.width+' × '+img.height+' · '+o.label('Original image');}
  catch(error){if(ticket===previewTicket&&d.open)status.textContent=o.label('Image preview unavailable')+': '+String(error);}
 });
 button.addEventListener('click',async()=>{if(d.open)return;const ticket=++generation;title.textContent=o.label('Image assets');search.placeholder=o.label('Find image path');search.setAttribute('aria-label',search.placeholder);list.setAttribute('aria-label',title.textContent);close.textContent=o.label('Close');search.value='';files=[];filter();d.showModal();status.textContent=o.label('Loading image inventory…');try{const data=await o.list();if(ticket!==generation||!d.open)return;files=data.files;filter();if(data.warnings.length)status.textContent+=' · '+o.label('Incomplete source inventory');}catch(error){if(ticket===generation&&d.open)status.textContent=String(error);}});
 close.addEventListener('click',()=>d.close());d.addEventListener('close',()=>{generation++;previewTicket++;files=[];});
}
