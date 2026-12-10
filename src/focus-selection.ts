// Restore a unique identity only when refreshing the same tree.
// Never reuse an array index across structural edits or different trees.
export function retainedFocusIndex(previousTree:string,nextTree:string,previousId:string|undefined,nodes:readonly {id:string}[]){
 if(!nodes.length)return -1;
 if(previousTree&&previousTree===nextTree&&previousId!==undefined){
  const matches=nodes.map((n,i)=>n.id===previousId?i:-1).filter(i=>i>=0);
  if(matches.length===1)return matches[0];
 }
 return 0;
}
