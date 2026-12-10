import {sharedReferenceCandidates} from './shared-script-references.ts';
import type {SharedScriptRecord} from './shared-script-catalog.ts';
export type SharedReferenceCatalog={records:readonly SharedScriptRecord[];diagnostics:readonly string[];complete:boolean};
export function sharedReferencePanel(label:(key:string)=>string,load:()=>Promise<SharedReferenceCatalog>){
 const root=document.createElement('details'),summary=document.createElement('summary'),button=document.createElement('button'),status=document.createElement('p'),body=document.createElement('pre'),diagnostics=document.createElement('pre');
 summary.textContent=label('Textual reference candidates');button.type='button';button.textContent=label('Inspect shared references');status.setAttribute('role','status');
 root.append(summary,button,status,body,diagnostics);
 let source='',generation=0;
 function set(raw:string){
  generation++;source=raw;button.disabled=!raw;status.textContent='';body.textContent='';diagnostics.textContent='';
 }
 button.addEventListener('click',async()=>{
  const raw=source;if(!raw)return;
  const ticket=++generation;button.disabled=true;status.textContent=label('Loading source catalog…');body.textContent='';diagnostics.textContent='';
  try{
   const catalog=await load();if(ticket!==generation)return;
   const refs=sharedReferenceCandidates(raw,catalog.records);
   body.textContent=refs.slice(0,500).map(r=>r.domain+' · '+r.id+' · '+r.candidates.length+' → '+r.candidates.map(c=>c.path).join(', ')).join('\n');
   status.textContent=refs.length+' · '+label(catalog.complete?'Textual reference candidates':'Incomplete source inventory')+(refs.length>500?' · '+label('Preview truncated'):'');
   diagnostics.textContent=catalog.diagnostics.slice(0,100).join('\n');
  }catch(e){if(ticket===generation)status.textContent=String(e);}
  finally{if(ticket===generation)button.disabled=!source;}
 });
 set('');return {root,set};
}
