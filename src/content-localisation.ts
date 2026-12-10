import {entityDisplayFile} from './display-localisation.ts';
export type ContentLocKind='focus'|'idea';
export type ContentLocField='name'|'description';
export type ContentLocLanguage='english'|'korean';
export const isContentLoc=(field:string)=>field==='name'||field==='description';
export function contentLocKey(id:string,field:string){
 if(!/^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(id)||!isContentLoc(field))throw Error('Invalid localisation identity');
 return id+(field==='description'?'_desc':'');
}
export function contentLocPath(path:string,kind:ContentLocKind,lang:string){
 return (lang==='english'||lang==='korean')&&path.split('/').every(p=>/^[A-Za-z0-9_. -]+$/.test(p)&&p!=='.'&&p!=='..'&&!/[. ]$/.test(p))&&entityDisplayFile(path,kind==='focus'?'focus':'ideas')===lang;
}
export function plainContentText(value:string){return value===value.trim()&&[...value].length>0&&[...value].length<=1000&&!/["\\$\[\]§\u0000-\u001f\u007f-\u009f]/u.test(value);}
export function contentLocSlot(raw:string,lang:string,key:string){
 if(!['english','korean'].includes(lang)||!/^[A-Za-z0-9_.-]{1,133}$/.test(key))throw Error('Invalid localisation target');
 const lines=raw.split('\n'),header=lines.find(l=>l.replace(/^\uFEFF/,'').trim()&&!l.replace(/^\uFEFF/,'').trimStart().startsWith('#'));
 if(header?.replace(/^\uFEFF/,'').trim()!=='l_'+lang+':')throw Error('Unexpected localisation header');
 let offset=0,count=0,slot:{value:string;start:number;end:number}|undefined;
 for(const line of lines){
  const prefix=line.match(/^\s*([A-Za-z0-9_.-]+)\s*:/);
  if(prefix?.[1].toLowerCase()===key.toLowerCase()){
   count++;const match=line.match(/^(\s*[A-Za-z0-9_.-]+:\d*\s*")([^"\\]*)("[\t ]*(?:#[^\r\n]*)?\r?)$/);
   if(prefix[1]===key&&match&&plainContentText(match[2]))slot={value:match[2],start:offset+match[1].length,end:offset+match[1].length+match[2].length};
  }
  offset+=line.length+1;
 }
 if(count>1||count===1&&!slot)throw Error('Ambiguous or scripted localisation');
 return slot;
}
// Explicit insertion uses the same validated identity and preserves all existing bytes.
export function upsertContentLoc(raw:string,lang:string,id:string,field:string,value:string){
 const key=contentLocKey(id,field),slot=contentLocSlot(raw,lang,key);
 if(!plainContentText(value))throw Error('Valid plain localisation required');
 if(slot)return raw.slice(0,slot.start)+value+raw.slice(slot.end);
 const nl=raw.includes('\r\n')?'\r\n':'\n';
 return raw+(raw.endsWith('\n')?'':nl)+' '+key+':0 "'+value+'"'+nl;
}
export function patchContentLoc(raw:string,lang:string,id:string,field:string,value:string){
 const slot=contentLocSlot(raw,lang,contentLocKey(id,field));if(!slot||!plainContentText(value))throw Error('Existing plain localisation and valid text required');
 return raw.slice(0,slot.start)+value+raw.slice(slot.end);
}
export function findContentLocSlot(sources:readonly {path:string;raw:string}[],lang:string,id:string,field:string){
 const key=contentLocKey(id,field);let found:{path:string;original:string;value:string}|undefined;
 for(const s of sources){const slot=contentLocSlot(s.raw,lang,key);if(!slot)continue;if(found)throw Error('Duplicate localisation key');found={path:s.path,original:s.raw,value:slot.value};}
 return found;
}
