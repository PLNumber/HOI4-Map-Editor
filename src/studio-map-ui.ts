import {layerSummary,matchesLayerSearch} from './map-layer-ui-model.ts';
import {MAP_WORKSPACES,workspaceDefaultMode,workspaceForMode,toolAvailability,type MapWorkspace} from './map-workspace-model.ts';
type Label=(key:string)=>string;
export const MAP_INSPECTOR_SECTIONS=[['overview','Overview'],['province','Province'],['state','State'],['region','Strategic region'],['transport','Transport'],['environment','Environment'],['placement','Placements']] as const;
export type InspectorSection=typeof MAP_INSPECTOR_SECTIONS[number][0];
export class MapInspector{
 private panels=new Map<InspectorSection,HTMLElement>();
 private buttons=new Map<InspectorSection,HTMLButtonElement>();
 private bar=document.createElement('div');
 private body=document.createElement('div');
 private head=document.createElement('div');
 private active:InspectorSection='overview';
 private lastIdentity='';
 private workspace?:ReturnType<typeof mountMapTools>;
 constructor(private root:HTMLElement,private label:Label){
  this.bar.className='studio-inspector-tabs';this.bar.setAttribute('role','tablist');this.body.className='studio-inspector-body';this.head.className='studio-inspector-head';
  for(const [key,title] of MAP_INSPECTOR_SECTIONS){const button=document.createElement('button');button.type='button';button.id='studio-inspect-tab-'+key;button.textContent=label(title);button.setAttribute('role','tab');const panel=document.createElement('section');panel.id='studio-inspect-panel-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);button.setAttribute('aria-controls',panel.id);button.addEventListener('click',()=>{this.active=key;this.draw();});this.buttons.set(key,button);this.panels.set(key,panel);this.bar.append(button);this.body.append(panel);}
  this.bar.addEventListener('keydown',ev=>{const keys=[...this.buttons].filter(([,b])=>!b.hidden).map(([k])=>k);if(!keys.length)return;const i=keys.indexOf(this.active);let next=i;if(ev.key==='ArrowLeft')next=(i+keys.length-1)%keys.length;else if(ev.key==='ArrowRight')next=(i+1)%keys.length;else if(ev.key==='Home')next=0;else if(ev.key==='End')next=keys.length-1;else return;ev.preventDefault();this.active=keys[next];this.draw();this.buttons.get(this.active)?.focus();});root.replaceChildren(this.head,this.bar,this.body);
 }
 connectTools(workspace:ReturnType<typeof mountMapTools>){this.workspace=workspace;}
 focusSection(key:InspectorSection){if(this.target(key).childElementCount){this.active=key;this.draw();}}
 reset(identity:string,title:string,preferred:InspectorSection='overview',preserveActive=false,selected=true){this.workspace?.clear();this.workspace?.setSelection(selected?title:null);if(identity!==this.lastIdentity){if(!preserveActive)this.active=preferred;this.lastIdentity=identity;this.root.scrollTop=0;}this.head.textContent=title;for(const panel of this.panels.values())panel.replaceChildren();}
 target(key:InspectorSection){return this.panels.get(key)!;}
 refreshLabels(){for(const [key,title] of MAP_INSPECTOR_SECTIONS)this.buttons.get(key)!.textContent=this.label(title);}
 finish(){if(this.workspace){for(const [key,panel] of this.panels){if(key==='overview')continue;for(const node of Array.from(panel.children)){if(node instanceof HTMLElement&&node.matches('[data-map-tools],.v-inspector-action,.studio-map-action-section,.v-inspector-edit-actions,.v-raster-controls'))this.workspace.add(key,node);}}this.workspace.finish();}if(!this.target(this.active).childElementCount)this.active=MAP_INSPECTOR_SECTIONS.find(([key])=>this.target(key).childElementCount)?.[0]??'overview';this.draw();}
 private draw(){for(const [key,panel] of this.panels){const available=panel.childElementCount>0;const button=this.buttons.get(key)!;button.hidden=!available;button.setAttribute('aria-selected',String(key===this.active));button.tabIndex=key===this.active?0:-1;panel.hidden=key!==this.active||!available;}}
}
// Reparent existing controls and retain all handlers, IDs, checked values, and availability rules.
export function groupMapLayers(panel:HTMLElement,label:Label,sourceLabels:ReadonlyMap<string,string>=new Map()){
 const groups:[string,string[]][]=[
  ['Boundaries',['v-province','v-state','v-country','v-region','v-coast','v-water','v-impassable','v-blocked']],
  ['Display options',['v-adaptive','v-crisp','v-hover-enabled']],
  ['Transport and supply',['v-overlay-rail','v-overlay-supply','v-overlay-railLevels','v-overlay-seaLinks']],
  ['Cities and economy',['v-overlay-vp','v-overlay-cityNames','v-overlay-industry','v-overlay-capitals']],
  ['Military facilities',['v-overlay-port','v-overlay-airfield','v-overlay-fort','v-overlay-coastalFort']],
  ['Environment',['v-env-load','v-rivers-toggle','v-env-status']]
 ];
 const sections:{section:HTMLDetailsElement;title:HTMLElement;count:HTMLElement;key:string;inputs:HTMLInputElement[]}[]=[];
 const parent=panel.closest('details'),summary=parent?.querySelector('summary');
 const originalLabels=new WeakMap<HTMLElement,string>();const savedOpen=new Map<HTMLDetailsElement,boolean>();let filtering=false;
 const total=document.createElement('span');total.className='studio-layer-total';summary?.append(total);
 const search=document.createElement('input');search.type='search';search.className='studio-layer-search';search.placeholder=label('Filter layers');search.setAttribute('aria-label',search.placeholder);panel.prepend(search);
 for(const [key,ids] of groups){
  const section=document.createElement('details');section.className='studio-layer-group';section.open=key==='Boundaries';
  const title=document.createElement('span'),count=document.createElement('span'),head=document.createElement('summary'),body=document.createElement('div');body.className='studio-layer-body';title.textContent=label(key);count.className='studio-layer-count';head.append(title,count);section.append(head,body);
  const inputs:HTMLInputElement[]=[];
  for(const id of ids){const el=panel.querySelector<HTMLElement>('#'+id);if(el){const node=el.closest('label')??el;originalLabels.set(node,sourceLabels.get(id)??node.textContent??'');body.append(node);if(el instanceof HTMLInputElement&&el.type==='checkbox')inputs.push(el);}}
  sections.push({section,title,count,key,inputs});panel.append(section);
 }
 for(const hr of panel.querySelectorAll(':scope > hr'))hr.remove();
 const empty=document.createElement('p');empty.className='studio-layer-empty';empty.setAttribute('role','status');empty.hidden=true;panel.append(empty);
 function refresh(){let active=0,available=0,matched=0;const q=search.value.trim();
  if(q&&!filtering){for(const {section} of sections)savedOpen.set(section,section.open);filtering=true;}
  if(!q&&filtering){for(const {section} of sections)section.open=savedOpen.get(section)??false;savedOpen.clear();filtering=false;}
  for(const {section,count,inputs,key} of sections){const s=layerSummary(inputs);active+=s.active;available+=s.available;count.textContent=s.active+'/'+s.available;count.title=s.unavailable?label('Unavailable layers')+': '+s.unavailable:'';
   const matchGroup=matchesLayerSearch(q,key,label(key));let found=matchGroup;
   for(const node of section.querySelectorAll<HTMLElement>('.studio-layer-body > label, .studio-layer-body > button, .studio-layer-body > small')){const match=!q||matchGroup||matchesLayerSearch(q,node.textContent??'',originalLabels.get(node)??'');node.hidden=!match;if(match)found=true;const input=node.querySelector('input');if(input instanceof HTMLInputElement)node.classList.toggle('studio-layer-unavailable',input.disabled);}
   section.hidden=!!q&&!found;if(found)matched++;if(q&&found)section.open=true;
  }
  // Preferences, not a count of rendered geometry; adaptive overview may suppress borders.
  empty.hidden=!q||matched>0;empty.textContent=label('No matching map layers');total.textContent=' '+active+'/'+available;total.title=label('Enabled available layer controls');
 }
 panel.addEventListener('change',refresh);panel.addEventListener('map-layer-refresh',refresh);search.addEventListener('input',refresh);parent?.addEventListener('toggle',refresh);
 const observer=new MutationObserver(refresh);for(const {inputs} of sections)for(const input of inputs)observer.observe(input,{attributes:true,attributeFilter:['disabled','checked']});
 refresh();
 return ()=>{for(const {title,key} of sections)title.textContent=label(key);search.placeholder=label('Filter layers');search.setAttribute('aria-label',search.placeholder);if(summary){const text=[...summary.childNodes].find(n=>n.nodeType===Node.TEXT_NODE);if(text)text.textContent=label('Layers');}refresh();};
}

// Existing authoring controls are moved (not cloned); native guards and listeners remain intact.
export function mountMapTools(layout:HTMLElement,toolbar:HTMLElement,label:Label,mode:HTMLSelectElement,focus:(key:InspectorSection)=>void,canEdit:()=>boolean=()=>true){
 const root=document.createElement('aside');root.className='studio-map-tools';root.setAttribute('aria-label',label('Map tools'));
 const top=document.createElement('div'),heading=document.createElement('h3'),hide=document.createElement('button'),edit=document.createElement('button'),hint=document.createElement('p'),selection=document.createElement('p'),availability=document.createElement('div'),content=document.createElement('div'),tabs=document.createElement('div');
 top.className='studio-map-tools-head';heading.textContent=label('Map tools');hide.type=edit.type='button';hide.className='studio-map-tools-toggle';hide.setAttribute('aria-expanded','true');tabs.className='studio-map-workspaces';tabs.setAttribute('role','group');tabs.setAttribute('aria-label',label('Map workspaces'));content.className='studio-map-tools-content';hint.className='studio-map-tools-hint';selection.className='studio-map-selection';selection.setAttribute('aria-live','polite');availability.className='studio-map-availability';
 const groups=new Map<MapWorkspace,HTMLElement>(),buttons=new Map<MapWorkspace,HTMLButtonElement>();let active:MapWorkspace=workspaceForMode(mode.value,'province'),editing=false,collapsed=false,selected:string|null=null;
 for(const [key,title] of MAP_WORKSPACES){const button=document.createElement('button');button.type='button';button.textContent=label(title);button.dataset.mapWorkspace=key;button.addEventListener('click',()=>{active=key;const value=workspaceDefaultMode(key);if(value&&mode.value!==value){const option=Array.from(mode.options).find(o=>o.value===value);if(option&&!option.disabled){mode.value=value;mode.dispatchEvent(new Event('change',{bubbles:true}));}}focus(key);draw();});tabs.append(button);buttons.set(key,button);const group=document.createElement('section');group.dataset.mapToolGroup=key;groups.set(key,group);content.append(group);}
 function draw(){const editable=canEdit();if(!editable)editing=false;const group=groups.get(active)!;const controls=Array.from(group.querySelectorAll<HTMLButtonElement>('button')).map(b=>({disabled:b.disabled,hidden:(()=>{for(let node:HTMLElement|null=b;node&&node!==group;node=node.parentElement)if(node.hidden)return true;return false;})()}));const state=toolAvailability(selected!==null,editable,controls);root.classList.toggle('studio-map-tools-collapsed',collapsed);layout.classList.toggle('map-tools-hidden',collapsed);heading.hidden=collapsed;edit.hidden=collapsed;hide.textContent=collapsed?'›':'‹';hide.title=label(collapsed?'Show map tools':'Hide map tools');hide.setAttribute('aria-label',hide.title);hide.setAttribute('aria-expanded',String(!collapsed));edit.disabled=!editable;edit.textContent=label(editing?'Edit mode':'View mode');edit.setAttribute('aria-pressed',String(editing));selection.hidden=availability.hidden=hint.hidden=collapsed;selection.textContent=selected??label('No map entity selected');availability.textContent=state.available+'/'+state.total;availability.title=label('Enabled tool controls');availability.setAttribute('aria-label',availability.title+' '+availability.textContent);availability.hidden=collapsed||!editing;hint.hidden=collapsed||(editing&&state.reason==='ready');hint.textContent=label(!editable?'Read only':!editing?'Enable edit mode to show tools':state.reason==='no-selection'?'Select a compatible map entity':state.reason==='no-tools'?'No tools for this selection':state.reason==='unavailable'?'All tools currently disabled':'Select a tool');content.hidden=collapsed||!editing;
  for(const [key,g] of groups){g.hidden=key!==active;buttons.get(key)!.setAttribute('aria-pressed',String(key===active));}
 }
 hide.addEventListener('click',()=>{collapsed=!collapsed;draw();});edit.addEventListener('click',()=>{editing=!editing;draw();});
 mode.addEventListener('change',()=>{active=workspaceForMode(mode.value,active);focus(active);draw();});
 top.append(heading,hide);root.append(top,edit,selection,availability,hint,content);layout.prepend(root);toolbar.prepend(tabs);draw();
 return {setSelection(title:string|null){selected=title;},clear(){for(const g of groups.values())g.replaceChildren();},add(key:InspectorSection,node:HTMLElement){if(key!=='overview')groups.get(key)?.append(node);},finish(){draw();},refreshLabels(){heading.textContent=label('Map tools');root.setAttribute('aria-label',heading.textContent);tabs.setAttribute('aria-label',label('Map workspaces'));for(const [key,title] of MAP_WORKSPACES)buttons.get(key)!.textContent=label(title);draw();}};
}
