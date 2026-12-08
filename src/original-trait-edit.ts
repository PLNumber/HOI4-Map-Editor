import {parseScript,type ScriptNode} from './script-document.ts';
import {COUNTRY_TRAIT_MODIFIERS} from './country-trait-create.ts';
import {UNIT_TRAIT_SKILLS} from './unit-trait-create.ts';
import {validModifierValue} from './ideology-modifiers.ts';
import {UNIT_MODIFIER_FIELDS} from './unit-trait-modifiers.ts';
export type OriginalTraitKind='country_trait'|'unit_trait';
export function traitSourceFolder(kind:OriginalTraitKind){return kind==='country_trait'?'common/country_leader':'common/unit_leader';}
function unique(nodes:readonly ScriptNode[],key:string){
 const found=nodes.filter(n=>n.key?.toLowerCase()===key.toLowerCase());
 if(found.length!==1||found[0].key!==key||found[0].operator!=='=')throw Error('Missing or ambiguous trait field: '+key);
 return found[0];
}
function block(raw:string,n:ScriptNode){if(!n.children||raw[n.valueStart]!=='{')throw Error('Expected plain trait block');return n.children;}
export function originalTraitIds(raw:string):string[]{
 const roots=parseScript(raw),matches=roots.filter(n=>n.key?.toLowerCase()==='leader_traits');
 if(!matches.length)return [];
 const children=block(raw,unique(roots,'leader_traits'));
 if(children.some(n=>!n.key||!/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,127}$/.test(n.key)||n.operator!=='='||!n.children||raw[n.valueStart]!=='{'))throw Error('Unsupported trait definition');
 return children.map(n=>n.key!);
}
function keys(kind:OriginalTraitKind):readonly string[]{return kind==='country_trait'?COUNTRY_TRAIT_MODIFIERS:UNIT_TRAIT_SKILLS.flatMap(k=>[k,k+'_factor']);}
function numeric(kind:OriginalTraitKind,key:string,value:string){if(kind==='unit_trait'&&key.includes('.')){const spec=UNIT_MODIFIER_FIELDS.find(f=>f.block+'.'+f.key===key);return !!spec&&validModifierValue(value)&&(!spec.integer||/^-?\d+$/.test(value));}return kind==='unit_trait'&&!key.endsWith('_factor')?/^-?\d{1,3}$/.test(value)&&Math.abs(Number(value))<=100:validModifierValue(value);}
function fields(raw:string,kind:OriginalTraitKind,id:string){
 const nodes=block(raw,unique(block(raw,unique(parseScript(raw),'leader_traits')),id));
 const direct=keys(kind).flatMap(key=>{try{const n=unique(nodes,key);if(n.children)return [];const value=raw.slice(n.valueStart,n.valueEnd);return numeric(kind,key,value)?[{key,value,node:n}]:[];}catch{return [];}});
 if(kind==='country_trait')return direct;
 const nested=UNIT_MODIFIER_FIELDS.flatMap(spec=>{try{const key=spec.block+'.'+spec.key,n=unique(block(raw,unique(nodes,spec.block)),spec.key);if(n.children)return [];const value=raw.slice(n.valueStart,n.valueEnd);return numeric(kind,key,value)?[{key,value,node:n}]:[];}catch{return [];}});return [...direct,...nested];
}
export function originalTraitFields(raw:string,kind:OriginalTraitKind,id:string){return fields(raw,kind,id).map(({key,value})=>({key,value}));}
export function patchOriginalTrait(raw:string,kind:OriginalTraitKind,id:string,key:string,value:string){
 const field=fields(raw,kind,id).find(f=>f.key===key);if(!field||!numeric(kind,key,value))throw Error('Existing unique supported trait number required');
 const n=field.node;return raw.slice(0,n.valueStart)+value+raw.slice(n.valueEnd);
}
