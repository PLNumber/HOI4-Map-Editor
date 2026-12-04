import {validNewCountryTag} from './country-tag-policy.ts';
import type {DependencyReport} from './country-dependency-report.ts';
export function validRenameTag(tag:string):boolean{return validNewCountryTag(tag);}
export function draftTagTransition(before:string|undefined,after:string|undefined,occupied:readonly string[]){
 if(!before&&!after||before!==undefined&&!validRenameTag(before)||after!==undefined&&!validRenameTag(after))throw Error('Invalid draft country identity');
 const changed=before!==after;
 if(after&&changed&&occupied.some(k=>k.toUpperCase()===after))throw Error('Target country tag already exists');
 return {remove:changed?before:undefined,add:changed?after:undefined};
}
export function renamePreflight(source:DependencyReport,target:DependencyReport){
 if(!/^[A-Z0-9]{3}$/.test(source.tag)||!validRenameTag(target.tag)||source.tag===target.tag)throw Error('Invalid rename audit pair');
 const files=new Map<string,number>();
 for(const hit of source.hits)files.set(hit.path,(files.get(hit.path)??0)+1);
 const incomplete=[source,target].some(r=>r.limited||r.truncated||r.issue_count>0||r.total_hits!==r.hits.length);
 return {source:source.tag,target:target.tag,files:[...files].sort(([a],[b])=>a.localeCompare(b)),sourceHits:source.total_hits,targetHits:target.total_hits,incomplete,collisionCandidates:target.total_hits>0};
}
