import {parseScript,type ScriptNode} from './script-document.ts';
import {focusLayout} from './focus-layout.ts';
export type FocusPreviewChange={x:number;y:number;cost:string};
// Preview only: replace existing unique literal values without rewriting the surrounding source.
export function previewFocusChange(raw:string,id:string,change:FocusPreviewChange):string{
 const root=parseScript(raw);
 if(root.length!==1||root[0].key!=='focus_tree'||root[0].operator!=='='||!root[0].children||raw[root[0].valueStart]!=='{')throw Error('Focus tree required');
 const exact=(nodes:ScriptNode[],key:string)=>{const matches=nodes.filter(n=>n.key===key);return matches.length===1&&matches[0].operator==='='&&!matches[0].children?matches[0]:undefined;};
 const value=(n:ScriptNode)=>raw.slice(n.valueStart,n.valueEnd);
 const matches=root[0].children.filter(n=>n.key==='focus'&&n.children&&exact(n.children,'id')&&value(exact(n.children,'id')!).toLowerCase()===id.toLowerCase());
 if(matches.length!==1||matches[0].operator!=='='||raw[matches[0].valueStart]!=='{'||value(exact(matches[0].children!,'id')!)!==id)throw Error('Unique exact focus required');
 const fields=matches[0].children!,before=focusLayout(raw),index=before.nodes.findIndex(n=>n.id===id);
 if(index<0||!before.positions.has(index)||before.nodes[index].issues.length)throw Error('Unresolved source layout');
 const numeric=(v:string)=>/^[+]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v))&&Number(v)>0&&Number(v)<=10000;
 if(!Number.isInteger(change.x)||!Number.isInteger(change.y)||Math.abs(change.x)>10000||Math.abs(change.y)>10000||!numeric(change.cost))throw Error('Invalid focus coordinate or cost');
 const edits:{start:number;end:number;value:string}[]=[];
 for(const [key,next] of [['x',String(change.x)],['y',String(change.y)],['cost',change.cost]]){
  const n=exact(fields,key);if(!n||!(key==='cost'?numeric(value(n)):/^[+-]?\d+$/.test(value(n))))throw Error('Existing literal focus field required: '+key);
  if(value(n)!==next)edits.push({start:n.valueStart,end:n.valueEnd,value:next});
 }
 let result=raw;
 for(const e of edits.sort((a,b)=>b.start-a.start))result=result.slice(0,e.start)+e.value+result.slice(e.end);
 const after=focusLayout(result);
 if(after.nodes.length!==before.nodes.length||after.nodes.some((n,i)=>n.id!==before.nodes[i].id)||[...before.positions.keys()].some(i=>!after.positions.has(i)))throw Error('Preview introduces unresolved or overlapping positions');
 return result;
}
