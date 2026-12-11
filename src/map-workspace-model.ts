// UI-only work categories. Display mode and edit state are deliberately separate.
export const MAP_WORKSPACES=[
 ['province','Province','province'],
 ['state','State','state'],
 ['region','Strategic region','region'],
 ['environment','Environment','terrain'],
 ['transport','Transport',''],
 ['placement','Facilities and placements','']
] as const;
export type MapWorkspace=typeof MAP_WORKSPACES[number][0];
export function workspaceForMode(mode:string,current:MapWorkspace):MapWorkspace{
 if(mode==='province'||mode==='state'||mode==='region')return mode;
 if(mode==='terrain'||mode==='continent'||mode==='elevation')return 'environment';
 // Owner, metrics, and coastal overlays are independent of authoring tools.
 return current;
}
export function workspaceDefaultMode(key:MapWorkspace):string|undefined{return MAP_WORKSPACES.find(w=>w[0]===key)?.[2]||undefined;}

// Counts only the existing UI controls; native source validation remains authoritative.
export function toolAvailability(selected:boolean,editable:boolean,controls:readonly {disabled:boolean;hidden:boolean}[]){
 const visible=controls.filter(c=>!c.hidden),available=visible.filter(c=>!c.disabled).length;
 return {total:visible.length,available,reason:!editable?'read-only':!selected?'no-selection':!visible.length?'no-tools':!available?'unavailable':'ready'} as const;
}
