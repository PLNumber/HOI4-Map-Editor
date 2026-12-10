import {compareMapLayers,candidateMapFile,type MapLayerComparison} from './map-layer-comparison.ts';
import type {MapPhysicalEntry} from './map-source-settings.ts';
type Inventory={root:string;files:MapPhysicalEntry[];warnings:string[]};
export function mapLayerPanel(label:(s:string)=>string){
 const root=document.createElement('section'),heading=document.createElement('h3'),summary=document.createElement('p'),filter=document.createElement('input'),list=document.createElement('select'),detail=document.createElement('pre'),raw=document.createElement('pre'),diag=document.createElement('pre');
 heading.textContent=label('Vanilla and mod comparison');filter.type='search';filter.placeholder=label('Filter entries');filter.setAttribute('aria-label',filter.placeholder);list.size=12;list.setAttribute('aria-label',heading.textContent);root.append(heading,summary,filter,list,detail,raw,diag);root.hidden=true;
 let plan:MapLayerComparison|undefined,read:((layer:'vanilla'|'mod',path:string)=>Promise<string>)|undefined,ticket=0;
 const statusNames={'vanilla-only':'Vanilla only','mod-only':'Mod only','override-candidate':'Override candidate','masked':'Masked by replace_path','ambiguous':'Ambiguous source'} as const;
 function clear(){ticket++;plan=undefined;read=undefined;root.hidden=true;filter.value='';list.replaceChildren();summary.textContent=detail.textContent=raw.textContent=diag.textContent='';}
 function render(){ticket++;detail.textContent=raw.textContent='';const q=filter.value.toLowerCase();list.replaceChildren();if(!plan)return;const matches=plan.rows.filter(r=>r.path.toLowerCase().includes(q));for(const r of matches.slice(0,1000))list.append(new Option(label(statusNames[r.status])+' · '+r.path,r.path));list.selectedIndex=-1;summary.textContent=label('Hypothetical two-root comparison, not game load order')+' · '+matches.length+'/'+plan.rows.length+(plan.complete?'':' · '+label('Unresolved sources'));}
 async function inspect(){const t=++ticket,p=plan,r=p?.rows.find(r=>r.path===list.value);detail.textContent=raw.textContent='';if(!p||!r||!read)return;const get=read,c=candidateMapFile(p,r.path);detail.textContent=r.path+'\n'+label(statusNames[r.status])+'\n'+label('Vanilla')+': '+r.vanilla.map(f=>f.path+' · '+f.bytes+' B').join(', ')+'\n'+label('Reference mod')+': '+r.mod.map(f=>f.path+' · '+f.bytes+' B').join(', ')+'\nreplace_path: '+r.mask.join(', ')+'\n'+label('Candidate source')+': '+(c?label(c.layer==='vanilla'?'Vanilla':'Reference mod'):label('Unresolved sources'));
  const sections:string[]=[];for(const layer of ['vanilla','mod'] as const){for(const f of r[layer]){if(!f.text||r[layer].length!==1)continue;try{const source=await get(layer,f.path);if(t!==ticket)return;sections.push(label(layer==='vanilla'?'Vanilla':'Reference mod')+' · '+f.path+'\n'+source.slice(0,60000));}catch(e){sections.push(f.path+': '+String(e));}}}if(t===ticket)raw.textContent=sections.join('\n\n');
 }
 function show(v:Inventory,m:Inventory,descriptor:string|undefined,get:NonNullable<typeof read>){clear();plan=compareMapLayers(v.files,m.files,descriptor,[...v.warnings,...m.warnings]);read=get;root.hidden=false;diag.textContent=[...plan.diagnostics.slice(0,50),...plan.dependencies.map(d=>'dependency: '+d)].join('\n');render();}
 filter.addEventListener('input',render);list.addEventListener('change',()=>void inspect());
 return {root,show,clear};
}
