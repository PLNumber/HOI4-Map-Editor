import {focusLayout} from './focus-layout.ts';
import {drawAssetPreview} from './asset-preview.ts';
import type {PreviewAsset} from './entity-image-preview.ts';
import {clampFocusZoom,fitFocusZoom,focusZoomScroll,focusVisibleScroll,FOCUS_ZOOM_MIN,FOCUS_ZOOM_MAX} from './focus-viewport.ts';
export function focusGraph(label:(s:string)=>string,onSelect:(index:number)=>void,load:(reference:string)=>Promise<PreviewAsset>,name:(id:string)=>string){
 const root=document.createElement('div'),note=document.createElement('small'),scroller=document.createElement('div'),extent=document.createElement('div'),surface=document.createElement('div'),toolbar=document.createElement('div'),zoomText=document.createElement('output');
 root.className='focus-graph';toolbar.className='focus-graph-toolbar';scroller.className='focus-graph-viewport';extent.className='focus-graph-extent';surface.className='focus-graph-surface';
 scroller.tabIndex=0;scroller.setAttribute('aria-label',label('Focus tree viewport'));zoomText.setAttribute('aria-live','polite');
 const control=(text:string,key:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.title=label(key);b.setAttribute('aria-label',label(key));b.addEventListener('click',action);return b;};
 const minus=control('−','Zoom out',()=>zoomTo(scale/1.25)),plus=control('+','Zoom in',()=>zoomTo(scale*1.25)),fit=control(label('Fit'),'Fit',()=>{zoomTo(fitFocusZoom(width,height,scroller.clientWidth,scroller.clientHeight),false);scroller.scrollTo(0,0);}),reset=control('1:1','Actual size',()=>zoomTo(1)),locate=control('◎','Locate selected focus',()=>reveal(selected));
 toolbar.append(minus,zoomText,plus,fit,reset,locate,note);extent.append(surface);scroller.append(extent);root.append(toolbar,scroller);
 const buttons=new Map<number,HTMLButtonElement>();let generation=0,scale=1,width=0,height=0,selected=-1,identity='',observer:IntersectionObserver|undefined;
 function applyScale(){extent.style.width=Math.ceil(width*scale)+'px';extent.style.height=Math.ceil(height*scale)+'px';surface.style.transform='scale('+scale+')';zoomText.textContent=Math.round(scale*100)+'%';minus.disabled=!width||scale<=FOCUS_ZOOM_MIN;plus.disabled=!width||scale>=FOCUS_ZOOM_MAX;fit.disabled=reset.disabled=!width;locate.disabled=!buttons.has(selected);}
 function zoomTo(next:number,center=true){const before=scale,x=scroller.scrollLeft,y=scroller.scrollTop;scale=clampFocusZoom(next);applyScale();if(center){scroller.scrollLeft=focusZoomScroll(x,scroller.clientWidth,before,scale);scroller.scrollTop=focusZoomScroll(y,scroller.clientHeight,before,scale);}}
 function reveal(index:number){const b=buttons.get(index);if(!b)return;scroller.scrollLeft=focusVisibleScroll(b.offsetLeft*scale,b.offsetWidth*scale,scroller.scrollLeft,scroller.clientWidth,width*scale);scroller.scrollTop=focusVisibleScroll(b.offsetTop*scale,b.offsetHeight*scale,scroller.scrollTop,scroller.clientHeight,height*scale);}
 function select(index:number,scroll=false){selected=index;for(const [i,b]of buttons)b.setAttribute('aria-pressed',String(i===index));locate.disabled=!buttons.has(index);if(scroll)reveal(index);}
 function set(layout:ReturnType<typeof focusLayout>|undefined,key=''){
  const ticket=++generation,previousX=scroller.scrollLeft,previousY=scroller.scrollTop,same=!!key&&key===identity;identity=key;observer?.disconnect();observer=undefined;surface.replaceChildren();buttons.clear();selected=-1;note.textContent='';width=height=0;surface.style.width=surface.style.height='';if(!same)scale=1;applyScale();if(!layout)return;
  const points=[...layout.positions.entries()];note.textContent=label('Source layout only')+' · '+points.length+'/'+layout.nodes.length;note.title=label('Solid: required · dashed: alternative · red: exclusive');
  if(!points.length)return;
  const xs=points.map(([,p])=>p.x),ys=points.map(([,p])=>p.y),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;
  if(points.length>500||dx>120||dy>100){note.textContent+=' · '+label('Layout exceeds preview bounds');return;}
  width=(dx+1)*136+16;height=(dy+1)*96+16;surface.style.width=width+'px';surface.style.height=height+'px';
  const center=(i:number)=>{const p=layout.positions.get(i)!;return {x:(p.x-left)*136+76,y:(p.y-top)*96+48};};
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.style.position='absolute';svg.style.pointerEvents='none';
  for(const e of layout.edges){const a=center(e.from),b=center(e.to),line=document.createElementNS(svg.namespaceURI,'line');for(const [k,v] of Object.entries({x1:a.x,y1:a.y,x2:b.x,y2:b.y}))line.setAttribute(k,String(v));line.setAttribute('stroke',e.kind==='exclusive'?'#e16e6e':'#8a9baa');line.setAttribute('stroke-width','2');if(e.kind!=='required')line.setAttribute('stroke-dasharray','5 4');svg.append(line);}
  surface.append(svg);
  type Job={reference:string;canvas:HTMLCanvasElement;button:HTMLButtonElement};
  const jobs=new Map<Element,Job>(),pending=new Set<Job>(),finished=new Set<Job>();let active=0;
  function pump(){while(ticket===generation&&active<4&&pending.size){const job=pending.values().next().value!;pending.delete(job);finished.add(job);observer?.unobserve(job.button);active++;void(async()=>{try{const img=await load(job.reference);if(ticket!==generation)return;if(img.frames!==undefined&&img.frames!==1)throw Error('Unsupported sprite frames');await drawAssetPreview(job.canvas,img.path,img.bytes);if(ticket===generation)job.canvas.hidden=false;}catch{if(ticket===generation)job.button.title+=' · '+label('Image preview unavailable');}finally{active--;pump();}})();}}
  for(const [i]of points){const n=layout.nodes[i],p=center(i),button=document.createElement('button'),caption=document.createElement('span');button.type='button';button.className='focus-graph-node';caption.textContent=name(n.id);button.title=n.id;button.style.left=(p.x-61)+'px';button.style.top=(p.y-36)+'px';if(n.icon){const canvas=document.createElement('canvas');canvas.width=40;canvas.height=40;canvas.hidden=true;button.append(canvas);jobs.set(button,{reference:n.icon,canvas,button});}button.append(caption);button.setAttribute('aria-pressed','false');button.addEventListener('click',()=>onSelect(i));surface.append(button);buttons.set(i,button);}
  applyScale();scroller.scrollTo(same?previousX:0,same?previousY:0);
  if(typeof IntersectionObserver!=='undefined'){observer=new IntersectionObserver(entries=>{if(ticket!==generation)return;for(const e of entries){const job=jobs.get(e.target);if(!job||finished.has(job))continue;if(e.isIntersecting)pending.add(job);else pending.delete(job);}pump();},{root:scroller,rootMargin:'96px'});for(const b of jobs.keys())observer.observe(b);}
  else{for(const job of jobs.values())pending.add(job);pump();}
 }
 applyScale();return {root,set,select};
}
