// Observed registration categories; no claim of full engine TAG grammar.
import {parseScript,type ScriptNode} from './script-document.ts';
export type RegistrationKind='normal'|'dynamic'|'unresolved';
export function registrationKind(raw:string,nodes:readonly ScriptNode[]=parseScript(raw)):RegistrationKind{
 const markers=nodes.filter(n=>n.key==='dynamic_tags');
 if(!markers.length)return 'normal';
 const marker=markers[0];
 return markers.length===1&&nodes[0]===marker&&marker.operator==='='&&!marker.children&&raw.slice(marker.valueStart,marker.valueEnd)==='yes'?'dynamic':'unresolved';
}

// Editor policy: keep the observed Dnn dynamic pool reserved, even if a slot is absent.
export function validNewCountryTag(tag:string):boolean{return /^[A-Z][A-Z0-9]{2}$/.test(tag)&&!/^D[0-9]{2}$/.test(tag);}
