import {focusLayout} from './focus-layout.ts';
export function focusGraph(label:(s:string)=>string,onSelect:(index:number)=>void){
 const root=document.createElement('div'),note=document.createElement('small'),scroller=document.createElement('div'),surface=document.createElement('div');
 scroller.style.overflow='auto';scroller.style.maxHeight='min(340px,48vh)';scroller.style.maxWidth='100%';surface.style.position='relative';scroller.append(surface);root.append(note,scroller);
 const buttons=new Map<number,HTMLButtonElement>();
 function select(index:number,scroll=false){for(const [i,button] of buttons){button.setAttribute('aria-pressed',String(i===index));button.style.outline=i===index?'2px solid #7cb6ff':'';}if(scroll)buttons.get(index)?.scrollIntoView({block:'nearest',inline:'nearest'});}
 function set(layout:ReturnType<typeof focusLayout>|undefined){
  surface.replaceChildren();buttons.clear();note.textContent='';surface.style.width=surface.style.height='';if(!layout)return;
  const points=[...layout.positions.entries()];
  note.textContent=label('Source layout only')+' · '+points.length+'/'+layout.nodes.length+' · '+label('Solid: required · dashed: alternative · red: exclusive');
  if(!points.length)return;
  const xs=points.map(([,p])=>p.x),ys=points.map(([,p])=>p.y),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;
  if(points.length>500||dx>120||dy>100){note.textContent+=' · '+label('Layout exceeds preview bounds');return;}
  const width=(dx+1)*110+16,height=(dy+1)*76+16;surface.style.width=width+'px';surface.style.height=height+'px';
  const center=(i:number)=>{const p=layout.positions.get(i)!;return {x:(p.x-left)*110+63,y:(p.y-top)*76+38};};
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.style.position='absolute';svg.style.pointerEvents='none';
  for(const e of layout.edges){const a=center(e.from),b=center(e.to),line=document.createElementNS(svg.namespaceURI,'line');for(const [k,v] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(k,String(v));line.setAttribute('stroke',e.kind==='exclusive'?'#e16e6e':'#8a9baa');line.setAttribute('stroke-width','2');if(e.kind!=='required')line.setAttribute('stroke-dasharray','5 4');svg.append(line);}
  surface.append(svg);
  for(const [i] of points){const n=layout.nodes[i],p=center(i),button=document.createElement('button');button.type='button';button.textContent=n.id;button.title=n.id;button.style.position='absolute';button.style.left=(p.x-49)+'px';button.style.top=(p.y-24)+'px';button.style.width='98px';button.style.height='48px';button.style.fontSize='11px';button.style.overflow='hidden';button.style.overflowWrap='anywhere';button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>onSelect(i));surface.append(button);buttons.set(i,button);}
 }
 return {root,set,select};
}
