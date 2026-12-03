import {directNode} from './script-document.ts';
export const COLOR_PATH='common/countries/colors.txt';
export type ColorField='color'|'color_ui';
export type ColorEdit={tag:string;field:ColorField;value:string};
export type ColorDraft={original:string;modified:string;edits:ColorEdit[]};
const validTag=(tag:string)=>/^[A-Z0-9]{3}$/.test(tag);
const validHex=(value:string)=>/^#[0-9a-f]{6}$/.test(value);
function channels(raw:string,tag:string,field:ColorField){
 if(!validTag(tag)||!['color','color_ui'].includes(field))throw Error('Invalid country color target');
 const n=directNode(raw,[tag,field]);
 if(!n?.children||n.children.length!==3||!/^rgb\s*\{/i.test(raw.slice(n.valueStart,n.valueEnd)))throw Error('Existing RGB color required');
 const values=n.children.map(c=>{const s=raw.slice(c.valueStart,c.valueEnd);if(c.key!==null||c.children||!/^\d{1,3}$/.test(s)||Number(s)>255)throw Error('Unsupported RGB channel');return Number(s);});
 return {nodes:n.children,values};
}
export function countryColor(raw:string,tag:string,field:ColorField):string|null{
 try{return '#'+channels(raw,tag,field).values.map(n=>n.toString(16).padStart(2,'0')).join('');}catch{return null;}
}
export function patchCountryColor(raw:string,edit:ColorEdit):string{
 if(!validHex(edit.value))throw Error('Invalid RGB color');
 const {nodes,values}=channels(raw,edit.tag,edit.field),wanted=[1,3,5].map(i=>parseInt(edit.value.slice(i,i+2),16));
 let result=raw;for(let i=2;i>=0;i--){const n=nodes[i];if(values[i]!==wanted[i])result=result.slice(0,n.valueStart)+wanted[i]+result.slice(n.valueEnd);}
 return result;
}
export function colorDraft(raw:string,previous:ColorDraft|undefined,edit:ColorEdit):ColorDraft|undefined{
 if(previous&&previous.modified!==raw)throw Error('Stale country color draft');
 const original=previous?.original??raw,base=countryColor(original,edit.tag,edit.field);
 if(base===null||!validHex(edit.value))throw Error('Unsupported country color');
 const edits=(previous?.edits??[]).filter(e=>e.tag!==edit.tag||e.field!==edit.field);
 if(edit.value!==base)edits.push({...edit});
 if(!edits.length)return undefined;
 let modified=original;for(const e of edits)modified=patchCountryColor(modified,e);
 return {original,modified,edits};
}
