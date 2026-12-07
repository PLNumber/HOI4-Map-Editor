import {countryFlagPanel} from './country-flag-panel.ts';
import {countryCatalog,type CountryEntry} from './country-catalog.ts';
import {readCatalogSources} from './source-catalog-scan.ts';
import {matchesStudioSearch} from './studio-search-model.ts';
import {editorLayout} from './studio-components.ts';
import {guardStudioOptions,studioDialog} from './studio-ui.ts';
type Panel=Parameters<typeof countryFlagPanel>[0];
type Options=Omit<Panel,'apply'|'restore'|'editable'|'onPreview'> & {paths:()=>readonly string[];readOriginal:(path:string)=>Promise<string>;name:(tag:string)=>string;editable:()=>boolean;applyFlag:Panel['apply'];restoreFlag:Panel['restore'];};
export function mountFlagBrowser(anchor:HTMLElement,o:Options){
 o=guardStudioOptions('flags',o);
 const button=document.createElement('button');button.type='button';button.dataset.studioDomain='flags';button.textContent=o.label('Flags');anchor.after(button);
 const dialog=document.createElement('dialog');dialog.dataset.studioDomain='flags';studioDialog(dialog);
 const heading=document.createElement('h2'),status=document.createElement('p'),search=document.createElement('input'),list=document.createElement('select'),close=document.createElement('button'),selected=document.createElement('h3');
 heading.textContent=o.label('Country flags');status.setAttribute('role','status');search.type='search';search.placeholder=o.label('Find country tag or name');search.setAttribute('aria-label',search.placeholder);list.size=12;list.setAttribute('aria-label',o.label('Countries'));close.type='button';close.textContent=o.label('Close');
 let generation=0,entries:CountryEntry[]=[],active:CountryEntry|undefined,complete=false;
 const panel=countryFlagPanel({...o,apply:o.applyFlag,restore:o.restoreFlag,editable:()=>complete&&!!active&&active.registration==='normal'&&!active.issues.length&&o.editable(),matrixOpen:true});
 function render(){list.replaceChildren();for(const [i,e] of entries.entries()){const name=o.name(e.tag);if(matchesStudioSearch(search.value,e.tag,name))list.append(new Option((name===e.tag?e.tag:name+' · '+e.tag)+(e.registration==='normal'&&!e.issues.length?'':' ⚠'),String(i)));}list.selectedIndex=active?Array.from(list.options).findIndex(x=>entries[Number(x.value)]===active):-1;if(list.selectedIndex<0){active=undefined;selected.textContent=o.label('Select a country');panel.reset();}}
 list.addEventListener('change',()=>{active=list.selectedIndex<0?undefined:entries[Number(list.value)];if(!active){panel.reset();return;}selected.textContent=o.name(active.tag)+' · '+active.tag;void panel.show(active.tag);});
 search.addEventListener('input',render);close.addEventListener('click',()=>dialog.close());dialog.addEventListener('close',()=>{generation++;complete=false;active=undefined;entries=[];panel.reset();list.replaceChildren();});
 editorLayout(dialog,o.label,{heading,status,navigation:[search,list],content:[selected,panel.root],close});document.body.append(dialog);
 button.addEventListener('click',async()=>{dialog.show();const ticket=++generation;complete=false;active=undefined;entries=[];search.value='';render();status.textContent=o.label('Loading country definitions…');try{const paths=o.paths(),tags=paths.filter(p=>/^common\/country_tags\/.+\.txt$/i.test(p));if(!tags.length||tags.length>1000)throw Error('Country tag source inventory unavailable');const read=await readCatalogSources(tags,o.readOriginal,32*1024*1024,()=>ticket===generation&&dialog.open);if(ticket!==generation||!dialog.open)return;const catalog=countryCatalog(read.value,paths);entries=catalog.entries;complete=read.complete&&!catalog.issues.length;status.textContent=entries.length+' · '+o.label(complete?'Original definition':'Incomplete source inventory');render();}catch(e){if(ticket===generation&&dialog.open)status.textContent=String(e);}});
}
