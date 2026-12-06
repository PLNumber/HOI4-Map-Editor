// Compact status with details available on demand; no raw logs in the main header.
export function catalogDiagnostics(label:(s:string)=>string){
 const root=document.createElement('details');root.hidden=true;
 const summary=document.createElement('summary'),body=document.createElement('pre');body.style.whiteSpace='pre-wrap';root.append(summary,body);
 function reset(){root.hidden=true;root.open=false;summary.textContent='';body.textContent='';}
 function show(diagnostics:readonly string[]){root.hidden=!diagnostics.length;summary.textContent=label('Source diagnostics')+' ('+diagnostics.length+')';body.textContent=diagnostics.join('\n');}
 return {root,reset,show};
}
