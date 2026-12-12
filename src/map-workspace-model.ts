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

// Preflight messages reflect existing native/session restrictions, never a promise of engine validity.
export type ProvinceToolContext={identityChanged:boolean;creationChanged?:boolean;originalSource?:boolean;pixelsChanged:boolean;regionChanged:boolean;transportChanged:boolean;placementChanged:boolean;sessionChanged:boolean;higherId:boolean;mergeNeighbor:boolean};
export function provinceToolBlocks(c:ProvinceToolContext){
 return {
  pixels:c.identityChanged||c.transportChanged||c.placementChanged?'Undo province identity or transport changes before using the pixel brush.':null,
  create:c.originalSource===false||c.identityChanged&&!c.creationChanged||c.pixelsChanged||c.regionChanged||c.transportChanged||c.placementChanged?'Split an original province; undo incompatible edits or the split limit first.':null,
  merge:c.sessionChanged?'Merge requires an unchanged session.':c.higherId?'Only the highest defined land province ID can be removed.':!c.mergeNeighbor?'No adjacent province in the same state and region.':null
 };
}
