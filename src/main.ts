import { registerVanilla } from "./vanilla";
registerVanilla();
const NS = 'http://www.w3.org/2000/svg';
function el<T extends HTMLElement>(id: string): T { const e=document.getElementById(id); if (!e) throw Error(id); return e as T; }
const input=el<HTMLInputElement>('file'), search=el<HTMLInputElement>('search'), colors=el<HTMLSelectElement>('colors');
const mapFiles=el<HTMLSelectElement>('map-files');
let files:File[]=[];
let mode='provinces', geometry='exact';
const status=el('status'), detail=el('detail'), zoomText=el('zoom'), empty=el('empty');
const svg=document.querySelector<SVGSVGElement>('#map')!;
const layer=document.createElementNS(NS,'g'), highlight=document.createElementNS(NS,'path');
svg.append(layer,highlight);
const landBorders=el<HTMLInputElement>('land-borders'),waterBorders=el<HTMLInputElement>('water-borders');
function updateBorders(){
 svg.classList.toggle('hide-land-borders',!landBorders.checked);
 svg.classList.toggle('hide-water-borders',!waterBorders.checked);
}
landBorders.addEventListener('change',updateBorders);
waterBorders.addEventListener('change',updateBorders);
updateBorders();
highlight.setAttribute('fill','none'); highlight.setAttribute('stroke','#ffcf69'); highlight.setAttribute('stroke-width','.8'); highlight.setAttribute('vector-effect','non-scaling-stroke'); highlight.setAttribute('pointer-events','none');
let width=0,height=0, view=[0,0,1,1], loadId=0;
let paths=new Map<string,SVGPathElement>();
function update(){svg.setAttribute('viewBox',view.join(' '));zoomText.textContent=width?Math.round(100*width/view[2])+'%':'—';}
function fit(){if(width){view=[0,0,width,height];update();}}
function paint(){for(const p of paths.values()){p.setAttribute('fill',(colors.value==='rgb'||p.dataset.type==='state')?p.dataset.rgb!:p.dataset.kind==='land'?'#bdc9b5':p.dataset.kind==='lake'?'#6597ae':'#42677e');}}
function select(p:SVGPathElement|undefined){highlight.removeAttribute('d'); detail.textContent='No region selected'; if(p){highlight.setAttribute('d',p.getAttribute('d')!);detail.textContent=(p.dataset.type==='state'?'State ':'Province ')+p.dataset.id+' · '+p.dataset.kind+(p.dataset.type==='province'&&p.dataset.state?' · State '+p.dataset.state:'')+' · '+p.dataset.rgb;search.value=mode==='states'&&p.dataset.type==='province'?'province-'+p.dataset.id:p.dataset.id!;}}
function parse(text:string){
 if(/<!DOCTYPE/i.test(text))throw Error('DOCTYPE is not supported');
 const doc=new DOMParser().parseFromString(text,'image/svg+xml'); const root=doc.documentElement;
 const box=(root.getAttribute('viewBox')||'').trim().split(/\s+/).map(Number);
 if(root.localName!=='svg'||root.namespaceURI!==NS||box.length!==4||box[0]!==0||box[1]!==0||!box.slice(2).every(v=>Number.isInteger(v)&&v>0&&v<=100000))throw Error('Invalid map viewBox');
 const mapMode=root.getAttribute('data-layer')||'provinces', mapGeometry=root.getAttribute('data-geometry')||'exact';
 if(!['provinces','states'].includes(mapMode)||!['exact','smooth'].includes(mapGeometry))throw Error('Unsupported map mode');
 const next=new Map<string,SVGPathElement>(); const fragment=document.createDocumentFragment();
 for(const item of Array.from(root.children)){
  const match=/^(province|state)-(\d+)$/.exec(item.getAttribute('id')||''); const key=match?.[0], type=match?.[1], id=match?.[2];
  const kind=item.getAttribute('data-kind')||'', rgb=item.getAttribute('fill')||'', d=item.getAttribute('d')||'';
  if(item.localName!=='path'||item.namespaceURI!==NS||!key||!id||!type||next.has(key)||(mapMode==='provinces'&&type!=='province')||!['land','sea','lake'].includes(kind)||!/^#[0-9a-f]{6}$/i.test(rgb)||!/^M[0-9. LMZ]+Z$/.test(d))throw Error('Unsupported province path');
  const p=document.createElementNS(NS,'path');p.dataset.id=id;p.dataset.type=type;p.dataset.kind=kind;const state=item.getAttribute('data-state');if(state&&/^\d+$/.test(state))p.dataset.state=state;p.dataset.rgb=rgb;p.setAttribute('d',d);p.setAttribute('fill-rule','evenodd');p.setAttribute('vector-effect','non-scaling-stroke');next.set(key,p);fragment.append(p);
 }
 if(!next.size)throw Error('Map is empty');
 return {next,fragment,w:box[2],h:box[3],mode:mapMode,geometry:mapGeometry};
}
async function load(f:File){
 const ticket=++loadId;status.textContent='Loading SVG…';
 try{if(f.size>150*1024*1024)throw Error('File exceeds 150 MiB');const data=parse(await f.text());if(ticket!==loadId)return;
 const keepView=width===data.w&&height===data.h;
 layer.replaceChildren(data.fragment);paths=data.next;width=data.w;height=data.h;mode=data.mode;geometry=data.geometry;paint();
 if(!keepView)fit();else update();
 select(undefined);search.value='';search.placeholder=mode==='states'?'State ID':'Province ID';search.setAttribute('aria-label',search.placeholder);empty.hidden=true;
 const regions=Array.from(paths.values()).filter(p=>p.dataset.type===(mode==='states'?'state':'province')).length;
 status.textContent=regions.toLocaleString()+' '+mode+' · '+geometry+' · '+width+' × '+height;
 }catch(e){if(ticket===loadId)status.textContent='Load failed: '+String(e);}
}
input.addEventListener('change',()=>{const selected=Array.from(input.files||[]);input.value='';if(!selected.length)return;files=selected;mapFiles.replaceChildren();for(const [i,f] of files.entries()){const option=document.createElement('option');option.value=String(i);option.textContent=f.name;mapFiles.append(option);}mapFiles.disabled=false;const index=files.findIndex(f=>f.name==='provinces-smooth.svg');mapFiles.selectedIndex=index>=0?index:0;void load(files[mapFiles.selectedIndex]);});
mapFiles.addEventListener('change',()=>{const f=files[mapFiles.selectedIndex];if(f)void load(f);});
colors.addEventListener('change',paint);el('fit').addEventListener('click',fit);
el('find').addEventListener('submit',e=>{e.preventDefault();const query=search.value.trim();const p=paths.get(/^\d+$/.test(query)?(mode==='states'?'state-':'province-')+query:query);if(!p){detail.textContent='Region not found';return;}select(p);const b=p.getBBox();const w=Math.max(b.width*2.5,b.height*2.5*width/height,width/100),h=w*height/width;view=[b.x+b.width/2-w/2,b.y+b.height/2-h/2,w,h];update();});
function point(x:number,y:number){const matrix=svg.getScreenCTM();return matrix?new DOMPoint(x,y).matrixTransform(matrix.inverse()):null;}
function zoomAt(x:number,y:number,factor:number){if(!width)return;const p=point(x,y);if(!p)return;const w=Math.max(width/100,Math.min(width*4,view[2]*factor)),k=w/view[2];view=[p.x+(view[0]-p.x)*k,p.y+(view[1]-p.y)*k,w,view[3]*k];update();}
svg.addEventListener('wheel',e=>{e.preventDefault();zoomAt(e.clientX,e.clientY,Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.003));},{passive:false});
for(const [id,f] of [['in',.8],['out',1.25]] as const)el(id).addEventListener('click',()=>{const r=svg.getBoundingClientRect();zoomAt(r.x+r.width/2,r.y+r.height/2,f);});
let drag:{id:number;x:number;y:number;target:SVGPathElement|undefined;moved:boolean}|undefined;
svg.addEventListener('pointerdown',e=>{if(!width||e.button!==0||drag)return;const target=e.target instanceof SVGPathElement&&e.target.parentNode===layer?e.target:undefined;drag={id:e.pointerId,x:e.clientX,y:e.clientY,target,moved:false};svg.setPointerCapture(e.pointerId);});
svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;const a=point(drag.x,drag.y),b=point(e.clientX,e.clientY);if(a&&b){view[0]+=a.x-b.x;view[1]+=a.y-b.y;update();}drag.x=e.clientX;drag.y=e.clientY;drag.moved=true;});
svg.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){if(!drag.moved)select(drag.target);drag=undefined;}});
svg.addEventListener('lostpointercapture',()=>{drag=undefined;});
svg.addEventListener('pointercancel',()=>{drag=undefined;});
