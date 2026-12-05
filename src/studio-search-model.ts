// Search is presentation-only: selected values and the complete source option set are retained.
export function matchesStudioSearch(query:string,...values:string[]):boolean{
 const terms=query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
 const text=values.join(' ').toLocaleLowerCase();
 return terms.every(term=>text.includes(term));
}
export function studioOptionVisibility(query:string,options:readonly {value:string;label:string;selected:boolean}[]):boolean[]{
 return options.map(o=>o.selected||o.value===''||matchesStudioSearch(query,o.value,o.label));
}

export function referencePage(query:string,options:readonly {value:string;label:string;selected:boolean}[],page:number,size=100){
 const rows=options.map((o,index)=>({...o,index})).filter(o=>matchesStudioSearch(query,o.value,o.label));
 const pages=Math.max(1,Math.ceil(rows.length/size));const current=Math.max(0,Math.min(Math.trunc(page),pages-1));
 return {rows:rows.slice(current*size,(current+1)*size),total:rows.length,page:current,pages};
}
