import {parseScript,type ScriptNode} from './script-document.ts';
import {contentSprite,validateContentSpriteChange} from './content-icon.ts';
const symbol=/^[\p{L}\p{N}_][\p{L}\p{N}\p{M}_.:-]{0,127}$/u;
const modifierSymbol=/^[A-Za-z0-9_]+$/;
function block(raw:string,nodes:ScriptNode[],key:string){
 const matches=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());
 if(matches.length!==1||matches[0].key!==key||matches[0].operator!=='='||!matches[0].children||raw[matches[0].valueStart]!=='{')throw Error('Unique direct idea block required: '+key);
 return matches[0];
}
function idea(raw:string,category:string,id:string){
 if(!symbol.test(category)||!symbol.test(id))throw Error('Invalid idea identity');
 return block(raw,block(raw,block(raw,parseScript(raw),'ideas').children!,category).children!,id);
}
function numeric(value:string,signed:boolean){
 return /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(value)&&Number.isFinite(Number(value))&&Math.abs(Number(value))<=1000000&&(signed||Number(value)>=0);
}
function fields(raw:string,node:ScriptNode){
 const out:{key:string;node:ScriptNode;value:string}[]=[];
 function add(nodes:ScriptNode[],key:string,field:string,signed:boolean){
  const hits=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());if(hits.length!==1||hits[0].key!==key||hits[0].operator!=='='||hits[0].children)return;
  const n=hits[0],value=raw.slice(n.valueStart,n.valueEnd);if(numeric(value,signed))out.push({key:field,node:n,value});
 }
 const nodes=node.children!;
 const pictures=nodes.filter(n=>n.key?.toLowerCase()==='picture');if(pictures.length===1&&pictures[0].key==='picture'&&pictures[0].operator==='='&&!pictures[0].children){const n=pictures[0],value=raw.slice(n.valueStart,n.valueEnd);try{contentSprite('idea',value);out.push({key:'picture',node:n,value});}catch{/* dynamic or unsupported picture stays read-only */}}
 for(const key of ['cost','removal_cost'])add(nodes,key,key,false);
 const mods=nodes.filter(n=>n.key?.toLowerCase()==='modifier');if(mods.length===1&&mods[0].key==='modifier'&&mods[0].operator==='='&&mods[0].children&&raw[mods[0].valueStart]==='{')for(const key of new Set(mods[0].children.map(n=>n.key).filter((k):k is string=>!!k&&modifierSymbol.test(k))))add(mods[0].children,key,'modifier.'+key,true);
 return out;
}
export function ideaPreviewFields(raw:string,category:string,id:string){return fields(raw,idea(raw,category,id)).map(({key,value})=>({key,value}));}
export function previewIdeaChange(raw:string,category:string,id:string,key:string,value:string){
 const n=fields(raw,idea(raw,category,id)).find(f=>f.key===key);if(!n)throw Error('Existing unique literal idea field required');if(key==='picture')validateContentSpriteChange('idea',n.value,value);else if(!numeric(value,key.startsWith('modifier.')))throw Error('Valid number required');
 const next=raw.slice(0,n.node.valueStart)+value+raw.slice(n.node.valueEnd);parseScript(next);return next;
}
