import {directNode,editDirect,type ScriptNode} from './script-document.ts';
export type TransferState={id:number;raw:string;members:number[]};
const history=['state','history'],buildings=[...history,'buildings'],membership=['state','provinces'];
const positive=(s:string)=>/^[1-9]\d*$/.test(s)&&Number.isSafeInteger(Number(s));
function plain(raw:string,n:ScriptNode|undefined){return !!n&&n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';}
export function readMembers(raw:string,id:number):number[]{
 const ident=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!ident||ident.children||raw.slice(ident.valueStart,ident.valueEnd)!==String(id))throw Error('State ID mismatch');
 const n=directNode(raw,membership);
 if(!n||!plain(raw,n))throw Error('Expected plain province membership');
 const result:number[]=[],seen=new Set<number>();
 for(const c of n.children!){const s=raw.slice(c.valueStart,c.valueEnd);if(c.key!==null||c.children||!positive(s)||seen.has(Number(s)))throw Error('Invalid or duplicate province membership');result.push(Number(s));seen.add(Number(s));}
 if(!result.length)throw Error('Empty state membership');
 return result;
}
function verify(s:TransferState){
 const ids=readMembers(s.raw,s.id);
 if(ids.length!==s.members.length||ids.some((id,i)=>id!==s.members[i]))throw Error('Native membership differs from map projection');
}
function references(raw:string,n:ScriptNode,id:string):boolean{
 return n.key===id||n.children!==null&&n.children.some(c=>references(raw,c,id))||n.children===null&&raw.slice(n.valueStart,n.valueEnd)===id;
}
function provinceRecords(raw:string,pid:number):{vp:ScriptNode[];facility:ScriptNode|null}{
 const id=String(pid),h=directNode(raw,history),b=directNode(raw,buildings);
 if(h&&!plain(raw,h)||b&&!plain(raw,b))throw Error('Unsupported history or buildings block');
 const vp:ScriptNode[]=[];
 for(const n of h?.children??[]){
  if(n.key==='victory_points'){
   const a=n.children?.[0];
   if(!plain(raw,n)||!a||a.key!==null||a.children||!positive(raw.slice(a.valueStart,a.valueEnd)))throw Error('Unresolved victory point province');
   if(raw.slice(a.valueStart,a.valueEnd)===id){
    if(vp.length||n.children!.length!==2||n.children![1].key!==null||n.children![1].children)throw Error('Ambiguous victory point');
    vp.push(n);
   }
  }else if(n.key==='buildings'){
   for(const c of n.children??[])if(c.key!==id&&references(raw,c,id)&&c.children)throw Error('Other facility references require manual review');
  }else if(references(raw,n,id)&&(n.children!==null||!['owner','controller','add_core_of','add_claim_by'].includes(n.key??'')))throw Error('Dated, conditional or other province reference requires manual review');
 }
 const facility=directNode(raw,[...buildings,id])??null;
 if(facility&&!plain(raw,facility))throw Error('Unsupported province facility block');
 const root=directNode(raw,['state'])!;
 for(const n of root.children??[])if(!['id','provinces','history','manpower','local_supplies','buildings_max_level_factor','state_category','name','impassable','resources'].includes(n.key??'')&&references(raw,n,id))throw Error('Other state province reference requires manual review');
 return {vp,facility};
}
function insertRecord(raw:string,path:readonly string[],record:string){
 const parent=directNode(raw,path);
 if(!parent||!plain(raw,parent))throw Error('Missing plain destination block');
 const nl=raw.includes('\r\n')?'\r\n':'\n',at=parent.close!;
 return raw.slice(0,at)+nl+'\t'.repeat(path.length)+record+nl+'\t'.repeat(path.length-1)+raw.slice(at);
}
export function transferProvince(source:TransferState,target:TransferState,pid:number){
 if(source.id===target.id||!Number.isSafeInteger(pid)||pid<=0)throw Error('Select distinct states and a valid province');
 verify(source);verify(target);
 if(!source.members.includes(pid)||target.members.includes(pid)||source.members.length===1)throw Error('Province must belong to source; source cannot be emptied');
 const a=provinceRecords(source.raw,pid),z=provinceRecords(target.raw,pid);
 if(z.vp.length||z.facility)throw Error('Destination already contains province records');
 const oldList=directNode(source.raw,membership)!,token=oldList.children!.find(n=>source.raw.slice(n.valueStart,n.valueEnd)===String(pid))!;
 const moving=[...a.vp,...(a.facility?[a.facility]:[])];
 let from=source.raw,to=target.raw;
 for(const n of [...moving,token].sort((x,y)=>y.start-x.start))from=from.slice(0,n.start)+from.slice(n.end);
 const list=directNode(to,membership)!;to=to.slice(0,list.close!)+' '+pid+' '+to.slice(list.close!);
 if(moving.length&&!directNode(to,history))to=editDirect(to,history,'{}');
 for(const n of a.vp)to=insertRecord(to,history,source.raw.slice(n.start,n.end));
 if(a.facility){if(!directNode(to,buildings))to=editDirect(to,buildings,'{}');to=insertRecord(to,buildings,source.raw.slice(a.facility.start,a.facility.end));}
 const fromMembers=readMembers(from,source.id),toMembers=readMembers(to,target.id);
 if(fromMembers.includes(pid)||!toMembers.includes(pid)||fromMembers.length+toMembers.length!==source.members.length+target.members.length)throw Error('Transfer did not round-trip');
 provinceRecords(from,pid);provinceRecords(to,pid);
 return {source:{raw:from,members:fromMembers},target:{raw:to,members:toMembers}};
}
export type NewStateOptions={id:number;owner:string;category:string;manpower:string};
export function createStateFromProvince(source:TransferState,pid:number,options:NewStateOptions){
 const {id,owner,category,manpower}=options;
 verify(source);
 if(!Number.isSafeInteger(id)||id<=0||id>2147483647||id===source.id||!Number.isSafeInteger(pid)||pid<=0||!source.members.includes(pid)||source.members.length<=1)throw Error('Invalid new state or source would be emptied');
 if(!/^[A-Z0-9]{3}$/.test(owner)||!/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(category)||!/^\d{1,10}$/.test(manpower)||Number(manpower)>2147483647)throw Error('Invalid initial state properties');
 const a=provinceRecords(source.raw,pid);
 const list=directNode(source.raw,membership)!,token=list.children!.find(n=>source.raw.slice(n.valueStart,n.valueEnd)===String(pid))!;
 const moving=[...a.vp,...(a.facility?[a.facility]:[])];
 let from=source.raw;
 for(const n of [...moving,token].sort((x,y)=>y.start-x.start))from=from.slice(0,n.start)+from.slice(n.end);
 const nl=source.raw.includes('\r\n')?'\r\n':'\n';
 let to=['state = {','\tid = '+id,'\tname = "STATE_'+id+'"','\tmanpower = '+manpower,'\tstate_category = '+category,'\tprovinces = { '+pid+' }','\thistory = {','\t\towner = '+owner,'\t}','}', ''].join(nl);
 for(const n of a.vp)to=insertRecord(to,history,source.raw.slice(n.start,n.end));
 if(a.facility){to=editDirect(to,buildings,'{}');to=insertRecord(to,buildings,source.raw.slice(a.facility.start,a.facility.end));}
 const fromMembers=readMembers(from,source.id),toMembers=readMembers(to,id);
 if(fromMembers.includes(pid)||toMembers.length!==1||toMembers[0]!==pid||fromMembers.length+1!==source.members.length)throw Error('Creation did not round-trip');
 provinceRecords(from,pid);provinceRecords(to,pid);
 return {source:{raw:from,members:fromMembers},target:{raw:to,members:toMembers}};
}
// All split drafts are prepared locally before committing either state.
export function splitState(source:TransferState,ids:readonly number[],options:NewStateOptions){
 verify(source);
 if(!ids.length||new Set(ids).size!==ids.length||ids.length>=source.members.length||ids.some(id=>!source.members.includes(id)))throw Error('Select a nonempty proper subset of the source state');
 const first=createStateFromProvince(source,ids[0],options);
 let from={id:source.id,...first.source},to={id:options.id,...first.target};
 for(const pid of ids.slice(1)){const step=transferProvince(from,to,pid);from={id:source.id,...step.source};to={id:options.id,...step.target};}
 return {source:from,target:to};
}
// Keep target state-wide data; only province-scoped direct records migrate.
// The caller must explicitly acknowledge discarding the source state-wide data.
export function mergeStates(source:TransferState,target:TransferState){
 verify(source);verify(target);
 if(source.id===target.id||source.members.some(id=>target.members.includes(id)))throw Error('Overlapping or identical states');
 let raw=target.raw;
 for(const pid of source.members){
  const a=provinceRecords(source.raw,pid),z=provinceRecords(raw,pid);
  if(z.vp.length||z.facility)throw Error('Destination already contains province records');
  const list=directNode(raw,membership)!;raw=raw.slice(0,list.close!)+' '+pid+' '+raw.slice(list.close!);
  if((a.vp.length||a.facility)&&!directNode(raw,history))raw=editDirect(raw,history,'{}');
  for(const n of a.vp)raw=insertRecord(raw,history,source.raw.slice(n.start,n.end));
  if(a.facility){if(!directNode(raw,buildings))raw=editDirect(raw,buildings,'{}');raw=insertRecord(raw,buildings,source.raw.slice(a.facility.start,a.facility.end));}
 }
 const members=readMembers(raw,target.id);
 if(members.length!==source.members.length+target.members.length||source.members.some(id=>!members.includes(id)))throw Error('Merge did not round-trip');
 return {raw,members};
}
export function requireHighestState(id:number,active:readonly number[]){
 if(!active.includes(id)||active.some(n=>n>id))throw Error('Only the highest active state ID can be removed without renumbering');
}
// Verify existing-state and created-state replacements together; undefined means absent.
export function topologyChanges<T extends TransferState>(entries:readonly {id:number;before:T|undefined;after:T|undefined}[],current:(pid:number)=>{kind:string;state:number|null}|undefined):Map<number,number>{
 const old=new Map<number,number>(),next=new Map<number,number>();
 for(const {id,before,after} of entries){
  if(!before&&!after||before&&id!==before.id||after&&id!==after.id)throw Error('State ID mismatch');
  if(before)verify(before);if(after)verify(after);
  for(const pid of before?.members??[]){const p=current(pid);if(!p||p.kind!=='land'||p.state!==id||old.has(pid))throw Error('Inconsistent current membership');old.set(pid,id);}
  for(const pid of after?.members??[]){if(next.has(pid))throw Error('Duplicate destination membership');next.set(pid,id);}
 }
 if(old.size!==next.size||[...old.keys()].some(pid=>!next.has(pid)))throw Error('Transaction must conserve province membership');
 return new Map([...next].filter(([pid,id])=>old.get(pid)!==id));
}
