import {focusLayout} from './focus-layout.ts';
import {drawAssetPreview} from './asset-preview.ts';
import type {PreviewAsset} from './entity-image-preview.ts';
export function focusGraph(label:(s:string)=>string,onSelect:(index:number)=>void,load:(reference:string)=>Promise<PreviewAsset>,name:(id:string)=>string){
 const root=document.createElement('div'),note=document.createElement('small'),scroller=document.createElement('div'),surface=document.createElement('div');
 scroller.style.overflow='auto';scroller.style.maxHeight='min(340px,48vh)';scroller.style.maxWidth='100%';surface.style.position='relative';scroller.append(surface);root.append(note,scroller);
 const buttons=new Map<number,HTMLButtonElement>();let generation=0;
 function select(index:number,scroll=false){for(const [i,button] of buttons){button.setAttribute('aria-pressed',String(i===index));button.style.outline=i===index?'2px solid #7cb6ff':'';}if(scroll)buttons.get(index)?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function set(layout:ReturnType<typeof focusLayout>|undefined){
  const ticket=++generation;surface.replaceChildren();buttons.clear();note.textContent='';surface.style.width=surface.style.height='';if(!layout)return;
  const points=[...layout.positions.entries()];
  note.textContent=label('Source layout only')+' · '+points.length+'/'+layout.nodes.length+' · '+label('Solid: required · dashed: alternative · red: exclusive');
  if(!points.length)return;
  const xs=points.map(([,p])=>p.x),ys=points.map(([,p])=>p.y),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;
  if(points.length>500||dx>120||dy>100){note.textContent+=' · '+label('Layout exceeds preview bounds');return;}
  const width=(dx+1)*136+16,height=(dy+1)*96+16;surface.style.width=width+'px';surface.style.height=height+'px';
  const center=(i:number)=>{const p=layout.positions.get(i)!;return {x:(p.x-left)*136+76,y:(p.y-top)*96+48};};
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.style.position='absolute';svg.style.pointerEvents='none';
  for(const e of layout.edges){const a=center(e.from),b=center(e.to),line=document.createElementNS(svg.namespaceURI,'line');for(const [k,v] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(k,String(v));line.setAttribute('stroke',e.kind==='exclusive'?'#e16e6e':'#8a9baa');line.setAttribute('stroke-width','2');if(e.kind!=='required')line.setAttribute('stroke-dasharray','5 4');svg.append(line);}
  surface.append(svg);
  const jobs:{reference:string;canvas:HTMLCanvasElement;button:HTMLButtonElement}[]=[];
  for(const [i] of points){const n=layout.nodes[i],p=center(i),button=document.createElement('button'),caption=document.createElement('span');button.type='button';caption.textContent=name(n.id);button.title=n.id;button.style.position='absolute';button.style.left=(p.x-61)+'px';button.style.top=(p.y-36)+'px';button.style.width='122px';button.style.height='72px';button.style.fontSize='11px';button.style.display='flex';button.style.flexDirection='column';button.style.alignItems='center';button.style.justifyContent='center';button.style.overflow='hidden';caption.style.overflowWrap='anywhere';if(n.icon&&jobs.length<120){const canvas=document.createElement('canvas');canvas.width=32;canvas.height=32;canvas.hidden=true;button.append(canvas);jobs.push({reference:n.icon,canvas,button});}button.append(caption);button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>onSelect(i));surface.append(button);buttons.set(i,button);}
  if(points.filter(([i])=>!!layout.nodes[i].icon).length>120)note.textContent+=' · '+label('First 120 node icons only');
  let cursor=0;void Promise.all(Array.from({length:4},async()=>{while(ticket===generation&&cursor<jobs.length){const job=jobs[cursor++];try{const img=await load(job.reference);if(ticket!==generation)return;if(img.frames!==undefined&&img.frames!==1)throw Error('Unsupported sprite frames');await drawAssetPreview(job.canvas,img.path,img.bytes);if(ticket===generation)job.canvas.hidden=false;}catch{if(ticket===generation)job.button.title+=' · '+label('Image preview unavailable');}}}));
 }
 return {root,set,select};
}
