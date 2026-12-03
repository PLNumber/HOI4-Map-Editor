import {countryCatalog,countryScalar,type CountryEntry} from './country-catalog.ts';
type Options={paths:()=>readonly string[];read:(path:string)=>Promise<string>;name:(tag:string)=>string;label:(text:string)=>string};
export function mountCountryBrowser(anchor:HTMLElement,options:Options){
 const button=document.createElement('button');button.type='button';button.textContent=options.label('Countries');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.style.width='min(940px, 90vw)';dialog.style.maxHeight='85vh';
 const heading=document.createElement('h2');heading.textContent=options.label('Country source browser');
 const status=document.createElement('p');status.setAttribute('role','status');
 const search=document.createElement('input');search.placeholder=options.label('Find country tag or name');search.setAttribute('aria-label',search.placeholder);
 const list=document.createElement('select');list.size=12;list.style.width='100%';list.setAttribute('aria-label',options.label('Countries'));
 const info=document.createElement('pre');info.style.whiteSpace='pre-wrap';
 const source=document.createElement('pre');source.style.maxHeight='32vh';source.style.overflow='auto';source.style.whiteSpace='pre-wrap';
 const close=document.createElement('button');close.type='button';close.textContent=options.label('Close');
 dialog.append(heading,status,search,list,info,source,close);document.body.append(dialog);
 let entries:CountryEntry[]=[],generation=0,selection=0;
 function render(){const q=search.value.trim().toLowerCase();list.replaceChildren();entries.forEach((e,i)=>{const name=options.name(e.tag);if(q&&!e.tag.toLowerCase().includes(q)&&!name.toLowerCase().includes(q))return;const o=document.createElement('option');o.value=String(i);o.textContent=e.tag+' · '+name+(e.issues.length?' ⚠':'');list.append(o);});info.textContent='';source.textContent='';selection++;}
 async function show(){const index=list.selectedIndex<0?-1:Number(list.value),e=entries[index];if(!e)return;const request=++selection;const lines=[e.tag+' · '+options.name(e.tag),'Tag: '+e.tagPath,'Definition: '+(e.definition??'—'),'History: '+(e.history??'—')];if(e.sharedWith.length)lines.push('Shared definition: '+e.sharedWith.join(', '));lines.push(...e.issues);info.textContent=lines.join('\n');source.textContent='Loading…';
  const sections=await Promise.all([e.definition,e.history].filter((p):p is string=>p!==null).map(async path=>{try{const raw=await options.read(path);const keys=path===e.history?['capital']:['graphical_culture','graphical_culture_2d'];const summary=keys.map(k=>{const field=countryScalar(raw,k);return k+': '+(field.issue??field.value??'—');});return {summary,raw:path+'\n'+raw.slice(0,120000)+(raw.length>120000?'\n[Preview truncated]':'')};}catch(err){return {summary:[],raw:path+'\n'+String(err)};}}));
  if(request!==selection||!dialog.open)return;info.textContent=lines.concat(sections.flatMap(s=>s.summary)).join('\n');source.textContent=sections.map(s=>s.raw).join('\n\n');
 }
 search.addEventListener('input',render);list.addEventListener('change',()=>{void show();});close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;selection++;});
 button.addEventListener('click',async()=>{dialog.showModal();const request=++generation;entries=[];search.value='';render();status.textContent='Loading country definitions…';const paths=options.paths();if(!paths.length){status.textContent='Local source inventory unavailable. Load vanilla on desktop first.';return;}
  const tagPaths=paths.filter(p=>/^common\/country_tags\/.+\.txt$/i.test(p));const issues:string[]=[];const sources=[];
  for(const path of tagPaths){try{sources.push({path,raw:await options.read(path)});}catch(err){issues.push(path+': '+String(err));}if(request!==generation||!dialog.open)return;}
  const result=countryCatalog(sources,paths);entries=result.entries;status.textContent=entries.length+' tag records · read-only · '+[...issues,...result.issues].join('\n');render();
 });
}
