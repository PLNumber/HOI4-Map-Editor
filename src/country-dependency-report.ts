export const DEPENDENCY_KINDS=['bare_token','quoted_token','identifier_part','path'] as const;
export type DependencyKind=typeof DEPENDENCY_KINDS[number];
export type DependencyHit={path:string;line:number|null;column:number|null;kind:DependencyKind;token:string};
export type DependencyReport={tag:string;roots:string[];missing:string[];files:number;text_files:number;bytes:number;total_hits:number;counts:Record<DependencyKind,number>;hits:DependencyHit[];issue_count:number;issues:string[];truncated:boolean;limited:boolean};
export function dependencyRows(report:DependencyReport,kind:DependencyKind|'all',query:string,limit=250){
 const q=query.trim().toLowerCase();const matches=report.hits.filter(h=>(kind==='all'||h.kind===kind)&&(!q||h.path.toLowerCase().includes(q)||h.token.toLowerCase().includes(q)));
 return {rows:matches.slice(0,Math.max(0,Math.min(1000,limit))),matched:matches.length};
}
export function dependencyIncomplete(report:DependencyReport){return report.limited||report.truncated||report.issue_count>0;}
