import {directNode,type ScriptNode} from './script-document.ts';
export type IdeologyColorTarget={group:string;typeId:string|null;color:string};
export type IdeologyColorEdit={path:string;original:string;group:string;typeId:string|null;color:string};
const ident=(s:string)=>/^[A-Za-z0-9_]{1,128}$/.test(s);
const targetPath=(group:string,typeId:string|null)=>typeId===null?['ideologies',group,'color']:['ideologies',group,'types',typeId,'color'];
function channels(raw:string,group:string,typeId:string|null):ScriptNode[]{
 if(!ident(group)||(typeId!==null&&!ident(typeId)))throw Error('Invalid ideology identity');
 const node=directNode(raw,targetPath(group,typeId));
 if(!node?.children||raw[node.valueStart]!=='{'||node.children.length!==3||node.children.some(n=>n.key!==null||n.children!==null||!/^\\d{1,3}$/.test(raw.slice(n.valueStart,n.valueEnd))||Number(raw.slice(n.valueStart,n.valueEnd))>255))throw Error('Existing plain RGB color required');
 return node.children;
}
export function ideologyColor(raw:string,group:string,typeId:string|null):string|null{
 try{return '#'+channels(raw,group,typeId).map(n=>Number(raw.slice(n.valueStart,n.valueEnd)).toString(16).padStart(2,'0')).join('');}catch{return null;}
}
export function ideologyColorTargets(raw:string,group:string):IdeologyColorTarget[]{
 const out:IdeologyColorTarget[]=[];const add=(typeId:string|null)=>{const color=ideologyColor(raw,group,typeId);if(color!==null)out.push({group,typeId,color});};
 add(null);try{const types=directNode(raw,['ideologies',group,'types']);if(types?.children&&raw[types.valueStart]==='{')for(const n of types.children){if(n.key&&types.children.filter(x=>x.key?.toLowerCase()===n.key?.toLowerCase()).length===1)add(n.key);}}catch{/* unsupported types remain read-only */}return out;
}
export function patchIdeologyColor(raw:string,group:string,typeId:string|null,color:string):string{
 if(!/^#[0-9a-f]{6}$/.test(color))throw Error('Invalid RGB hex');
 let next=raw;const spans=channels(raw,group,typeId);for(let i=2;i>=0;i--){const n=spans[i],value=parseInt(color.slice(1+i*2,3+i*2),16);if(Number(raw.slice(n.valueStart,n.valueEnd))!==value)next=next.slice(0,n.valueStart)+value+next.slice(n.valueEnd);}return next;
}
export function stageIdeologyColor(edits:readonly IdeologyColorEdit[],edit:IdeologyColorEdit):IdeologyColorEdit[]{
 if(!/^common\\/ideologies\\/[^/\\\\:\\x00]+\\.txt$/i.test(edit.path))throw Error('Invalid ideology source path');
 if(edits.some(e=>e.path===edit.path&&e.original!==edit.original))throw Error('Stale ideology source');
 patchIdeologyColor(edit.original,edit.group,edit.typeId,edit.color);
 const next=edits.filter(e=>!(e.path===edit.path&&e.group===edit.group&&e.typeId===edit.typeId));
 if(ideologyColor(edit.original,edit.group,edit.typeId)!==edit.color)next.push({...edit});
 if(next.length>2000)throw Error('Too many ideology color edits');return next;
}
