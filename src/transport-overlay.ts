import type { FacilityKind } from './facility-model';
import { railwayLabels, type Label } from './map-details';
import { linePaths, markerPath, type Link, type Marker } from './transport-model';
import { projection } from './render-geometry';
const NS='http://www.w3.org/2000/svg';
export type OverlayLayer='rail'|'supply'|'vp'|'cityNames'|'railLevels'|'industry'|'capitals'|'port'|'airfield'|'fort'|'coastalFort'|'seaLinks';
export const OVERLAY_LAYERS:OverlayLayer[]=['rail','supply','vp','cityNames','railLevels','industry','capitals','port','airfield','fort','coastalFort','seaLinks'];
const railColors=['#b052b8','#917b61','#836b51','#645241','#42382e','#29241f'];
function element<K extends keyof SVGElementTagNameMap>(name:K){return document.createElementNS(NS,name);}
export class TransportOverlay{
 private groups=new Map<OverlayLayer,SVGGElement>();
 private labelData=new Map<OverlayLayer,Label[]>();private lastView='';private lastLabels='';private labelNodes:SVGTextElement[]=[];private labels:SVGGElement;
 constructor(private svg:SVGSVGElement){
  for(const layer of OVERLAY_LAYERS){const g=element('g');g.style.display='none';svg.append(g);this.groups.set(layer,g);}
  this.labels=element('g');svg.append(this.labels);
  for(let i=0;i<96;i++){const t=element('text');t.setAttribute('fill','#17242b');t.setAttribute('stroke','#f7f5ee');t.setAttribute('paint-order','stroke');t.setAttribute('stroke-linejoin','round');t.style.display='none';this.labels.append(t);this.labelNodes.push(t);}
 }
 private path(d:string,color:string,width:number,cap:'round'|'square'='round'){
  const p=element('path');p.setAttribute('d',d);p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',String(width));p.setAttribute('stroke-linecap',cap);p.setAttribute('vector-effect','non-scaling-stroke');return p;
 }
 setData(links:Link[],supply:Marker[],vp:Marker[],industry:Label[]=[],capitals:Marker[]=[],facilities:ReadonlyMap<FacilityKind,Marker[]>=new Map(),seaPath=''){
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
  const cg=this.groups.get('capitals')!;cg.replaceChildren();const cp=markerPath(capitals);if(cp)cg.append(this.path(cp,'#fff4d5',13,'square'),this.path(cp,'#9b3d4b',9,'square'));
  this.labelData.set('cityNames',vp.filter(m=>m.label).map(m=>({id:'vp:'+m.id,point:m.point,text:m.label!,priority:m.value??0})).sort((a,b)=>b.priority-a.priority));
  const sea=this.groups.get('seaLinks')!;sea.replaceChildren();if(seaPath){const p=this.path(seaPath,'#307da0',1.8);p.setAttribute('stroke-dasharray','5 4');sea.append(p);}
  const styles:Record<FacilityKind,{color:string;prefix:string;cap:'square'|'round'}>={port:{color:'#155f99',prefix:'N',cap:'square'},airfield:{color:'#7453a0',prefix:'A',cap:'round'},fort:{color:'#895324',prefix:'F',cap:'square'},coastalFort:{color:'#1c8b82',prefix:'C',cap:'round'}};
  for(const kind of ['port','airfield','fort','coastalFort'] as const){
   const group=this.groups.get(kind)!,style=styles[kind],markers=facilities.get(kind)||[];group.replaceChildren();
   const d=markerPath(markers);if(d)group.append(this.path(d,'#fff5df',10,style.cap),this.path(d,style.color,7,style.cap));
   this.labelData.set(kind,markers.map(m=>({id:kind+':'+m.id,point:m.point,text:style.prefix+' '+(m.value??'?'),priority:m.value??0})).sort((a,b)=>b.priority-a.priority));
  }
  this.labelData.set('railLevels',railwayLabels(links));this.labelData.set('industry',industry.slice().sort((a,b)=>b.priority-a.priority));this.labelData.set('capitals',capitals.map(m=>({id:'capital:'+m.id,point:m.point,text:m.label||'',priority:1})));this.lastLabels='';
 }
 render(view:number[],width:number,height:number,enabled:ReadonlySet<OverlayLayer>){
  const visible=enabled.size>0;this.svg.style.display=visible?'block':'none';if(!visible)return;
  for(const [k,g] of this.groups){const display=enabled.has(k)?'':'none';if(g.style.display!==display)g.style.display=display;}
  const key=view.join(' ');if(key!==this.lastView){this.svg.setAttribute('viewBox',key);this.lastView=key;}
  const labelKey=key+'|'+width+'|'+height+'|'+[...enabled].sort().join(',');if(labelKey===this.lastLabels)return;this.lastLabels=labelKey;
  const p=projection(view,width,height),placed:number[][]=[];let used=0;
  for(const layer of ['capitals','industry','cityNames','railLevels','port','airfield','fort','coastalFort'] as const){
   if(!enabled.has(layer)||(layer==='railLevels'&&!enabled.has('rail')))continue;
   const minScale=layer==='capitals'?.2:layer==='industry'?.35:layer==='railLevels'?1.5:.65;
   if(p.scale<minScale)continue;
   let count=0;
   for(const m of this.labelData.get(layer)||[]){
    const [x,y]=m.point,center=layer==='industry'||layer==='railLevels',w=Math.min(240,m.text.length*7+6);
    const dx=center?-w/2:8,dy=center?4:-8,px=x*p.scale+p.x+dx,py=y*p.scale+p.y+dy;
    if(px<0||py<12||px+w>width||py>height)continue;
    const box=[px-2,py-12,px+w+2,py+4];if(placed.some(a=>a[0]<box[2]&&a[2]>box[0]&&a[1]<box[3]&&a[3]>box[1]))continue;
    const t=this.labelNodes[used++];t.textContent=m.text;t.setAttribute('x',String(x+dx/p.scale));t.setAttribute('y',String(y+dy/p.scale));t.setAttribute('font-size',String(11/p.scale));t.setAttribute('stroke-width',String(3/p.scale));t.setAttribute('font-weight',layer==='industry'||layer==='railLevels'?'700':'500');t.setAttribute('fill',layer==='capitals'?'#852d3b':layer==='industry'?'#203c2e':layer==='railLevels'?'#624627':'#17242b');t.style.display='';placed.push(box);
    if(++count>=32||used===this.labelNodes.length)break;
   }
   if(used===this.labelNodes.length)break;
  }
  for(let i=used;i<this.labelNodes.length;i++)this.labelNodes[i].style.display='none';
 }
}
