import {TERRITORY_ACTIONS,type TerritoryAction} from './country-territory.ts';
export type TerritoryRow={id:number;name:string;owner:string|null;controllers:readonly string[];cores:readonly string[];claims:readonly string[];lossy:boolean};
type Options={rows:()=>TerritoryRow[];selected:()=>number[];setSelected:(ids:number[])=>void;apply:(tag:string,ids:readonly number[],action:TerritoryAction)=>number;editable:()=>boolean;label:(key:string)=>string};
const labels:Record<TerritoryAction,string>={owner:'Set owner',controller:'Set controller',clear_controller:'Remove this controller',add_core:'Add core',remove_core:'Remove core',add_claim:'Add claim',remove_claim:'Remove claim'};
export function countryTerritoryPanel(options:Options){
 const root=document.createElement('fieldset');root.hidden=true;const legend=document.createElement('legend');legend.textContent=options.label('Country territory');
 const open=document.createElement('button');open.type='button';open.textContent=options.label('Select states');
 const body=document.createElement('div');body.hidden=true;
 const query=document.createElement('input');query.placeholder=options.label('State ID, name or owner');query.setAttribute('aria-label',query.placeholder);
 const filter=document.createElement('select');filter.setAttribute('aria-label',options.label('Territory filter'));
 for(const [value,label] of [['all','All states'],['owner','Owned states'],['controller','Controlled states'],['core','Core states'],['claim','Claimed states'],['selected','Selected states']]){const o=document.createElement('option');o.value=value;o.textContent=options.label(label);filter.append(o);}
 const list=document.createElement('div');list.style.maxHeight='240px';list.style.overflow='auto';
 const all=document.createElement('button');all.type='button';all.textContent=options.label('Select visible');const clear=document.createElement('button');clear.type='button';clear.textContent=options.label('Clear selection');
 const action=document.createElement('select');action.setAttribute('aria-label',options.label('Territory action'));for(const a of TERRITORY_ACTIONS){const o=document.createElement('option');o.value=a;o.textContent=options.label(labels[a]);action.append(o);}
 const apply=document.createElement('button');apply.type='button';apply.textContent=options.label('Apply to selected states');
 const count=document.createElement('p'),note=document.createElement('p');note.setAttribute('role','status');
 const warning=document.createElement('p');warning.textContent=options.label('Only direct undated directives change. Capitals, cores, ownership and control are independent; review dated history and displaced capitals.');
 body.append(query,filter,list,all,clear,count,action,warning,apply,note);root.append(legend,open,body);
 let tag='',rows:TerritoryRow[]=[],visible:TerritoryRow[]=[];
 function render(){const picked=new Set(options.selected()),q=query.value.trim().toLowerCase();visible=rows.filter(r=>{if(q&&![String(r.id),r.name,r.owner??''].some(s=>s.toLowerCase().includes(q)))return false;switch(filter.value){case 'owner':return r.owner===tag;case 'controller':return r.controllers.includes(tag);case 'core':return r.cores.includes(tag);case 'claim':return r.claims.includes(tag);case 'selected':return picked.has(r.id);default:return true;}});
  list.replaceChildren();for(const r of visible){const label=document.createElement('label');label.style.display='block';const c=document.createElement('input');c.type='checkbox';c.checked=picked.has(r.id);c.disabled=r.lossy||!options.editable();c.addEventListener('change',()=>{const next=new Set(options.selected());if(c.checked)next.add(r.id);else next.delete(r.id);options.setSelected([...next]);render();});label.append(c,document.createTextNode(' '+r.id+' · '+r.name+' · '+(r.owner??'—')+(r.lossy?' ⚠':'')));list.append(label);}
  count.textContent=picked.size+' '+options.label('selected states')+' · '+visible.length+' '+options.label('visible');apply.disabled=!picked.size||!options.editable();all.disabled=!visible.length||!options.editable();clear.disabled=!picked.size;
 }
 function reset(){tag='';rows=[];visible=[];root.hidden=true;body.hidden=true;open.hidden=false;query.value='';filter.value='all';note.textContent='';list.replaceChildren();}
 function show(next:string){reset();tag=next;root.hidden=false;}
 open.addEventListener('click',()=>{if(!tag)return;rows=options.rows();body.hidden=false;open.hidden=true;render();});query.addEventListener('input',render);filter.addEventListener('change',render);
 all.addEventListener('click',()=>{if(!options.editable())return;options.setSelected([...new Set([...options.selected(),...visible.filter(r=>!r.lossy).map(r=>r.id)])]);render();});clear.addEventListener('click',()=>{options.setSelected([]);render();});
 apply.addEventListener('click',()=>{if(!tag||!options.editable())return;const ids=options.selected();if(!ids.length)return;try{const n=options.apply(tag,ids,action.value as TerritoryAction);rows=options.rows();render();note.textContent=n+' '+options.label('states changed in one transaction');}catch(e){note.textContent=String(e);}});
 return {root,show,reset};
}
