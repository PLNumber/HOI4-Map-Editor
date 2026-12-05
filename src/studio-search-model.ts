// Search is presentation-only: selected values and the complete source option set are retained.
export function matchesStudioSearch(query:string,...values:string[]):boolean{
 const terms=query.trim().toLocaleLowerCase().split(/\s+/u).filter(Boolean);
 const text=values.join(' ').toLocaleLowerCase();
 return terms.every(term=>text.includes(term));
}
export function studioOptionVisibility(query:string,options:readonly {value:string;label:string;selected:boolean}[]):boolean[]{
 return options.map(o=>o.selected||o.value===''||matchesStudioSearch(query,o.value,o.label));
}
