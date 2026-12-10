// Native-generated integer SVG paths; isolated from the editable map and journal.
export type ReferenceProvince={id:number;rgb:string;kind:string;terrain:string;continent:string;area:number;path:string};
export type ReferenceMap={width:number;height:number;definitions:number;definition_file:string;province_file:string;provinces:ReferenceProvince[]};
export function referenceMapPreview(label:(s:string)=>string){
 const root=document.createElement('section'),info=document.createElement('p'),selected=document.createElement('p'),zoom=document.createElement('input'),viewport=document.createElement('div');
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 zoom.type='range';zoom.min='1';zoom.max='8';zoom.step='0.5';zoom.value='1';zoom.setAttribute('aria-label',label('Zoom'));
 viewport.style.cssText='overflow:auto;max-height:55vh;border:1px solid currentColor;';svg.style.cssText='display:block;width:100%;height:auto;background:#253849';svg.setAttribute('fill-rule','evenodd');
 viewport.append(svg);root.append(info,zoom,viewport,selected);root.hidden=true;
 let current:ReferenceMap|undefined,byId=new Map<number,ReferenceProvince>(),active:SVGPathElement|undefined;
 function clear(){current=undefined;byId.clear();active=undefined;svg.replaceChildren();info.textContent=selected.textContent='';root.hidden=true;zoom.value='1';svg.style.width='100%';}
 function show(data:ReferenceMap){
  clear();current=data;byId=new Map(data.provinces.map(p=>[p.id,p]));
  svg.setAttribute('viewBox','0 0 '+data.width+' '+data.height);const frag=document.createDocumentFragment();
  for(const p of data.provinces){const path=document.createElementNS(svg.namespaceURI,'path') as SVGPathElement;path.setAttribute('d',p.path);path.setAttribute('fill',p.rgb);path.dataset.province=String(p.id);frag.append(path);}
  svg.append(frag);info.textContent=data.width+' × '+data.height+' · '+data.provinces.length+'/'+data.definitions+' · '+data.definition_file+' · '+data.province_file;root.hidden=false;
 }
 zoom.addEventListener('input',()=>{svg.style.width=Number(zoom.value)*100+'%';});
 svg.addEventListener('click',event=>{if(!current||!(event.target instanceof SVGPathElement))return;const p=byId.get(Number(event.target.dataset.province));if(!p)return;if(active){active.removeAttribute('stroke');active.removeAttribute('stroke-width');active.removeAttribute('vector-effect');}
  active=event.target;active.setAttribute('stroke','#fff');active.setAttribute('stroke-width','2');active.setAttribute('vector-effect','non-scaling-stroke');selected.textContent='#'+p.id+' · '+p.kind+' · '+p.terrain+' · '+label('Continent')+': '+p.continent+' · '+p.area+' px · '+p.rgb;
 });
 return {root,clear,show};
}
