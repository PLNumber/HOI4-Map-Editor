import {directNode,editDirect} from './script-document.ts';
export type RegionEntity={id:number;raw:string;members:number[]};
type Province={id:number;kind:string;region:number;state:number|null};
export function readRegion(raw:string,id:number):number[]{
 const n=directNode(raw,['strategic_region','id']),list=directNode(raw,['strategic_region','provinces']);
 if(!n||n.children||raw.slice(n.valueStart,n.valueEnd)!==String(id)||!list?.children||raw[list.valueStart]!=='{')throw Error('Invalid strategic region identity or membership');
 const ids=list.children.map(n=>{const v=raw.slice(n.valueStart,n.valueEnd);if(n.key!==null||n.children||!/^[1-9]\d*$/.test(v)||!Number.isSafeInteger(Number(v)))throw Error('Invalid region member');return Number(v);});
 if(new Set(ids).size!==ids.length)throw Error('Duplicate region member');
 return ids;
}
export function regionMembers(e:RegionEntity,ids:number[]){
 const old=readRegion(e.raw,e.id);
 if(old.length!==e.members.length||old.some((id,i)=>id!==e.members[i])||new Set(ids).size!==ids.length||ids.some(id=>!Number.isSafeInteger(id)||id<=0))throw Error('Invalid region membership change');
 const list=directNode(e.raw,['strategic_region','provinces'])!;
 const keep=new Set(ids),oldSet=new Set(old);
 let raw=e.raw;
 for(const n of [...list.children!].reverse()){const id=Number(e.raw.slice(n.valueStart,n.valueEnd));if(!keep.has(id))raw=raw.slice(0,n.start)+raw.slice(n.end);}
 const added=ids.filter(id=>!oldSet.has(id));
 if(added.length){const at=directNode(raw,['strategic_region','provinces'])!.close!;raw=raw.slice(0,at)+' '+added.join(' ')+' '+raw.slice(at);}
 return {raw,members:readRegion(raw,e.id)};
}
export function newRegion(source:RegionEntity,id:number,ids:number[],sea:boolean){
 if(!Number.isSafeInteger(id)||id<=0||id===source.id||!ids.length||new Set(ids).size!==ids.length||ids.some(n=>!source.members.includes(n)))throw Error('Invalid new region');
 const nl=source.raw.includes('\r\n')?'\r\n':'\n';
 const weather=directNode(source.raw,['strategic_region','weather']),naval=directNode(source.raw,['strategic_region','naval_terrain']);
 if(weather&&(!weather.children||source.raw[weather.valueStart]!=='{'))throw Error('Unsupported source weather');
 let raw='strategic_region = {'+nl+'\tid = '+id+nl+'\tname = "STRATEGICREGION_'+id+'"'+nl+'\tprovinces = { '+ids.join(' ')+' }'+nl;
 if(sea&&naval){if(naval.children||!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(source.raw.slice(naval.valueStart,naval.valueEnd)))throw Error('Unsupported naval terrain');raw+='\tnaval_terrain = '+source.raw.slice(naval.valueStart,naval.valueEnd)+nl;}
 if(weather)raw+='\tweather = '+source.raw.slice(weather.valueStart,weather.valueEnd)+nl;
 raw+='}'+nl;return {raw,members:readRegion(raw,id)};
}
export function regionTopology<T extends RegionEntity>(entries:readonly {id:number;before:T|undefined;after:T|undefined}[],province:(id:number)=>Province|undefined,stateMembers:(id:number)=>readonly number[]){
 const before=new Map<number,number>(),after=new Map<number,number>();
 for(const e of entries){
  for(const [entity,map,check] of [[e.before,before,true],[e.after,after,false]] as const){
   if(!entity)continue;
   const ids=readRegion(entity.raw,e.id);
   if(entity.id!==e.id||ids.length!==entity.members.length||ids.some((id,i)=>id!==entity.members[i]))throw Error('Region projection mismatch');
   for(const id of ids){const p=province(id);if(!p||map.has(id)||check&&p.region!==e.id)throw Error('Invalid province region assignment');map.set(id,e.id);}
  }
 }
 if(before.size!==after.size||[...before.keys()].some(id=>!after.has(id)))throw Error('Region membership must be conserved');
 const changes=new Map([...after].filter(([id,r])=>before.get(id)!==r));
 for(const [id,r] of changes){const p=province(id)!;if(p.kind==='land'){
  if(p.state===null)throw Error('Land province has no state');
  const members=stateMembers(p.state);if(!members.length||members.some(n=>(after.get(n)??province(n)?.region)!==r))throw Error('A land state cannot cross strategic regions');
 }}
 for(const e of entries){if(!e.after)continue;const kinds=new Set(e.after.members.map(id=>province(id)!.kind==='land'?'land':'water'));if(kinds.size>1&&e.after.members.some(id=>changes.has(id)))throw Error('Do not mix land and water regions');}
 return changes;
}
export function regionFields(raw:string){const root=directNode(raw,['strategic_region']);if(!root?.children)throw Error('Missing region root');return root.children.flatMap(n=>n.key?[{key:n.key,value:raw.slice(n.valueStart,n.valueEnd)}]:[]);}
export function patchSeaFields(raw:string,naval:string|null,observed:readonly string[],modifiers:string|undefined){
 let next=raw;
 if(naval!==null&&!observed.includes(naval))throw Error('Unknown naval terrain');
 const current=directNode(raw,['strategic_region','naval_terrain']);
 if(current&&(current.children||!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(raw.slice(current.valueStart,current.valueEnd))))throw Error('Unsupported naval terrain');
 if(naval===null&&current&&raw.slice(current.start,current.end).includes('#'))throw Error('Cannot remove commented naval terrain');
 next=editDirect(next,['strategic_region','naval_terrain'],naval);
 if(modifiers!==undefined){if(modifiers.length>65536)throw Error('Modifier block too large');const probe='static_modifiers = '+modifiers;const n=directNode(probe,['static_modifiers']);if(!n?.children||probe[n.valueStart]!=='{'||n.end!==probe.length||n.children.some(c=>!c.key||c.operator!=='='))throw Error('Enter a plain modifier block');next=editDirect(next,['strategic_region','static_modifiers'],modifiers);}
 return next;
}
