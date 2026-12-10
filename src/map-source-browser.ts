import {editorLayout} from './studio-components.ts';
import {studioDialog} from './studio-ui.ts';
import {mapSourceEntries,mapConfigReferences,orderedContinents,type MapPhysicalEntry} from './map-source-settings.ts';
type Inventory={root:string;files:MapPhysicalEntry[];warnings:string[]};
type Options={label:(s:string)=>string;vanilla:()=>Promise<Inventory>;selectMod:()=>Promise<{selection_id:number;inventory:Inventory}|null>;readVanilla:(path:string)=>Promise<string>;readMod:(id:number,path:string)=>Promise<string>};
export function mountMapSourceBrowser(anchor:HTMLElement,o:Options){
 const button=document.createElement('button');button.type='button';button.dataset.studioDomain='mapSources';button.textContent=o.label('Map source settings');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='mapSources';studioDialog(dialog);
 const heading=document.createElement('h2'),status=document.createElement('p'),vanilla=document.createElement('button'),mod=document.createElement('button'),close=document.createElement('button'),search=document.createElement('input'),list=document.createElement('select'),source=document.createElement('p'),detail=document.createElement('pre'),raw=document.createElement('pre'),diag=document.createElement('pre');
 heading.textContent=o.label('Map source settings');status.setAttribute('role','status');for(const [b,key] of [[vanilla,'Load vanilla map sources'],[mod,'Select reference mod'],[close,'Close']] as const){b.type='button';b.textContent=o.label(key);}
 search.type='search';search.placeholder=o.label('Filter entries');search.setAttribute('aria-label',search.placeholder);list.size=16;list.setAttribute('aria-label',o.label('Map source settings'));
 let inventory:Inventory|undefined,selection:number|undefined,rows:MapPhysicalEntry[]=[],generation=0,readGeneration=0;
 function render(){const previous=list.value,q=search.value.trim().toLowerCase();list.replaceChildren();for(const f of rows.filter(f=>f.path.toLowerCase().includes(q)).slice(0,1000))list.append(new Option(f.path,f.path));if(Array.from(list.options).some(x=>x.value===previous))list.value=previous;else list.selectedIndex=-1;}
 async function inspect(){const ticket=++readGeneration,f=rows.find(x=>x.path===list.value);detail.textContent='';raw.textContent='';source.textContent=f?f.path+' · '+f.bytes.toLocaleString()+' B':'';if(!f||!inventory)return;if(!f.text){detail.textContent=o.label('Binary metadata only');return;}
  const current=inventory;try{const text=await(selection===undefined?o.readVanilla(f.path):o.readMod(selection,f.path));if(ticket!==readGeneration||current!==inventory)return;raw.textContent=text.slice(0,120000);if(text.length>120000)detail.textContent=o.label('Source preview truncated');
   if(f.path==='map/default.map'){detail.textContent=mapConfigReferences(text,current.files).map(r=>r.key+' = '+r.value+' → '+o.label(r.status)).join('\n');}
   if(f.path==='map/continent.txt'){detail.textContent=orderedContinents(text).map((n,i)=>(i+1)+': '+n).join('\n');}
  }catch(e){if(ticket===readGeneration)detail.textContent=String(e);}
 }
 async function load(reference:boolean){const ticket=++generation;readGeneration++;vanilla.disabled=mod.disabled=true;status.textContent=o.label('Loading');try{const picked=reference?await o.selectMod():null;if(ticket!==generation)return;if(reference&&!picked){status.textContent=o.label('Read only');return;}const next=picked?picked.inventory:await o.vanilla();if(ticket!==generation)return;inventory=next;selection=picked?.selection_id;rows=mapSourceEntries(next.files);detail.textContent='';raw.textContent='';source.textContent='';diag.textContent=next.warnings.slice(0,50).join('\n');status.textContent=(reference?o.label('Reference mod'):o.label('Vanilla'))+' · '+rows.length+' · '+o.label('Read only')+' · '+o.label('Physical files only');render();if(rows.some(f=>f.path==='map/default.map')){list.value='map/default.map';void inspect();}
  }catch(e){if(ticket===generation)status.textContent=String(e);}finally{if(ticket===generation)vanilla.disabled=mod.disabled=false;}
 }
 search.addEventListener('input',render);list.addEventListener('change',()=>void inspect());vanilla.addEventListener('click',()=>void load(false));mod.addEventListener('click',()=>void load(true));close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;readGeneration++;inventory=undefined;selection=undefined;rows=[];list.replaceChildren();vanilla.disabled=mod.disabled=false;source.textContent=detail.textContent=raw.textContent=diag.textContent='';});
 editorLayout(dialog,o.label,{heading,status,navigation:[vanilla,mod,search,list],content:[source,detail,raw,diag],close});document.body.append(dialog);button.addEventListener('click',()=>{dialog.show();void load(false);});
}
