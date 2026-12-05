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
 constructor(private root:HTMLElement,private label:Label){
  this.bar.className='studio-inspector-tabs';this.bar.setAttribute('role','tablist');this.body.className='studio-inspector-body';this.head.className='studio-inspector-head';
  for(const [key,title] of MAP_INSPECTOR_SECTIONS){const button=document.createElement('button');button.type='button';button.id='studio-inspect-tab-'+key;button.textContent=label(title);button.setAttribute('role','tab');const panel=document.createElement('section');panel.id='studio-inspect-panel-'+key;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);button.setAttribute('aria-controls',panel.id);button.addEventListener('click',()=>{this.active=key;this.draw();});this.buttons.set(key,button);this.panels.set(key,panel);this.bar.append(button);this.body.append(panel);}
  this.bar.addEventListener('keydown',ev=>{const keys=[...this.buttons].filter(([,b])=>!b.hidden).map(([k])=>k);if(!keys.length)return;const i=keys.indexOf(this.active);let next=i;if(ev.key==='ArrowLeft')next=(i+keys.length-1)%keys.length;else if(ev.key==='ArrowRight')next=(i+1)%keys.length;else if(ev.key==='Home')next=0;else if(ev.key==='End')next=keys.length-1;else return;ev.preventDefault();this.active=keys[next];this.draw();this.buttons.get(this.active)?.focus();});root.replaceChildren(this.head,this.bar,this.body);
 }
 reset(identity:string,title:string,preferred:InspectorSection='overview',preserveActive=false){if(identity!==this.lastIdentity){if(!preserveActive)this.active=preferred;this.lastIdentity=identity;this.root.scrollTop=0;}this.head.textContent=title;for(const panel of this.panels.values())panel.replaceChildren();}
 target(key:InspectorSection){return this.panels.get(key)!;}
 refreshLabels(){for(const [key,title] of MAP_INSPECTOR_SECTIONS)this.buttons.get(key)!.textContent=this.label(title);}
 finish(){if(!this.target(this.active).childElementCount)this.active=MAP_INSPECTOR_SECTIONS.find(([key])=>this.target(key).childElementCount)?.[0]??'overview';this.draw();}
 private draw(){for(const [key,panel] of this.panels){const available=panel.childElementCount>0;const button=this.buttons.get(key)!;button.hidden=!available;button.setAttribute('aria-selected',String(key===this.active));button.tabIndex=key===this.active?0:-1;panel.hidden=key!==this.active||!available;}}
}
// Reparent existing controls and retain all handlers, IDs, checked values, and availability rules.
export function groupMapLayers(panel:HTMLElement,label:Label){
 const groups:[string,string[]][]=[
  ['Boundaries',['v-province','v-state','v-country','v-region','v-coast','v-water','v-impassable','v-blocked']],
  ['Display options',['v-adaptive','v-crisp','v-hover-enabled']],
  ['Transport and supply',['v-overlay-rail','v-overlay-supply','v-overlay-railLevels','v-overlay-seaLinks']],
  ['Cities and economy',['v-overlay-vp','v-overlay-cityNames','v-overlay-industry','v-overlay-capitals']],
  ['Military facilities',['v-overlay-port','v-overlay-airfield','v-overlay-fort','v-overlay-coastalFort']],
  ['Environment',['v-env-load','v-rivers-toggle','v-env-status']]
 ];
 const titles:{node:HTMLElement;key:string}[]=[];
 for(const [key,ids] of groups){const section=document.createElement('section');section.className='studio-layer-group';const title=document.createElement('h3');title.textContent=label(key);titles.push({node:title,key});section.append(title);for(const id of ids){const el=panel.querySelector<HTMLElement>('#'+id);if(el)section.append(el.closest('label')??el);}panel.append(section);}
 for(const hr of panel.querySelectorAll(':scope > hr'))hr.remove();
 return ()=>{for(const {node,key} of titles)node.textContent=label(key);};
}
