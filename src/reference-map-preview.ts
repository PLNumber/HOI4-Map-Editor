import {terrainCandidates,terrainColor,continentName,type TerrainCatalog} from './map-terrain-catalog.ts';
// Native-generated integer SVG paths; isolated from the editable map and journal.
export type ReferenceProvince={id:number;rgb:string;kind:string;terrain:string;continent:string;area:number;path:string};
export type ReferenceMap={width:number;height:number;definitions:number;definition_file:string;province_file:string;config_source:string;definition_source:string;province_source:string;provinces:ReferenceProvince[]};
export function referenceMapPreview(label:(s:string)=>string){
 const root=document.createElement('section'),info=document.createElement('p'),selected=document.createElement('p'),zoom=document.createElement('input'),viewport=document.createElement('div');
 const mode=document.createElement('select'),definition=document.createElement('pre');mode.setAttribute('aria-label',label('Map coloring'));mode.append(new Option(label('Province RGB'),'rgb'),new Option(label('Terrain categories'),'terrain'));
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 zoom.type='range';zoom.min='1';zoom.max='8';zoom.step='0.5';zoom.value='1';zoom.setAttribute('aria-label',label('Zoom'));
 viewport.style.cssText='overflow:auto;max-height:55vh;border:1px solid currentColor;';svg.style.cssText='display:block;width:100%;height:auto;background:#253849';svg.setAttribute('fill-rule','evenodd');
 viewport.append(svg);root.append(info,mode,zoom,viewport,selected,definition);root.hidden=true;
 let catalog:TerrainCatalog={records:[],diagnostics:[],complete:false},continents:string[]=[],current:ReferenceMap|undefined,byId=new Map<number,ReferenceProvince>(),active:SVGPathElement|undefined;
 function clear(){current=undefined;byId.clear();active=undefined;svg.replaceChildren();info.textContent=selected.textContent=definition.textContent='';mode.value='rgb';catalog={records:[],diagnostics:[],complete:false};continents=[];root.hidden=true;zoom.value='1';svg.style.width='100%';}
 function show(data:ReferenceMap,terrain:TerrainCatalog,names:string[],physicalOnly=true){
  clear();catalog=terrain;continents=names;current=data;mode.disabled=!physicalOnly;byId=new Map(data.provinces.map(p=>[p.id,p]));
  svg.setAttribute('viewBox','0 0 '+data.width+' '+data.height);const frag=document.createDocumentFragment();
  for(const p of data.provinces){const path=document.createElementNS(svg.namespaceURI,'path') as SVGPathElement;path.setAttribute('d',p.path);path.setAttribute('fill',p.rgb);path.dataset.province=String(p.id);frag.append(path);}
  svg.append(frag);info.textContent=data.width+' × '+data.height+' · '+data.provinces.length+'/'+data.definitions+' · '+data.definition_file+' · '+data.province_file+' · default.map: '+data.config_source+' · CSV: '+data.definition_source+' · BMP: '+data.province_source;root.hidden=false;
 }
 mode.addEventListener('change',()=>{for(const path of Array.from(svg.querySelectorAll('path'))){const p=byId.get(Number(path.dataset.province));if(p)path.setAttribute('fill',mode.value==='terrain'?(terrainColor(catalog,p.terrain)??'#666666'):p.rgb);}if(current)info.textContent=current.width+' × '+current.height+' · '+current.provinces.length+'/'+current.definitions+' · '+current.definition_file+' · '+current.province_file+(mode.value==='terrain'?' · '+label('Gray: no unique source terrain color'):'');});
 zoom.addEventListener('input',()=>{svg.style.width=Number(zoom.value)*100+'%';});
 svg.addEventListener('click',event=>{if(!current||!(event.target instanceof SVGPathElement))return;const p=byId.get(Number(event.target.dataset.province));if(!p)return;if(active){active.removeAttribute('stroke');active.removeAttribute('stroke-width');active.removeAttribute('vector-effect');}
  active=event.target;active.setAttribute('stroke','#fff');active.setAttribute('stroke-width','2');active.setAttribute('vector-effect','non-scaling-stroke');selected.textContent='#'+p.id+' · '+p.kind+' · '+p.terrain+' · '+label('Continent')+': '+p.continent+(continentName(continents,p.continent)?' · '+continentName(continents,p.continent):'')+' · '+p.area+' px · '+p.rgb;
  const candidates=terrainCandidates(catalog,p.terrain);definition.textContent=candidates.length?candidates.map(r=>r.path+'\n'+r.raw).join('\n\n'):label('No physical terrain definition');
 });
 return {root,clear,show};
}
