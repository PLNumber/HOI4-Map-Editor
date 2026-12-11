import {groupMapLayers} from './studio-map-ui.ts';
import {installStudioValidation,isFirstStudioInvalid} from './studio-components.ts';
import {WorkspaceTabs} from './studio-workspace-model.ts';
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
 root.addEventListener('invalid',ev=>{if(!isFirstStudioInvalid(ev))return;const target=ev.target;if(target instanceof HTMLElement){const entry=entries.find(e=>e.panel.contains(target));if(entry)select(entry.t.key);}},true);
 const observer=new MutationObserver(update);for(const e of entries)for(const n of e.t.nodes)observer.observe(n,{attributes:true,attributeFilter:['hidden']});
 root.append(bar,panels);parent.append(root);select(initial);
 return {root,select,update};
}
export function studioDialog(dialog:HTMLDialogElement){dialog.classList.add('studio-dialog');}
let currentStudio:{canEdit:(id:string)=>boolean;canPrepare:(id:string)=>boolean;begin:()=>()=>void}|undefined;
// Guard existing mutating callbacks without changing authoring models or their signatures.
export function guardStudioOptions<T extends object>(id:string,options:T):T{
 return new Proxy(options,{get(target,key,receiver){const value=Reflect.get(target,key,receiver);if(typeof key!=='string'||typeof value!=='function')return value;
 if(['editable','canCreate','canReconfigure','canRenameOriginal'].includes(key))return (...args:unknown[])=>!!currentStudio?.canPrepare(id)&&Reflect.apply(value,target,args);
 if(!/^(apply|createCountry$|removeCountryDraft$|restoreFlag$|setTerritorySelected$|planRename$|exportRename$)/.test(key))return value;
 return (...args:unknown[])=>{const studio=currentStudio;if(!studio?.canEdit(id))throw Error('Inactive or stale workspace; reload before editing');const end=studio.begin();try{const result=Reflect.apply(value,target,args);if(result instanceof Promise)return result.finally(end);end();return result;}catch(err){end();throw err;}};
 }});
}
const domainLabels:Record<string,string>={mapSources:'Map source settings',sharedScripts:'Shared scripts',countries:'Countries',flags:'Flags',ideologies:'Ideologies',characters:'Characters',focus:'National focuses',ideas:'Ideas and national spirits',countryTraits:'Country traits',unitTraits:'Unit leader traits',advisorCategories:'Advisor categories'};
export function mountStudioShell(label:Label,sourceLayerLabels:ReadonlyMap<string,string>=new Map()){
 const header=document.querySelector<HTMLElement>('body > header')!,layout=document.querySelector<HTMLElement>('.vanilla-layout')!;
 const get=(id:string)=>document.getElementById(id)!;
 const brand=header.querySelector('strong')!,tag=header.querySelector<HTMLElement>('.tag')!;
 const layer=header.querySelector<HTMLElement>('.v-layer-menu')!;const refreshLayerLabels=groupMapLayers(layer.querySelector<HTMLElement>('.v-layer-panel')!,label,sourceLayerLabels);
 const menu=document.createElement('div');menu.className='studio-menubar';
 const menuLabels:{node:HTMLElement;key:string}[]=[];
 function caption(node:HTMLElement,key:string){menuLabels.push({node,key});node.textContent=label(key);}
 function group(key:string,nodes:HTMLElement[]){const d=document.createElement('details');d.className='studio-menu';const summary=document.createElement('summary');caption(summary,key);const popup=document.createElement('div');popup.className='studio-menu-popup';popup.append(...nodes);d.append(summary,popup);menu.append(d);d.addEventListener('toggle',()=>{if(d.open)for(const other of menu.querySelectorAll<HTMLDetailsElement>('details'))if(other!==d)other.open=false;});popup.addEventListener('click',e=>{if(e.target instanceof HTMLButtonElement&&!e.target.disabled)d.open=false;});return d;}
 group('File',[get('v-save-project'),get('v-open-project'),get('v-export'),get('v-export-packages'),get('v-assets'),get('v-back')]);group('Edit',[get('v-undo'),get('v-redo')]);
 const rendererRow=document.createElement('label');const rendererLabel=document.createElement('span');caption(rendererLabel,'Map renderer');rendererRow.append(rendererLabel,get('v-renderer'));
 group('View',[get('v-sidebar'),rendererRow]);
 const settingsRow=document.createElement('label');const settingsLabel=document.createElement('span');caption(settingsLabel,'Language');settingsRow.append(settingsLabel,get('v-language'));group('Settings',[settingsRow]);
 const top=document.createElement('div');top.className='studio-topline';top.append(brand,menu,tag);
 const toolbar=document.createElement('div');toolbar.className='studio-map-toolbar';const mapTitle=document.createElement('span');caption(mapTitle,'Map');mapTitle.className='studio-map-title';toolbar.append(mapTitle,get('v-mode'),get('v-metric'),get('v-find'),layer);
 const side=document.createElement('aside');side.className='studio-navigation';side.setAttribute('aria-label',label('Workspace'));
 const heading=document.createElement('h2');caption(heading,'Workspace');side.append(heading);
 const map=document.createElement('button');map.type='button';caption(map,'Map');side.append(map);
 function navGroup(key:string,ids:string[]){const title=document.createElement('h3');caption(title,key);side.append(title);for(const id of ids){const button=header.querySelector<HTMLButtonElement>('[data-studio-domain="'+id+'"]');if(button){caption(button,domainLabels[id]);side.append(button);}}}
 navGroup('Map',['mapSources']);navGroup('Content',['countries','flags','ideologies','characters','focus','ideas']);navGroup('Roles and traits',['advisorCategories','countryTraits','unitTraits']);navGroup('Scripts',['sharedScripts']);
 const sources=get('v-sources');side.append(sources);sources.classList.add('studio-source-link');
 const workspace=document.createElement('div');workspace.className='studio-workspace';layout.before(workspace);
 const deck=document.createElement('div');deck.className='studio-deck';const tabs=document.createElement('div');tabs.className='studio-work-tabs';tabs.setAttribute('role','tablist');const pages=document.createElement('div');pages.className='studio-work-pages';deck.append(tabs,pages);workspace.append(side,deck);pages.append(layout);
 const model=new WorkspaceTabs();let busy=0;const dialogs=new Map<string,{dialog:HTMLDialogElement;page:HTMLElement;gate:HTMLElement;button:HTMLButtonElement;tab:HTMLButtonElement;close:HTMLButtonElement;group:HTMLElement;reload:HTMLButtonElement;reloading:boolean}>();
 const mapTab=document.createElement('button');mapTab.type='button';mapTab.className='studio-work-tab';mapTab.setAttribute('role','tab');mapTab.id='studio-work-map';mapTab.setAttribute('aria-controls','studio-page-map');caption(mapTab,'Map');layout.id='studio-page-map';layout.setAttribute('role','tabpanel');layout.setAttribute('aria-labelledby',mapTab.id);tabs.append(mapTab);
 function draw(){const onMap=model.active==='map';for(const id of ['v-language','v-back']){const control=get(id);if(control instanceof HTMLButtonElement||control instanceof HTMLSelectElement)control.disabled=busy>0;}map.disabled=busy>0&&!onMap;mapTab.disabled=busy>0&&!onMap;layout.classList.toggle('studio-map-inactive',!onMap);layout.inert=!onMap;layout.setAttribute('aria-hidden',String(!onMap));toolbar.hidden=!onMap;mapTab.setAttribute('aria-selected',String(onMap));mapTab.tabIndex=onMap?0:-1;map.classList.toggle('studio-nav-current',onMap);map.setAttribute('aria-current',onMap?'page':'false');
  for(const [id,e] of dialogs){const open=model.opened.has(id),active=model.active===id,stale=model.stale.has(id);e.group.hidden=!open;e.page.hidden=!open||!active;e.page.inert=!active;e.gate.hidden=!stale;e.dialog.hidden=stale;e.dialog.inert=!active||stale;e.tab.setAttribute('aria-selected',String(active));e.tab.tabIndex=active?0:-1;e.button.classList.toggle('studio-nav-current',active);e.button.setAttribute('aria-current',active?'page':'false');e.group.classList.toggle('studio-work-stale',stale);e.close.disabled=busy>0;e.reload.disabled=busy>0;e.button.disabled=busy>0&&!active;e.tab.disabled=busy>0&&!active;}
 }
 function activate(id:string){if(busy&&model.active!==id)return false;model.activate(id);draw();return true;}
 function finishClose(id:string){const e=dialogs.get(id)!;const reload=e.reloading;e.reloading=false;model.close(id);draw();if(reload)e.button.click();}
 function closeTab(id:string,reload=false){const e=dialogs.get(id);if(!e||busy)return;if(!window.confirm(label(reload?'Reload workspace? Unapplied form changes will be discarded.':'Close workspace? Unapplied form changes will be discarded.')))return;e.reloading=reload;if(e.dialog.open)e.dialog.close();else finishClose(id);}
 map.addEventListener('click',()=>activate('map'));mapTab.addEventListener('click',()=>activate('map'));
 for(const button of side.querySelectorAll<HTMLButtonElement>('[data-studio-domain]')){const id=button.dataset.studioDomain!;const dialog=document.querySelector<HTMLDialogElement>('dialog[data-studio-domain="'+id+'"]');if(!dialog)continue;studioDialog(dialog);dialog.classList.add('studio-docked');installStudioValidation(dialog,label);for(const closeButton of dialog.querySelectorAll<HTMLButtonElement>('button'))if(closeButton.type==='button'&&closeButton.textContent===label('Close'))closeButton.addEventListener('click',ev=>{if(busy||!window.confirm(label('Close workspace? Unapplied form changes will be discarded.'))){ev.preventDefault();ev.stopImmediatePropagation();}},true);
  const page=document.createElement('section');page.className='studio-work-page';page.id='studio-page-'+id;page.setAttribute('role','tabpanel');
  const gate=document.createElement('div');gate.className='studio-stale-gate';const notice=document.createElement('p');caption(notice,'Other changes affected this workspace. Reload before editing.');const reload=document.createElement('button');reload.type='button';caption(reload,'Reload workspace');gate.append(notice,reload);
  const group=document.createElement('div');group.className='studio-work-tabgroup';const tab=document.createElement('button');tab.type='button';tab.className='studio-work-tab';tab.id='studio-work-'+id;tab.setAttribute('role','tab');tab.setAttribute('aria-controls',page.id);page.setAttribute('aria-labelledby',tab.id);caption(tab,domainLabels[id]);const close=document.createElement('button');close.type='button';close.className='studio-work-close';close.textContent='×';close.setAttribute('aria-label',label('Close')+' '+label(domainLabels[id]));group.append(tab,close);tabs.append(group);page.append(gate,dialog);pages.append(page);
  const e={dialog,page,gate,button,tab,close,group,reload,reloading:false};dialogs.set(id,e);
  button.addEventListener('click',ev=>{if(!activate(id)||dialog.open){ev.stopImmediatePropagation();return;}model.refresh(id);draw();},true);
  tab.addEventListener('click',()=>activate(id));close.addEventListener('click',()=>closeTab(id));reload.addEventListener('click',()=>closeTab(id,true));dialog.addEventListener('close',()=>finishClose(id));
 }
 tabs.addEventListener('keydown',ev=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(ev.key))return;const available=[mapTab,...[...dialogs.values()].filter(e=>!e.group.hidden).map(e=>e.tab)];const index=available.indexOf(document.activeElement as HTMLButtonElement);if(index<0)return;ev.preventDefault();const pos=ev.key==='Home'?0:ev.key==='End'?available.length-1:(index+(ev.key==='ArrowLeft'?-1:1)+available.length)%available.length;available[pos].click();if(!busy)available[pos].focus();});
 currentStudio={canEdit:id=>model.canEdit(id),canPrepare:id=>model.canPrepare(id),begin:()=>{busy++;draw();let ended=false;return ()=>{if(!ended){ended=true;busy--;draw();}};}};draw();
 header.classList.add('studio-header');header.append(top,toolbar);
 header.addEventListener('keydown',e=>{if(e.key==='Escape')for(const d of menu.querySelectorAll<HTMLDetailsElement>('details'))d.open=false;});
 document.addEventListener('pointerdown',e=>{if(!header.isConnected)return;if(e.target instanceof Node&&!menu.contains(e.target))for(const d of menu.querySelectorAll<HTMLDetailsElement>('details'))d.open=false;});
 return {refreshLabels:()=>{refreshLayerLabels();for(const x of menuLabels)x.node.textContent=label(x.key);side.setAttribute('aria-label',label('Workspace'));for(const [id,e] of dialogs)e.close.setAttribute('aria-label',label('Close')+' '+label(domainLabels[id]));},invalidate:(all=false)=>{model.invalidate(all?undefined:model.active);draw();}};
}
