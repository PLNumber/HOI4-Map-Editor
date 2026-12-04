import {unitTraitFits,type UnitTraitDraft,type UnitTraitRecord} from './unit-trait-create.ts';
export type TraitParentGroup={traits:string[];needed:number};
export type UnitTraitUnlock={cost:number;row:number;column?:number;parents:TraitParentGroup[];exclusive:string[]};
const roles=['corps_commander','field_marshal','navy_leader'] as const;
const idValid=(id:string)=>typeof id==='string'&&/^[A-Za-z0-9_]{1,128}$/.test(id);
const bounded=(v:number,min:number,max:number)=>Number.isInteger(v)&&v>=min&&v<=max;
export function cloneUnitUnlock(u:UnitTraitUnlock|undefined):UnitTraitUnlock|undefined{return u?{...u,parents:u.parents.map(p=>({...p,traits:[...p.traits]})),exclusive:[...u.exclusive]}:undefined;}
export function unitExclusions(d:UnitTraitDraft,drafts:readonly UnitTraitDraft[]):string[]{
 return [...new Set([...(d.unlock?.exclusive??[]),...drafts.filter(t=>t.unlock?.exclusive.includes(d.id)).map(t=>t.id)])].sort();
}
export function validateUnitUnlocks(originals:readonly UnitTraitRecord[],drafts:readonly UnitTraitDraft[]):void{
 const rows=[...originals,...drafts.map(d=>({id:d.id,types:d.types}))],byId=new Map<string,typeof rows>();
 for(const r of rows){const key=r.id.toLowerCase();byId.set(key,[...(byId.get(key)??[]),r]);}
 const draftIds=new Map(drafts.map(d=>[d.id,d]));
 const edges=new Map<string,string[]>();
 for(const d of drafts){
  const u=d.unlock;if(u===undefined)continue;
  if(!u||!bounded(u.cost,0,10000)||!bounded(u.row,0,99)||u.column!==undefined&&!bounded(u.column,0,99)||!Array.isArray(u.parents)||u.parents.length>16||!Array.isArray(u.exclusive)||u.exclusive.length>16)throw Error('Invalid trait unlock settings');
  const covers=(id:string)=>{const found=byId.get(id.toLowerCase());return found?.length===1&&found[0].id===id&&roles.every(r=>!unitTraitFits(d.types,r)||unitTraitFits(found[0].types,r));};
  const allParents=new Set<string>();
  for(const p of u.parents){
   if(!Array.isArray(p.traits)||p.traits.length>16||!bounded(p.needed,1,p.traits.length))throw Error('Invalid parent group threshold');
   for(const id of p.traits){if(!idValid(id)||id===d.id||allParents.has(id.toLowerCase())||!covers(id))throw Error('Invalid, duplicate or incompatible parent: '+id);allParents.add(id.toLowerCase());}
  }
  const seen=new Set<string>();for(const id of u.exclusive){const target=draftIds.get(id);if(!idValid(id)||id===d.id||seen.has(id)||!target?.unlock||!roles.some(r=>unitTraitFits(d.types,r)&&unitTraitFits(target.types,r)))throw Error('Invalid or incompatible exclusive draft: '+id);seen.add(id);}
  const exclusions=unitExclusions(d,drafts);if(exclusions.length>16||exclusions.some(id=>allParents.has(id.toLowerCase())))throw Error('Too many exclusions or excluded parent');
  edges.set(d.id,[...u.parents.flatMap(p=>p.traits),...(d.growth?.prerequisiteTraits??[])].filter(id=>draftIds.has(id)));
 }
 const visiting=new Set<string>(),done=new Set<string>();
 function visit(id:string){if(visiting.has(id))throw Error('Cyclic trait parents: '+id);if(done.has(id))return;visiting.add(id);for(const p of edges.get(id)??[])visit(p);visiting.delete(id);done.add(id);}
 for(const id of edges.keys())visit(id);
}
export function unitUnlockText(d:UnitTraitDraft,drafts:readonly UnitTraitDraft[]):string{
 const u=d.unlock;if(!u)return '  trait_type = personality_trait\n  new_commander_weight = { factor = '+(d.growth?.commanderWeight??'0')+' }\n';
 return '  trait_type = assignable_trait\n  cost = '+u.cost+'\n  gui_row = '+u.row+'\n'+(u.column===undefined?'':'  gui_column = '+u.column+'\n')+u.parents.map(p=>p.needed===1?'  any_parent = { '+p.traits.join(' ')+' }\n':'  parent = {\n   traits = { '+p.traits.join(' ')+' }\n   num_parents_needed = '+p.needed+'\n  }\n').join('')+unitExclusions(d,drafts).map(id=>'  mutually_exclusive = '+id+'\n').join('');
}
