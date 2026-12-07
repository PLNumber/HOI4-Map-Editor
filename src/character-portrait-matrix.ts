import {entityImagePreview,type ImageReference,type PreviewAsset} from './entity-image-preview.ts';
import {portraitMatrixSlots} from './character-portrait-matrix-model.ts';

export function characterPortraitMatrix(label:(s:string)=>string,load:(reference:string)=>Promise<PreviewAsset>,canEdit:(field:string)=>boolean,edit:(field:string)=>void){
 const root=document.createElement('details'),heading=document.createElement('summary'),grid=document.createElement('div');
 heading.textContent=label('Character portraits');root.open=true;root.hidden=true;
 grid.style.display='grid';grid.style.gridTemplateColumns='repeat(3,minmax(0,1fr))';grid.style.gap='8px';
 const extra=entityImagePreview(label,load,104,140);root.append(heading,grid,extra.root);
 let previews:ReturnType<typeof entityImagePreview>[]=[];
 function reset(){for(const preview of previews)preview.reset();previews=[];extra.reset();grid.replaceChildren();root.hidden=true;}
 function set(items:readonly ImageReference[]){
  reset();root.hidden=false;
  const {slots,other}=portraitMatrixSlots(items);
  for(const slot of slots){
   const cell=document.createElement('div'),title=document.createElement('small');
   cell.style.minWidth='0';cell.style.border='1px solid var(--line, #64717b)';cell.style.borderRadius='4px';cell.style.padding='4px';
   title.textContent=label(slot.category)+' · '+label(slot.size);cell.append(title);
   if(slot.items.length===1){
    const preview=entityImagePreview(label,load,slot.size==='large'?78:48,slot.size==='large'?105:50);
    preview.set(slot.items);previews.push(preview);cell.append(preview.root);
    const field='portraits.'+slot.label;
    if(canEdit(field)){const button=document.createElement('button');button.type='button';button.textContent=label('Edit');button.setAttribute('aria-label',label('Edit')+' '+title.textContent);button.addEventListener('click',()=>{if(canEdit(field))edit(field);});cell.append(button);}
   }else{const note=document.createElement('p');note.textContent=label(slot.items.length?'Ambiguous image slot':'Missing image');cell.append(note);}
   grid.append(cell);
  }
  extra.set(other);
 }
 return {root,set,reset};
}
