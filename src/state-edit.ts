// Lossless token-span edits of existing, unambiguous numeric base assignments.
// Comments, whitespace, BOM, dated/conditional blocks and all other source bytes stay intact.
type Token={text:string;start:number;end:number};
type Assignment={key:string;start:number;end:number;from:number;to:number;children:Assignment[]|null};
export type Slot={key:string;label:string;value:string;start:number;end:number;integer:boolean;max:number};
function tokenize(raw:string):Token[]{
 const out:Token[]=[];const re=/\s+|#[^\r\n]*|"(?:\\.|[^"\\])*"|[{}=]|[^\s#{}="]+/gy;
 let p=0;while(p<raw.length){re.lastIndex=p;const m=re.exec(raw);if(!m)throw Error('Unsupported source syntax at '+p);const t=m[0];if(!/^[\s#]/.test(t))out.push({text:t,start:p,end:re.lastIndex});p=re.lastIndex;}
 return out;
}
function assignments(t:Token[],from:number,to:number):Assignment[]{
 const out:Assignment[]=[];
 for(let i=from;i<to;){
  const key=t[i++].text;if(key==='{'||key==='}'||key==='='||t[i++]?.text!=='='||i>=to)throw Error('Unsupported assignment near '+key);
  const start=i;let open=i;if(t[open].text!=='{'&&t[open+1]?.text==='{')open++;
  if(t[open].text==='{'){let depth=1;i=open+1;while(i<to&&depth){if(t[i].text==='{')depth++;else if(t[i].text==='}')depth--;i++;}if(depth)throw Error('Unclosed block: '+key);}
  else{if(t[i].text==='}'||t[i].text==='=')throw Error('Invalid scalar');i++;}
  out.push({key,start:t[start].start,end:t[i-1].end,from:start,to:i,children:null});
 }
 return out;
}
function one(a:Assignment[],key:string):Assignment|undefined{const matches=a.filter(x=>x.key===key);return matches.length===1?matches[0]:undefined;}
function children(t:Token[],a:Assignment):Assignment[]{if(t[a.from].text!=='{'||t[a.to-1].text!=='}')throw Error('Expected plain block: '+a.key);return a.children??(a.children=assignments(t,a.from+1,a.to-1));}
function parse(raw:string,id:number){
 const t=tokenize(raw),root=one(assignments(t,0,t.length),'state');if(!root)throw Error('Missing or ambiguous state root');
 const body=children(t,root),ident=one(body,'id');if(!ident||raw.slice(ident.start,ident.end)!==String(id))throw Error('State ID mismatch');
 if(body.filter(a=>a.key==='history').length>1)throw Error('Ambiguous history block');
 const h=one(body,'history'),history=h?children(t,h):[];
 return {t,body,history};
}
export function editableSlots(raw:string,id:number):Slot[]{
 const {t,body,history}=parse(raw,id),out:Slot[]=[];
 function slot(a:Assignment|undefined,key:string,label:string,integer:boolean,max:number){
  if(!a)return;const value=raw.slice(a.start,a.end);
  if(!/^\+?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value))return;
  const n=Number(value);if(!Number.isFinite(n)||n<0||n>max||(integer&&!Number.isInteger(n)))return;
  out.push({key,label,value,start:a.start,end:a.end,integer,max});
 }
 slot(one(body,'manpower'),'manpower','Manpower',true,2147483647);
 slot(one(body,'local_supplies'),'local_supplies','Local supplies',false,2147483647);
 const res=one(body,'resources');if(res){const r=children(t,res);for(const k of ['oil','aluminium','rubber','tungsten','steel','chromium','coal'])slot(one(r,k),'resources/'+k,'Resource: '+k,true,2147483647);}
 const buildings=one(history,'buildings');if(buildings)slot(one(children(t,buildings),'infrastructure'),'history/buildings/infrastructure','Infrastructure',true,5);
 return out;
}
export function patchState(raw:string,id:number,key:string,value:string):string{
 const s=editableSlots(raw,id).find(x=>x.key===key);if(!s)throw Error('Field absent, duplicate, or unsupported');
 if(!/^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)||value.length>24)throw Error('Enter a nonnegative decimal number');
 const n=Number(value);if(!Number.isFinite(n)||n>s.max||(s.integer&&!/^\d+$/.test(value)))throw Error('Value outside allowed range');
 if(n===Number(s.value))return raw;
 return raw.slice(0,s.start)+value+raw.slice(s.end);
}
export function directFields(raw:string,id:number){
 const {t,body,history}=parse(raw,id);
 const fields=(a:Assignment[])=>a.map(x=>({key:x.key,value:t.slice(x.from,x.to).map(v=>v.text).join(' ')}));
 return {fields:fields(body),history:fields(history)};
}
export class EditJournal<T>{
 private past:{id:number;before:T;after:T}[]=[];private future:{id:number;before:T;after:T}[]=[];
 get canUndo(){return this.past.length>0;}get canRedo(){return this.future.length>0;}
 push(id:number,before:T,after:T){this.past.push({id,before,after});this.future=[];}
 undo(){const e=this.past.pop();if(e)this.future.push(e);return e?{id:e.id,value:e.before}:undefined;}
 redo(){const e=this.future.pop();if(e)this.past.push(e);return e?{id:e.id,value:e.after}:undefined;}
}
