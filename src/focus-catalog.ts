import {parseScript,type ScriptNode} from './script-document.ts';
export function focusDefinitionIds(raws:readonly string[]):string[]{
 const counts=new Map<string,{id:string,count:number}>();
 function add(raw:string,node:ScriptNode){if(node.operator!=='='||!node.children||raw[node.valueStart]!=='{')throw Error('Unsupported focus definition');const ids=node.children.filter(n=>n.key==='id');if(ids.length!==1||ids[0].operator!=='='||ids[0].children)throw Error('Missing or ambiguous focus ID');const id=raw.slice(ids[0].valueStart,ids[0].valueEnd);if(!/^[A-Za-z][A-Za-z0-9_]{0,127}$/.test(id))throw Error('Unsupported focus ID');const key=id.toLowerCase(),old=counts.get(key);counts.set(key,{id,count:(old?.count??0)+1});}
 for(const raw of raws)for(const root of parseScript(raw)){
  if(root.key==='focus_tree'){if(root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported focus tree');for(const node of root.children)if(node.key==='focus')add(raw,node);}
  else if(root.key==='shared_focus'||root.key==='joint_focus')add(raw,root);
 }
 return [...counts.values()].filter(x=>x.count===1).map(x=>x.id).sort();
}
