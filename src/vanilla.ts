import { invoke, isTauri } from '@tauri-apps/api/core';
import { classifyBorder, type BorderLayer } from './boundaries';
// Single-bundle read-only vanilla viewer. The legacy SVG viewer is retained.
type Mode = 'province'|'state'|'region'|'owner'|'terrain'|'continent'|'coastal'|'impassable';
type Province = {id:number;rgb:string;kind:'land'|'sea'|'lake';coastal:string;terrain:string;continent:string;state:number|null;region:number;area:number;path:string};
type Field = {key:string;value:string};
type Entity = {id:number;name:string|null;members:number[];base_owner:string|null;manpower:string|null;category:string|null;impassable:string|null;local_supplies:string|null;fields:Field[];history:Field[];source:string;raw:string;lossy_utf8:boolean};
type Boundary = {a:number;b:number;path:string};
type Bundle = {schema:string;width:number;height:number;provinces:Province[];states:Record<string,Entity>;regions:Record<string,Entity>;country_colors:Record<string,string>;boundaries:Boundary[];political_status:string};
const NS='http://www.w3.org/2000/svg';
const validColor=(s:unknown):s is string=>typeof s==='string'&&/^#[0-9a-f]{6}$/i.test(s);
const positive=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>0;
function validate(raw:unknown):Bundle {
 if(!raw||typeof raw!=='object')throw Error('Invalid bundle');
 const b=raw as Bundle;
 if(b.schema!=='hoi4-vanilla-map/1'||!positive(b.width)||!positive(b.height)||b.width>100000||b.height>100000||!Array.isArray(b.provinces)||!Array.isArray(b.boundaries)||!b.states||!b.regions||!b.country_colors)throw Error('Unsupported map bundle');
 const ids=new Set<number>();
 for(const p of b.provinces){
  if(!positive(p.id)||ids.has(p.id)||!validColor(p.rgb)||!['land','sea','lake'].includes(p.kind)||typeof p.terrain!=='string'||typeof p.coastal!=='string'||typeof p.continent!=='string'||!positive(p.area)||typeof p.path!=='string'||!/^M[0-9 LMZ]+Z$/.test(p.path)||!positive(p.region)||!Object.prototype.hasOwnProperty.call(b.regions,String(p.region))||(p.state!==null&&(!positive(p.state)||!Object.prototype.hasOwnProperty.call(b.states,String(p.state))))||(p.kind==='land'&&p.state===null))throw Error('Invalid province record');
  ids.add(p.id);
 }
 if(!ids.size)throw Error('Empty map');
 const byId=new Map(b.provinces.map(p=>[p.id,p]));
 for(const [kind,entities] of [['state',b.states],['region',b.regions]] as const){
  const assigned=new Set<number>();
  for(const [key,e] of Object.entries(entities)){
   if(!positive(e.id)||String(e.id)!==key||!Array.isArray(e.members)||(kind==='state'&&!e.members.length)||typeof e.raw!=='string'||typeof e.source!=='string'||!Array.isArray(e.fields)||!Array.isArray(e.history))throw Error('Invalid '+kind+' metadata');
   for(const id of e.members){const p=byId.get(id);if(!p||assigned.has(id)||p[kind]!==e.id)throw Error('Invalid '+kind+' membership');assigned.add(id);}
  }
  for(const p of b.provinces)if(p[kind]!==null&&!assigned.has(p.id))throw Error('Missing '+kind+' membership');
 }
 const pairs=new Set<string>();
 for(const e of b.boundaries){const key=e.a+':'+e.b;if(!Number.isSafeInteger(e.a)||e.a<0||!positive(e.b)||e.a>=e.b||(e.a!==0&&!ids.has(e.a))||!ids.has(e.b)||pairs.has(key)||typeof e.path!=='string'||!/^M[0-9 LM]+$/.test(e.path))throw Error('Invalid boundary record');pairs.add(key);}
 if(!pairs.size)throw Error('Missing shared boundaries');
 return b;
}
function palette(key:string):string{let h=2166136261;for(const c of key)h=Math.imul(h^c.charCodeAt(0),16777619);return '#'+[h>>>16,h>>>8,h].map(n=>(105+(n&127)).toString(16).padStart(2,'0')).join('');}
const terrainColors:Record<string,string>={plains:'#bdb47e',forest:'#699167',mountain:'#9ba4ab',hills:'#9da16c',desert:'#d6b77e',jungle:'#3e7952',urban:'#85858c',marsh:'#85a99a',ocean:'#42677e',lakes:'#6597ae'};
function mount(b:Bundle){
 document.body.className='vanilla-app';
 document.body.innerHTML='<header><strong>HOI4 Map Editor</strong><span class="tag">Vanilla atlas · read only</span><select id="v-mode" aria-label="Map mode"><option value="province">Province</option><option value="state">State</option><option value="region">Strategic region</option><option value="owner">Base owner (raw)</option><option value="terrain">Terrain</option><option value="continent">Continent</option><option value="coastal">Coastal (raw)</option><option value="impassable">Impassable states</option></select><form id="v-find"><input id="v-query" aria-label="Search" placeholder="Province ID"><button>Find</button></form><details class="v-layer-menu"><summary>Layers</summary><div class="v-layer-panel"><label><input type="checkbox" id="v-province" checked> Province borders</label><label><input type="checkbox" id="v-state" checked> State borders</label><label><input type="checkbox" id="v-country" checked> Base owner borders</label><label><input type="checkbox" id="v-region"> Strategic region borders</label><label><input type="checkbox" id="v-coast" checked> Coast / land edge</label><label><input type="checkbox" id="v-water"> Water borders</label><label class="v-impassable"><input type="checkbox" id="v-impassable" checked> Impassable states</label><label><input type="checkbox" id="v-crisp" checked> Reduce SVG seams</label></div></details><button id="v-back">Legacy viewer</button></header><div class="vanilla-layout"><main><svg id="v-map" xmlns="http://www.w3.org/2000/svg" aria-label="Unified vanilla map"></svg><nav><button id="v-in">+</button><button id="v-out">−</button><button id="v-fit">Fit</button></nav></main><aside id="v-inspect" aria-label="Region inspector"></aside></div><footer><span id="v-count"></span><span id="v-status" role="status"></span><span id="v-zoom"></span></footer>';
 const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
 const modeEl=el<HTMLSelectElement>('v-mode'), query=el<HTMLInputElement>('v-query'), inspector=el('v-inspect'), status=el('v-status');
 const crisp=el<HTMLInputElement>('v-crisp');
 const svg=document.querySelector<SVGSVGElement>('#v-map')!;
 const fills=document.createElementNS(NS,'g'), lines=document.createElementNS(NS,'g'), hi=document.createElementNS(NS,'path');
 const layerStyles:Record<BorderLayer,[string,number]>={province:['#243b3d',.9],state:['#172a30',1.25],country:['#111c24',1.7],region:['#9d78d5',1.6],coast:['#21343e',1.05],water:['#233c4d',.75],impassable:['#ff4b4b',2.25]};
 const layerOrder:BorderLayer[]=['water','province','coast','state','country','region','impassable'];
 const borderLines=new Map<BorderLayer,SVGPathElement>();
 function line(color:string,width:number){
  const p=document.createElementNS(NS,'path');p.setAttribute('fill','none');p.setAttribute('stroke',color);p.setAttribute('stroke-width',String(width));p.setAttribute('vector-effect','non-scaling-stroke');p.setAttribute('pointer-events','none');p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke-linecap','round');return p;
 }
 for(const name of layerOrder){const [color,width]=layerStyles[name];const p=line(color,width);p.dataset.layer=name;borderLines.set(name,p);lines.append(p);}
 const selectedLine=line('#ffda79',2.1);
 hi.setAttribute('fill','#ffd166');hi.setAttribute('fill-opacity','.27');hi.setAttribute('fill-rule','evenodd');hi.setAttribute('pointer-events','none');
 fills.setAttribute('shape-rendering','crispEdges');
 svg.append(fills,hi,lines,selectedLine);
 const byId=new Map(b.provinces.map(p=>[p.id,p]));const nodes=new Map<number,SVGPathElement>();const frag=document.createDocumentFragment();
 for(const p of b.provinces){const node=document.createElementNS(NS,'path');node.setAttribute('d',p.path);node.setAttribute('fill-rule','evenodd');node.dataset.province=String(p.id);frag.append(node);nodes.set(p.id,node);}fills.append(frag);
 let mode:Mode='province',selected:number|null=null,view=[0,0,b.width,b.height];
 let groups=new Map<string,Province[]>();
 const state=(p:Province)=>p.state===null?undefined:b.states[String(p.state)];
 const owner=(p:Province)=>state(p)?.base_owner||null;
 function group(p:Province):string{
  if(mode==='region')return 'region:'+p.region;
  if(p.kind!=='land')return 'province:'+p.id;
  if(mode==='state'&&p.state!==null)return 'state:'+p.state;
  if(mode==='owner'&&owner(p))return 'owner:'+owner(p);
  return 'province:'+p.id;
 }
 function fill(p:Province):string{
  if(mode==='region')return palette(group(p));
  if(p.kind==='sea')return '#42677e';
  if(p.kind==='lake')return '#6597ae';
  if(mode==='state')return palette(group(p));
  if(mode==='owner'){const o=owner(p),c=o?b.country_colors[o]:null;return validColor(c)?c:o?palette('owner:'+o):'#737b82';}
  if(mode==='terrain')return terrainColors[p.terrain]||palette(p.terrain);
  if(mode==='continent')return palette('continent:'+p.continent);
  if(mode==='coastal')return p.coastal==='true'||p.coastal==='yes'?'#78b5c3':'#bac7ae';
  if(mode==='impassable')return state(p)?.impassable==='yes'?'#bc5252':'#b9c5b2';
  return '#bdc9b5';
 }
 function update(){svg.setAttribute('viewBox',view.join(' '));el('v-zoom').textContent=Math.round(100*b.width/view[2])+'%';}
 function fit(){view=[0,0,b.width,b.height];update();}
 const neighbors=new Map<number,Set<number>>();
 function borders(){
  const parts=new Map<BorderLayer,string[]>(layerOrder.map(n=>[n,[]]));
  for(const e of b.boundaries){
   const a=byId.get(e.a),c=byId.get(e.b)!;
   for(const name of classifyBorder(a,c,b.states))parts.get(name)!.push(e.path);
   if(a){for(const [from,to] of [[a.id,c.id],[c.id,a.id]]){let ns=neighbors.get(from);if(!ns){ns=new Set();neighbors.set(from,ns);}ns.add(to);}}
  }
  for(const [name,p] of borderLines)p.setAttribute('d',parts.get(name)!.join(''));
  visibility();
 }
 function visibility(){
  for(const [name,p] of borderLines)p.style.display=el<HTMLInputElement>('v-'+name).checked?'':'none';
  fills.setAttribute('shape-rendering',crisp.checked?'crispEdges':'auto');
 }
 function field(name:string,value:unknown){const row=document.createElement('div');row.className='v-field';const key=document.createElement('span'),v=document.createElement('span');key.textContent=name;v.textContent=value===null||value===undefined?'Not defined':String(value);row.append(key,v);inspector.append(row);}
 function heading(s:string){const h=document.createElement('h2');h.textContent=s;inspector.append(h);}
 function entityDetail(title:string,e:Entity){
  heading(title);field('ID',e.id);field('Name key',e.name);field('Members',e.members.length);field('Source',e.source);
  if(title==='State'){field('Base owner (raw)',e.base_owner);field('Manpower',e.manpower);field('Category',e.category);field('Local supplies',e.local_supplies);field('Impassable',e.impassable);}
  function fieldsSection(label:string,values:Field[]){
   if(!values.length)return;
   const section=document.createElement('details'),title=document.createElement('summary');title.textContent=label;section.append(title);
   for(const v of values){const row=document.createElement('div');row.className='v-field';const k=document.createElement('span'),value=document.createElement('span');k.textContent=v.key;value.textContent=v.value;row.append(k,value);section.append(row);}
   inspector.append(section);
  }
  if(title==='State'){
   fieldsSection('Resources & economic definitions',e.fields.filter(f=>['resources','manpower','local_supplies','state_category','buildings_max_level_factor'].includes(f.key)));
   fieldsSection('Base politics & facilities (raw)',e.history.filter(f=>['owner','controller','add_core_of','add_claim_by','buildings','victory_points','set_demilitarized_zone','set_compliance','set_resistance','strategic_province_location','strategic_state_location'].includes(f.key)));
   fieldsSection('Access restrictions (raw)',e.fields.filter(f=>['impassable','force_link_ownership_to','impassable_ignored_links'].includes(f.key)));
   fieldsSection('All direct history assignments',e.history);
  }
  if(title==='Strategic region')fieldsSection('Weather & region definitions',e.fields.filter(f=>['weather','naval_terrain','static_modifiers'].includes(f.key)));
  fieldsSection('All top-level assignments',e.fields.filter(f=>!['history','provinces'].includes(f.key)));
  const raw=document.createElement('details');const summary=document.createElement('summary');summary.textContent='Raw source'+(e.lossy_utf8?' (lossy UTF-8 display)':'');const pre=document.createElement('pre');pre.textContent=e.raw;raw.append(summary,pre);inspector.append(raw);
 }
 function select(id:number|null){
  selected=id;hi.removeAttribute('d');selectedLine.removeAttribute('d');inspector.replaceChildren();
  const p=id===null?undefined:byId.get(id);
  if(!p){heading('Inspect a region');field('Provinces',b.provinces.length);field('States',Object.keys(b.states).length);field('Strategic regions',Object.keys(b.regions).length);field('Impassable states',Object.values(b.states).filter(s=>s.impassable==='yes').length);status.textContent=mode==='owner'?b.political_status:'Select a province or search an ID.';return;}
  const key=group(p),members=groups.get(key)||[p];hi.setAttribute('d',members.map(v=>v.path).join(''));
  const ids=new Set(members.map(v=>v.id));selectedLine.setAttribute('d',b.boundaries.filter(e=>ids.has(e.a)!==ids.has(e.b)).map(e=>e.path).join(''));
  if(mode==='owner'&&owner(p)&&p.kind==='land'){heading('Base owner: '+owner(p));field('Land provinces',members.length);field('States',new Set(members.map(v=>v.state)).size);field('Color',validColor(b.country_colors[owner(p)!])?'Game color':'Fallback display color');field('Interpretation','Undated owner directive; not a resolved scenario.');}
  heading('Province '+p.id);field('Type',p.kind);field('RGB',p.rgb);field('Terrain',p.terrain);field('Coastal (raw)',p.coastal);field('Continent ID',p.continent);field('Area (pixels)',p.area);field('Shared-edge neighbors',neighbors.get(p.id)?.size??0);field('State ID',p.state);field('Region ID',p.region);
  const s=state(p);if(s)entityDetail('State',s);const r=b.regions[String(p.region)];if(r)entityDetail('Strategic region',r);
  query.value=mode==='state'&&p.state!==null&&p.kind==='land'?String(p.state):mode==='region'?String(p.region):mode==='owner'&&owner(p)&&p.kind==='land'?owner(p)!:String(p.id);
  status.textContent=mode==='owner'?b.political_status:'Selected '+key.replace(':',' ');
 }
 function changeMode(){
  mode=modeEl.value as Mode;groups=new Map();
  for(const p of b.provinces){const k=group(p),a=groups.get(k);if(a)a.push(p);else groups.set(k,[p]);nodes.get(p.id)!.setAttribute('fill',fill(p));}
  query.placeholder=mode==='state'?'State ID':mode==='region'?'Region ID':mode==='owner'?'Country TAG':'Province ID';select(selected);
 }
 function focus(ps:Province[]){
  let x=Infinity,y=Infinity,r=-Infinity,bot=-Infinity;
  for(const p of ps){const q=nodes.get(p.id)!.getBBox();x=Math.min(x,q.x);y=Math.min(y,q.y);r=Math.max(r,q.x+q.width);bot=Math.max(bot,q.y+q.height);}
  if(!Number.isFinite(x))return;
  const w=Math.max((r-x)*1.5,(bot-y)*1.5*b.width/b.height,b.width/100),h=w*b.height/b.width;
  view=[(x+r-w)/2,(y+bot-h)/2,w,h];update();
 }
 el('v-find').addEventListener('submit',ev=>{
  ev.preventDefault();const q=query.value.trim();let ps:Province[]|undefined;
  if(mode==='owner')ps=groups.get('owner:'+q.toUpperCase());
  else if(mode==='state'||mode==='region'){const prefix=mode+':';ps=groups.get(prefix+q);if(!ps){const dict=mode==='state'?b.states:b.regions;const match=Object.values(dict).find(e=>e.name?.toLowerCase()===q.toLowerCase());if(match)ps=groups.get(prefix+match.id);}}
  else{const p=byId.get(Number(q));if(p)ps=[p];}
  if(!ps?.length){
   if(mode==='region'){
    const e=b.regions[q]||Object.values(b.regions).find(r=>r.name?.toLowerCase()===q.toLowerCase());
    if(e&&Array.isArray(e.members)&&e.members.length===0){
     select(null);inspector.replaceChildren();entityDetail('Strategic region',e);
     field('Geometry','No provinces assigned');status.textContent='Empty strategic region '+e.id+' — definition retained; no map area.';
     query.value=String(e.id);return;
    }
   }
   status.textContent='Region not found';return;
  }
  select(ps[0].id);focus(ps);
 });
 modeEl.addEventListener('change',changeMode);for(const name of layerOrder)el<HTMLInputElement>('v-'+name).addEventListener('change',visibility);crisp.addEventListener('change',visibility);
 el('v-back').addEventListener('click',()=>location.reload());el('v-fit').addEventListener('click',fit);
 function point(x:number,y:number){const m=svg.getScreenCTM();return m?new DOMPoint(x,y).matrixTransform(m.inverse()):null;}
 function zoom(x:number,y:number,f:number){const p=point(x,y);if(!p)return;const w=Math.max(b.width/100,Math.min(b.width*4,view[2]*f)),k=w/view[2];view=[p.x+(view[0]-p.x)*k,p.y+(view[1]-p.y)*k,w,view[3]*k];update();}
 svg.addEventListener('wheel',e=>{e.preventDefault();zoom(e.clientX,e.clientY,Math.exp(Math.max(-100,Math.min(100,e.deltaY))*.003));},{passive:false});
 for(const [id,f] of [['v-in',.8],['v-out',1.25]] as const)el(id).addEventListener('click',()=>{const r=svg.getBoundingClientRect();zoom(r.x+r.width/2,r.y+r.height/2,f);});
 let drag:{id:number;x:number;y:number;province:number|null;moved:boolean}|null=null;
 svg.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;const p=e.target instanceof SVGPathElement?Number(e.target.dataset.province):NaN;drag={id:e.pointerId,x:e.clientX,y:e.clientY,province:byId.has(p)?p:null,moved:false};svg.setPointerCapture(e.pointerId);});
 svg.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<4)return;const a=point(drag.x,drag.y),c=point(e.clientX,e.clientY);if(a&&c){view[0]+=a.x-c.x;view[1]+=a.y-c.y;update();}drag.x=e.clientX;drag.y=e.clientY;drag.moved=true;});
 svg.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){if(!drag.moved)select(drag.province);drag=null;}});
 svg.addEventListener('lostpointercapture',()=>{drag=null;});svg.addEventListener('pointercancel',()=>{drag=null;});
 el('v-count').textContent=b.provinces.length.toLocaleString()+' provinces · '+Object.keys(b.states).length+' states · '+Object.keys(b.regions).length+' regions';
 borders();fit();changeMode();
}
export function registerVanilla(){
 const input=document.getElementById('vanilla-file') as HTMLInputElement|null;
 const auto=document.getElementById('vanilla-default') as HTMLButtonElement|null;
 if(!input||!auto)return;
 let busy=false;
 const status=document.getElementById('status');
 async function open(read:()=>Promise<string>,message:string){
  if(busy)return;busy=true;auto!.disabled=true;input!.disabled=true;
  if(status)status.textContent=message;
  try{const text=await read();const b=validate(JSON.parse(text));mount(b);}
  catch(e){if(status)status.textContent='Vanilla load failed: '+String(e);}
  finally{busy=false;auto!.disabled=false;input!.disabled=false;}
 }
 auto.addEventListener('click',()=>{
  if(!isTauri()){input.click();return;}
  void open(async()=>{
   const raw=await invoke<ArrayBuffer|number[]>('load_default_vanilla');
   const bytes=raw instanceof ArrayBuffer?new Uint8Array(raw):Uint8Array.from(raw);
   if(bytes.byteLength>200*1024*1024)throw Error('Bundle exceeds 200 MiB');
   return new TextDecoder().decode(bytes);
  },'Loading local vanilla map; generating cache if missing…');
 });
 input.addEventListener('change',()=>{const file=input.files?.[0];input.value='';if(!file)return;void open(async()=>{if(file.size>200*1024*1024)throw Error('Bundle exceeds 200 MiB');return file.text();},'Loading vanilla bundle…');});
}
