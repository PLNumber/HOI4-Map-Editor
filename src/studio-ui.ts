// UI-only composition: preserve existing DOM controls and their event handlers.
type Label=(key:string)=>string;
type Tab={key:string;label:string;nodes:HTMLElement[]};
let nextTab=0;
export function editorTabs(parent:HTMLElement,label:Label,tabs:Tab[],initial=tabs[0].key){
 const root=document.createElement('div');root.className='studio-tabs';
 const bar=document.createElement('div');bar.className='studio-tabbar';bar.setAttribute('role','tablist');
 const panels=document.createElement('div');panels.className='studio-tabpanels';
 const id='studio-tab-'+(++nextTab)+'-';
 const entries=tabs.map(t=>{
  const button=document.createElement('button');button.type='button';button.id=id+t.key;button.textContent=label(t.label);button.setAttribute('role','tab');button.setAttribute('aria-controls',button.id+'-panel');
  const panel=document.createElement('section');panel.className='studio-tabpanel';panel.id=button.id+'-panel';panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);panel.append(...t.nodes);
  const empty=document.createElement('p');empty.className='studio-tab-empty';empty.textContent=label('No editable fields for this selection');panel.append(empty);
  bar.append(button);panels.append(panel);return {t,button,panel,empty};
 });
 function update(){for(const e of entries)e.empty.hidden=e.t.nodes.some(n=>!n.hidden);}
 function select(key:string){if(!entries.some(e=>e.t.key===key))return;for(const e of entries){const active=e.t.key===key;e.button.setAttribute('aria-selected',String(active));e.button.tabIndex=active?0:-1;e.panel.hidden=!active;}update();}
 for(const [n,e] of entries.entries()){e.button.addEventListener('click',()=>select(e.t.key));e.button.addEventListener('keydown',ev=>{let pos=n;if(ev.key==='ArrowLeft')pos=(n+entries.length-1)%entries.length;else if(ev.key==='ArrowRight')pos=(n+1)%entries.length;else if(ev.key==='Home')pos=0;else if(ev.key==='End')pos=entries.length-1;else return;ev.preventDefault();select(entries[pos].t.key);entries[pos].button.focus();});}
 // A required field may be in an inactive tab; reveal it before native validation focuses it.
 root.addEventListener('invalid',ev=>{const target=ev.target;if(target instanceof HTMLElement){const entry=entries.find(e=>e.panel.contains(target));if(entry)select(entry.t.key);}},true);
 const observer=new MutationObserver(update);for(const e of entries)for(const n of e.t.nodes)observer.observe(n,{attributes:true,attributeFilter:['hidden']});
 root.append(bar,panels);parent.append(root);select(initial);
 return {root,select,update};
}
export function studioDialog(dialog:HTMLDialogElement){dialog.classList.add('studio-dialog');}
const domainLabels:Record<string,string>={countries:'Countries',ideologies:'Ideologies',characters:'Characters',countryTraits:'Country traits',unitTraits:'Unit leader traits',advisorCategories:'Advisor categories'};
export function mountStudioShell(label:Label){
 const header=document.querySelector<HTMLElement>('body > header')!,layout=document.querySelector<HTMLElement>('.vanilla-layout')!;
 const get=(id:string)=>document.getElementById(id)!;
 const brand=header.querySelector('strong')!,tag=header.querySelector<HTMLElement>('.tag')!;
 const layer=header.querySelector<HTMLElement>('.v-layer-menu')!;
 const menu=document.createElement('div');menu.className='studio-menubar';
 const menuLabels:{node:HTMLElement;key:string}[]=[];
 function caption(node:HTMLElement,key:string){menuLabels.push({node,key});node.textContent=label(key);}
 function group(key:string,nodes:HTMLElement[]){const d=document.createElement('details');d.className='studio-menu';const summary=document.createElement('summary');caption(summary,key);const popup=document.createElement('div');popup.className='studio-menu-popup';popup.append(...nodes);d.append(summary,popup);menu.append(d);d.addEventListener('toggle',()=>{if(d.open)for(const other of menu.querySelectorAll<HTMLDetailsElement>('details'))if(other!==d)other.open=false;});popup.addEventListener('click',e=>{if(e.target instanceof HTMLButtonElement&&!e.target.disabled)d.open=false;});return d;}
 group('File',[get('v-export'),get('v-back')]);group('Edit',[get('v-undo'),get('v-redo')]);
 const rendererRow=document.createElement('label');const rendererLabel=document.createElement('span');caption(rendererLabel,'Map renderer');rendererRow.append(rendererLabel,get('v-renderer'));
 group('View',[get('v-sidebar'),rendererRow]);
 const settingsRow=document.createElement('label');const settingsLabel=document.createElement('span');caption(settingsLabel,'Language');settingsRow.append(settingsLabel,get('v-language'));group('Settings',[settingsRow]);
 const top=document.createElement('div');top.className='studio-topline';top.append(brand,menu,tag);
 const toolbar=document.createElement('div');toolbar.className='studio-map-toolbar';const mapTitle=document.createElement('span');caption(mapTitle,'Map');mapTitle.className='studio-map-title';toolbar.append(mapTitle,get('v-mode'),get('v-metric'),get('v-find'),layer);
 const side=document.createElement('aside');side.className='studio-navigation';side.setAttribute('aria-label',label('Workspace'));
 const heading=document.createElement('h2');caption(heading,'Workspace');side.append(heading);
 const map=document.createElement('div');map.className='studio-nav-current';caption(map,'Map');map.setAttribute('aria-current','page');side.append(map);
 function navGroup(key:string,ids:string[]){const title=document.createElement('h3');caption(title,key);side.append(title);for(const id of ids){const button=header.querySelector<HTMLButtonElement>('[data-studio-domain="'+id+'"]');if(button){caption(button,domainLabels[id]);side.append(button);}}}
 navGroup('Content',['countries','ideologies','characters']);navGroup('Roles and traits',['advisorCategories','countryTraits','unitTraits']);
 const sources=get('v-sources');side.append(sources);sources.classList.add('studio-source-link');
 const workspace=document.createElement('div');workspace.className='studio-workspace';layout.before(workspace);workspace.append(side,layout);
 header.classList.add('studio-header');header.append(top,toolbar);
 header.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of menu.querySelectorAll<HTMLDetailsElement>('details'))d.open=false;});
 document.addEventListener('pointerdown',e=>{if(!header.isConnected)return;if(e.target instanceof Node&&!menu.contains(e.target))for(const d of menu.querySelectorAll<HTMLDetailsElement>('details'))d.open=false;});
 return ()=>{for(const x of menuLabels)x.node.textContent=label(x.key);side.setAttribute('aria-label',label('Workspace'));};
}
