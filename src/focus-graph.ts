import {focusLayout,FOCUS_NODE_LIMIT} from './focus-layout.ts';
import {drawAssetPreview} from './asset-preview.ts';
import type {PreviewAsset} from './entity-image-preview.ts';
import {clampFocusZoom,fitFocusZoom,focusZoomScroll,focusVisibleScroll,FOCUS_ZOOM_MIN,FOCUS_ZOOM_MAX} from './focus-viewport.ts';
import {focusBoard,routeFocusLink,focusLinkPath,focusLinkMidpoint,FOCUS_ICON_W,FOCUS_ICON_H,FOCUS_GRID_X,FOCUS_GRID_Y} from './focus-board.ts';
import {focusDragDelta} from './focus-drag.ts';
export function focusGraph(label:(s:string)=>string,onSelect:(index:number)=>void,load:(reference:string)=>Promise<PreviewAsset>,name:(id:string)=>string,editing?:{canMove:(index:number)=>boolean;move:(index:number,dx:number,dy:number)=>void;pickRelationTarget?:(index:number)=>boolean}){
 const root=document.createElement('div'),note=document.createElement('small'),scroller=document.createElement('div'),extent=document.createElement('div'),surface=document.createElement('div'),toolbar=document.createElement('div'),zoomText=document.createElement('output');
 root.className='focus-graph';toolbar.className='focus-graph-toolbar';scroller.className='focus-graph-viewport';extent.className='focus-graph-extent';surface.className='focus-graph-surface';
 scroller.tabIndex=0;scroller.setAttribute('aria-label',label('Focus tree viewport'));zoomText.setAttribute('aria-live','polite');
 const control=(text:string,key:string,action:()=>void)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.title=label(key);b.setAttribute('aria-label',label(key));b.addEventListener('click',action);return b;};
 const minus=control('−','Zoom out',()=>zoomTo(scale/1.25)),plus=control('+','Zoom in',()=>zoomTo(scale*1.25)),fit=control(label('Fit'),'Fit',()=>{zoomTo(fitFocusZoom(width,height,scroller.clientWidth,scroller.clientHeight),false);scroller.scrollTo(0,0);}),reset=control('1:1','Actual size',()=>zoomTo(1)),locate=control('◎','Locate selected focus',()=>reveal(selected));
 const moveToggle=control('✥','Move focus nodes',()=>{endRelationPick();moving=!moving;refreshMove();});moveToggle.hidden=!editing;
 toolbar.append(minus,zoomText,plus,fit,reset,locate,moveToggle,note);extent.append(surface);scroller.append(extent);root.append(toolbar,scroller);
 const buttons=new Map<number,HTMLButtonElement>();
 // Load only from the selected local source. Never bundle Paradox assets.
 let skin:Promise<{frame?:string;exclusive?:string}>|undefined;
 const skinAsset=async(path:string,w:number,h:number,frame?:{frames:number;index:number})=>{try{const img=await load(path),canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;await drawAssetPreview(canvas,img.path,img.bytes,frame);return canvas.toDataURL('image/png');}catch{return undefined;}};
 function sourceSkin(){return skin??=Promise.all([skinAsset('gfx/interface/tiles/tiled_focus_bg.dds',998,1031),skinAsset('gfx/interface/focusview/focus_link_exclusive.dds',32,32,{frames:3,index:1})]).then(([frame,exclusive])=>({frame,exclusive}));}
let generation=0,scale=1,width=0,height=0,selected=-1,identity='',observer:IntersectionObserver|undefined,moving=false,pickingRelation=false;
 let activeDrag:(()=>void)|undefined;
 function refreshMove(){root.dataset.moveMode=String(moving);moveToggle.setAttribute('aria-pressed',String(moving));moveToggle.disabled=!buttons.size||!editing||![...buttons.keys()].some(i=>editing.canMove(i));if(moveToggle.disabled&&moving){moving=false;root.dataset.moveMode='false';moveToggle.setAttribute('aria-pressed','false');}if(!moving)activeDrag?.();}
 function report(message:string){note.textContent=message;note.title=message;}
 function endRelationPick(message?:string){if(!pickingRelation)return;pickingRelation=false;delete root.dataset.relationPick;if(message)report(message);}
 function beginRelationPick(){if(!editing?.pickRelationTarget||!buttons.has(selected))return;moving=false;refreshMove();pickingRelation=true;root.dataset.relationPick='true';report(label('Select a relation target on the graph — Esc to cancel'));scroller.focus({preventScroll:true});}
 function bindMove(button:HTMLButtonElement,index:number){
  let drag:{id:number;x:number;y:number;left:number;top:number;scale:number;dx:number;dy:number;started:boolean}|undefined,suppressClick=false;
  function cancel(){const old=drag;drag=undefined;button.style.transform='';delete button.dataset.dragging;if(activeDrag===cancel)activeDrag=undefined;if(old&&button.hasPointerCapture(old.id))button.releasePointerCapture(old.id);}
  button.addEventListener('pointerdown',e=>{suppressClick=false;if(!moving||!editing?.canMove(index)||e.button!==0||!e.isPrimary)return;activeDrag?.();drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:scroller.scrollLeft,top:scroller.scrollTop,scale,dx:0,dy:0,started:false};activeDrag=cancel;button.setPointerCapture(e.pointerId);});
  button.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;const px=e.clientX-drag.x+scroller.scrollLeft-drag.left,py=e.clientY-drag.y+scroller.scrollTop-drag.top;if(!drag.started&&Math.hypot(px,py)<5)return;drag.started=true;const delta=focusDragDelta(px,py,drag.scale);drag.dx=delta.x;drag.dy=delta.y;button.dataset.dragging='true';button.style.transform='translate('+delta.x*FOCUS_GRID_X+'px,'+delta.y*FOCUS_GRID_Y+'px)';e.preventDefault();});
  button.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;const {started,dx,dy}=drag;cancel();if(!started)return;suppressClick=true;e.preventDefault();if((dx||dy)&&editing?.canMove(index))editing.move(index,dx,dy);});
  button.addEventListener('pointercancel',cancel);button.addEventListener('lostpointercapture',cancel);
  button.addEventListener('click',e=>{if(suppressClick){suppressClick=false;e.preventDefault();return;}if(pickingRelation){if(editing?.pickRelationTarget?.(index))endRelationPick(label('Relation target selected — choose an operation'));else report(label('Select another supported focus'));return;}onSelect(index);});
 }
 root.addEventListener('keydown',e=>{if(e.key==='Escape'&&(activeDrag||pickingRelation)){activeDrag?.();endRelationPick(label('Relation target selection cancelled'));e.preventDefault();e.stopPropagation();}});

 function applyScale(){extent.style.width=Math.ceil(width*scale)+'px';extent.style.height=Math.ceil(height*scale)+'px';surface.style.transform='scale('+scale+')';zoomText.textContent=Math.round(scale*100)+'%';minus.disabled=!width||scale<=FOCUS_ZOOM_MIN;plus.disabled=!width||scale>=FOCUS_ZOOM_MAX;fit.disabled=reset.disabled=!width;locate.disabled=!buttons.has(selected);}
 function zoomTo(next:number,center=true){activeDrag?.();const before=scale,x=scroller.scrollLeft,y=scroller.scrollTop;scale=clampFocusZoom(next);applyScale();if(center){scroller.scrollLeft=focusZoomScroll(x,scroller.clientWidth,before,scale);scroller.scrollTop=focusZoomScroll(y,scroller.clientHeight,before,scale);}}
 function reveal(index:number){const b=buttons.get(index);if(!b)return;scroller.scrollLeft=focusVisibleScroll(b.offsetLeft*scale,b.offsetWidth*scale,scroller.scrollLeft,scroller.clientWidth,width*scale);scroller.scrollTop=focusVisibleScroll(b.offsetTop*scale,b.offsetHeight*scale,scroller.scrollTop,scroller.clientHeight,height*scale);}
 function select(index:number,scroll=false){if(index!==selected)endRelationPick(label('Relation target selection cancelled'));selected=index;for(const [i,b]of buttons)b.setAttribute('aria-pressed',String(i===index));locate.disabled=!buttons.has(index);if(scroll)reveal(index);}
 function set(layout:ReturnType<typeof focusLayout>|undefined,key=''){
  activeDrag?.();endRelationPick();const ticket=++generation,previousX=scroller.scrollLeft,previousY=scroller.scrollTop,same=!!key&&key===identity;identity=key;observer?.disconnect();observer=undefined;surface.replaceChildren();buttons.clear();selected=-1;note.textContent='';width=height=0;surface.style.width=surface.style.height='';if(!same){scale=1;moving=false;}applyScale();refreshMove();if(!layout)return;
  const points=[...layout.positions.entries()];note.textContent=label('Source layout only')+' · '+points.length+'/'+layout.nodes.length;note.title=label('Solid: required · dashed: alternative · red: exclusive');
  if(!points.length)return;
  const xs=points.map(([,p])=>p.x),ys=points.map(([,p])=>p.y),left=Math.min(...xs),top=Math.min(...ys),dx=Math.max(...xs)-left,dy=Math.max(...ys)-top;
  if(layout.nodes.length>FOCUS_NODE_LIMIT||dx>512||dy>512){note.textContent+=' · '+label('Layout exceeds preview bounds');return;}
  const board=focusBoard(layout.positions);width=board.width;height=board.height;surface.style.width=width+'px';surface.style.height=height+'px';
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('width',String(width));svg.setAttribute('height',String(height));svg.style.position='absolute';svg.style.pointerEvents='none';
  const exclusionMarks:{image:SVGImageElement;fallback:SVGTextElement}[]=[];
  let obstructed=0;const ordered=[...layout.edges].sort((a,b)=>Number(a.kind==='exclusive')-Number(b.kind==='exclusive'));
  for(const e of ordered){const route=routeFocusLink(board.boxes,e.from,e.to,e.kind),points=route.points,line=document.createElementNS('http://www.w3.org/2000/svg','path');line.setAttribute('d',focusLinkPath(points));line.setAttribute('class','focus-link focus-link-'+e.kind);if(!route.clear){obstructed++;line.dataset.obstructed='true';}line.dataset.kind=e.kind;line.dataset.from=String(e.from);line.dataset.to=String(e.to);svg.append(line);
   if(e.kind==='exclusive'){const mid=focusLinkMidpoint(points),fallback=document.createElementNS('http://www.w3.org/2000/svg','text'),image=document.createElementNS('http://www.w3.org/2000/svg','image');fallback.setAttribute('x',String(mid.x));fallback.setAttribute('y',String(mid.y));fallback.setAttribute('class','focus-exclusive-fallback');fallback.textContent='×';image.setAttribute('x',String(mid.x-12));image.setAttribute('y',String(mid.y-12));image.setAttribute('width','24');image.setAttribute('height','24');image.style.display='none';svg.append(fallback,image);exclusionMarks.push({image,fallback});}
  }
  if(obstructed)note.title+=' · '+label('Unresolved focus connections')+': '+obstructed;
  void sourceSkin().then(({frame,exclusive})=>{if(ticket!==generation)return;if(frame)root.style.setProperty('--focus-source-frame','url('+frame+')');if(exclusive)for(const mark of exclusionMarks){mark.image.setAttribute('href',exclusive);mark.image.style.display='';mark.fallback.style.display='none';}});
  surface.append(svg);
  type Job={reference:string;canvas:HTMLCanvasElement;button:HTMLButtonElement};
  const jobs=new Map<Element,Job>(),pending=new Set<Job>(),finished=new Set<Job>();let active=0;
  function pump(){while(ticket===generation&&active<4&&pending.size){const job=pending.values().next().value!;pending.delete(job);finished.add(job);observer?.unobserve(job.button);active++;void(async()=>{try{const img=await load(job.reference);if(ticket!==generation)return;if(img.frames!==undefined&&img.frames!==1)throw Error('Unsupported sprite frames');await drawAssetPreview(job.canvas,img.path,img.bytes);if(ticket===generation)job.canvas.hidden=false;}catch{if(ticket===generation)job.button.title+=' · '+label('Image preview unavailable');}finally{active--;pump();}})();}}
  for(const [i]of points){const n=layout.nodes[i],p=board.boxes.get(i)!,button=document.createElement('button'),caption=document.createElement('span'),symbol=document.createElement('span');button.type='button';button.className='focus-graph-node';caption.className='focus-graph-name';symbol.className='focus-graph-symbol';caption.textContent=name(n.id);button.title=name(n.id)+' · '+n.id;if(n.imported){button.dataset.imported=n.imported.kind;button.title+=' · '+n.imported.path;}if(n.branchConditions.length||n.offsets.length){button.dataset.conditional='true';button.title+=' · '+label('Conditional layout');}if(n.assumedOffset!==undefined)button.dataset.assumedOffset='true';button.setAttribute('aria-label',name(n.id));button.style.left=(p.x-p.width/2)+'px';button.style.top=p.y+'px';button.style.width=p.width+'px';button.style.height=p.height+'px';const canvas=document.createElement('canvas');canvas.width=FOCUS_ICON_W;canvas.height=FOCUS_ICON_H;canvas.hidden=true;symbol.append(canvas);jobs.set(button,{reference:n.icon??'gfx/interface/goals/goal_unknown.dds',canvas,button});button.append(symbol,caption);button.setAttribute('aria-pressed','false');bindMove(button,i);surface.append(button);buttons.set(i,button);}
  applyScale();refreshMove();scroller.scrollTo(same?previousX:0,same?previousY:0);
  if(typeof IntersectionObserver!=='undefined'){observer=new IntersectionObserver(entries=>{if(ticket!==generation)return;for(const e of entries){const job=jobs.get(e.target);if(!job||finished.has(job))continue;if(e.isIntersecting)pending.add(job);else pending.delete(job);}pump();},{root:scroller,rootMargin:'96px'});for(const b of jobs.keys())observer.observe(b);}
  else{for(const job of jobs.values())pending.add(job);pump();}
 }
 applyScale();refreshMove();return {root,set,select,report,beginRelationPick};
}
