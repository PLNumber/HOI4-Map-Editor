// Country-category national spirits only; retain all unrelated source spans.
import {parseScript,type ScriptNode} from './script-document.ts';
import {contentSprite} from './content-icon.ts';
const symbol=/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/;
const reserved=new Set(['allowed','available','visible','modifier','ai_will_do','cancel','on_add','on_remove','allowed_civil_war','allowed_to_remove']);
function plain(raw:string,n:ScriptNode){if(n.operator!=='='||!n.children||raw[n.valueStart]!=='{'||n.close===null)throw Error('Expected plain idea block');return n.children;}
function exact(nodes:readonly ScriptNode[],key:string){const found=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());if(found.length!==1||found[0].key!==key||found[0].operator!=='=')throw Error('Unique exact idea field required: '+key);return found[0];}
function country(raw:string){const root=exact(parseScript(raw),'ideas');return exact(plain(raw,root),'country');}
function validId(id:string){if(!symbol.test(id)||reserved.has(id.toLowerCase()))throw Error('Invalid national spirit ID');}
function newId(raw:string,id:string){validId(id);const root=exact(parseScript(raw),'ideas');for(const g of plain(raw,root)){if(g.children&&g.operator==='='&&g.children.some(n=>n.key?.toLowerCase()===id.toLowerCase()))throw Error('Idea ID already exists');}}
function picture(raw:string,n:ScriptNode){const p=exact(plain(raw,n),'picture');if(p.children)throw Error('Literal idea picture required');const v=raw.slice(p.valueStart,p.valueEnd);contentSprite('idea',v);return v;}
function insert(raw:string,g:ScriptNode,definition:string){const nl=raw.includes('\r\n')?'\r\n':'\n';const next=raw.slice(0,g.close!)+nl+'\t'+definition+nl+raw.slice(g.close!);parseScript(next);return next;}
export function structuralIdeaSprite(raw:string,id:string){validId(id);return contentSprite('idea',picture(raw,exact(plain(raw,country(raw)),id)));}
export function previewCreateIdea(raw:string,id:string,pic:string){
 newId(raw,id);contentSprite('idea',pic);const g=country(raw);plain(raw,g);
 return insert(raw,g,id+' = { picture = '+pic+' allowed = { always = yes } cost = 0 removal_cost = 0 modifier = { } }');
}
export function previewDuplicateIdea(raw:string,source:string,id:string){
 validId(source);newId(raw,id);const g=country(raw),node=exact(plain(raw,g),source);picture(raw,node);
 const remainder=raw.slice(node.start+source.length,node.end);
 if(remainder.split(/[^A-Za-z0-9_.:-]+/).some(v=>v.toLowerCase()===source.toLowerCase()))throw Error('Source idea contains a self reference');
 return insert(raw,g,id+remainder);
}
