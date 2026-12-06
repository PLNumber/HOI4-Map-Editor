export type DiagnosticGroup={label:string;entries:readonly string[];count?:number};
// Counts refer to affected records or diagnostic entries, not missing characters.
export function catalogStatus(count:number,groups:readonly DiagnosticGroup[],label:(key:string)=>string){
 const populated=groups.filter(g=>(g.count??g.entries.length)>0);
 const total=populated.reduce((n,g)=>n+(g.count??g.entries.length),0);
 return {total,text:label('Character definitions')+': '+count+' · '+(total?'⚠ '+label('Source diagnostics')+' '+total:'✓ '+label('Catalog loaded')),groups:populated};
}
export function diagnosticGroupLines(groups:readonly DiagnosticGroup[],label:(key:string)=>string):string[]{
 return groups.filter(g=>(g.count??g.entries.length)>0).flatMap(g=>[label(g.label)+' ('+(g.count??g.entries.length)+')',...g.entries,'']);
}
