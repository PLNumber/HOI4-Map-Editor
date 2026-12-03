import {directNode,editDirect,parseScript,type ScriptNode} from './script-document.ts';
export type HistorySlot={date:string;value:string;issue:string|null};
export type HistoryChange={date:string;value:string|null};
const history=['state','history'];
const datePattern=/^\d+\.\d+\.\d+$/;
// Conservative calendar validation for newly authored dates.
export function historyDate(value:string):string|null{
 const m=value.match(/^(\d{1,4})\.(\d{1,2})\.(\d{1,2})$/);
 if(!m)return null;
 const [y,month,d]=m.slice(1).map(Number);
 if(y<1||month<1||month>12||d<1)return null;
 const leap=y%4===0&&(y%100!==0||y%400===0);
 const days=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
 return d<=days[month-1]?y+'.'+month+'.'+d:null;
}
function dateOrder(value:string):number{const [y,m,d]=value.split('.').map(Number);return y*10000+m*100+d;}
function historyNode(raw:string,id:number):ScriptNode|undefined{
 const n=directNode(raw,['state','id']);
 if(!Number.isSafeInteger(id)||id<=0||!n||n.children||raw.slice(n.valueStart,n.valueEnd)!==String(id))throw Error('State ID mismatch');
 const h=directNode(raw,history);
 if(h&&(!h.children||raw[h.valueStart]!=='{'))throw Error('Expected plain history block');
 return h;
}
function entries(raw:string,id:number){
 const nodes=historyNode(raw,id)?.children?.filter(n=>n.key!==null&&datePattern.test(n.key))??[];
 const groups=new Map<string,ScriptNode[]>();
 for(const n of nodes){const key=historyDate(n.key!)??n.key!;const g=groups.get(key)??[];g.push(n);groups.set(key,g);}
 return groups;
}
function plain(raw:string,n:ScriptNode):boolean{return n.operator==='='&&n.children!==null&&raw[n.valueStart]==='{';}
export function historySlots(raw:string,id:number):HistorySlot[]{
 const out:HistorySlot[]=[];
 for(const [date,nodes] of entries(raw,id)){
  const value=nodes.map(n=>raw.slice(n.valueStart,n.valueEnd)).join('\n');
  const issue=!historyDate(date)?'Unsupported calendar date':nodes.length!==1?'Duplicate date blocks':!plain(raw,nodes[0])?'Expected plain dated block':null;
  out.push({date,value,issue});
 }
 return out.sort((a,b)=>dateOrder(a.date)-dateOrder(b.date)||a.date.localeCompare(b.date));
}
function validateBlock(value:string){
 if(value.length>512*1024)throw Error('History block too large');
 if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value))throw Error('Unsupported control character');
 const nodes=parseScript(value);
 if(nodes.length!==1||nodes[0].key!==null||!nodes[0].children||nodes[0].start!==0||nodes[0].end!==value.length||value[0]!=='{')throw Error('Enter one complete brace-delimited history block');
 if(nodes[0].children.some(n=>n.key===null||n.operator!=='='))throw Error('Expected direct effect assignments inside the date block');
}
export function patchStateHistory(raw:string,id:number,changes:readonly HistoryChange[]):string{
 if(!changes.length)return raw;
 historyNode(raw,id);
 const seen=new Set<string>();let next=raw;
 for(const change of changes){
  const date=historyDate(change.date);
  if(!date||seen.has(date))throw Error('Invalid or repeated history date');seen.add(date);
  const nodes=entries(next,id).get(date)??[];
  if(nodes.length>1||nodes.length===1&&!plain(next,nodes[0]))throw Error('Ambiguous or unsupported history date: '+date);
  const n=nodes[0],before=n?next.slice(n.valueStart,n.valueEnd):null;
  if(change.value===null){
   if(!n)continue;
   if(next.slice(n.start,n.valueStart).includes('#'))throw Error('Removal would delete an assignment comment');
   next=next.slice(0,n.start)+next.slice(n.end);
  }else{
   // Browser textareas normalize newlines; retain original bytes on unchanged drafts.
   let value=change.value.trim();
   if(before!==null&&value.replace(/\r\n/g,'\n')===before.replace(/\r\n/g,'\n'))continue;
   const nl=(before??next).includes('\r\n')?'\r\n':'\n';
   value=value.replace(/\r\n|\r|\n/g,nl);
   validateBlock(value);
   if(n)next=next.slice(0,n.valueStart)+value+next.slice(n.valueEnd);
   else{
    if(!historyNode(next,id))next=editDirect(next,history,'{}');
    // Preserve order of every existing directive. Insert before the first later date,
    // at the end of the preceding line where possible, otherwise append.
    const h=historyNode(next,id)!;
    const later=h.children!.find(c=>c.key&&historyDate(c.key)&&dateOrder(c.key)>dateOrder(date));
    let at=h.close!;
    if(later){const line=next.lastIndexOf('\n',later.start-1)+1;if(line>h.valueStart&&/^[\t ]*$/.test(next.slice(line,later.start)))at=line;}
    const insertion=at===h.close?nl+'\t\t'+date+' = '+value+nl+'\t':'\t\t'+date+' = '+value+nl;
    next=next.slice(0,at)+insertion+next.slice(at);
   }
   const after=entries(next,id).get(date);
   if(after?.length!==1||next.slice(after[0].valueStart,after[0].valueEnd)!==value)throw Error('History edit did not round-trip');
  }
  if(change.value===null&&entries(next,id).has(date))throw Error('History removal did not round-trip');
 }
 return next;
}
