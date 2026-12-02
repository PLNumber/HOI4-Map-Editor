import { linePaths, markerPath, type Link, type Marker } from './transport-model';
import { projection } from './render-geometry';
const NS='http://www.w3.org/2000/svg';
export type OverlayLayer='rail'|'supply'|'vp'|'cityNames';
export const OVERLAY_LAYERS:OverlayLayer[]=['rail','supply','vp','cityNames'];
const railColors=['#b052b8','#917b61','#836b51','#645241','#42382e','#29241f'];
function element<K extends keyof SVGElementTagNameMap>(name:K){return document.createElementNS(NS,name);}
export class TransportOverlay{
 private groups=new Map<OverlayLayer,SVGGElement>();
 private vp:Marker[]=[];private lastView='';private lastLabels='';private labelNodes:SVGTextElement[]=[];
 constructor(private svg:SVGSVGElement){
  for(const layer of OVERLAY_LAYERS){const g=element('g');g.style.display='none';svg.append(g);this.groups.set(layer,g);}
  for(let i=0;i<48;i++){const t=element('text');t.setAttribute('fill','#17242b');t.setAttribute('stroke','#f7f5ee');t.setAttribute('paint-order','stroke');t.setAttribute('stroke-linejoin','round');t.style.display='none';this.groups.get('cityNames')!.append(t);this.labelNodes.push(t);}
 }
 private path(d:string,color:string,width:number,cap:'round'|'square'='round'){
  const p=element('path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',String(width));p.setAttribute('stroke-linecap',cap);p.setAttribute('vector-effect','non-scaling-stroke');return p;
 }
 setData(links:Link[],supply:Marker[],vp:Marker[]){
  const rg=this.groups.get('rail')!,sg=this.groups.get('supply')!,vg=this.groups.get('vp')!;
  rg.replaceChildren();sg.replaceChildren();vg.replaceChildren();
  for(const [level,d] of [...linePaths(links)].sort((a,b)=>a[0]-b[0])){
   const width=level===0?2:1+Math.min(5,level)*.48;
   rg.append(this.path(d,'#faf7ec',width+1.5),this.path(d,railColors[Math.min(5,level)],width));
  }
  const sp=markerPath(supply);if(sp)sg.append(this.path(sp,'#fff5dc',9,'square'),this.path(sp,'#ad741c',6.5,'square'));
  const small=markerPath(vp.filter(m=>(m.value??0)<10)),large=markerPath(vp.filter(m=>(m.value??0)>=10));
  if(small)vg.append(this.path(small,'#f7f4e8',5.5),this.path(small,'#304553',3.5));
  if(large)vg.append(this.path(large,'#f7f4e8',8),this.path(large,'#304553',5.5));
  this.vp=vp.filter(m=>m.label).sort((a,b)=>(b.value??0)-(a.value??0)||a.id-b.id);this.lastLabels='';
 }
 render(view:number[],width:number,height:number,enabled:ReadonlySet<OverlayLayer>){
  const visible=enabled.size>0;this.svg.style.display=visible?'block':'none';if(!visible)return;
  for(const [k,g] of this.groups){const display=enabled.has(k)?'':'none';if(g.style.display!==display)g.style.display=display;}
  const key=view.join(' ');if(key!==this.lastView){this.svg.setAttribute('viewBox',key);this.lastView=key;}
  const labelKey=key+'|'+width+'|'+height+'|'+enabled.has('cityNames');if(labelKey===this.lastLabels)return;this.lastLabels=labelKey;
  if(!enabled.has('cityNames'))return;
  const p=projection(view,width,height),placed:number[][]=[];let used=0;
  if(p.scale>=.65)for(const m of this.vp){
   const [x,y]=m.point,px=x*p.scale+p.x+7,py=y*p.scale+p.y-7,w=Math.min(220,m.label!.length*6.5+4);
   if(px<0||py<12||px+w>width||py>height)continue;
   const box=[px,py-12,px+w,py+3];if(placed.some(a=>a[0]<box[2]&&a[2]>box[0]&&a[1]<box[3]&&a[3]>box[1]))continue;
   const t=this.labelNodes[used++];t.textContent=m.label!;t.setAttribute('x',String(x+7/p.scale));t.setAttribute('y',String(y-7/p.scale));t.setAttribute('font-size',String(11/p.scale));t.setAttribute('stroke-width',String(2.5/p.scale));t.style.display='';placed.push(box);if(used===this.labelNodes.length)break;
  }
  for(let i=used;i<this.labelNodes.length;i++)this.labelNodes[i].style.display='none';
 }
}
