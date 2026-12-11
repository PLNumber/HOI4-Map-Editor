// UI status only: checked preferences are distinct from available overlays.
export type LayerControl={checked:boolean;disabled:boolean};
export function layerSummary(rows:readonly LayerControl[]){
 return {active:rows.filter(r=>r.checked&&!r.disabled).length,available:rows.filter(r=>!r.disabled).length,unavailable:rows.filter(r=>r.disabled).length,total:rows.length};
}
export type LegendEntry={key:string;color:string};
export function boundedLegend(rows:readonly LegendEntry[],limit=15){
 const unique=new Map<string,LegendEntry>();
 for(const row of rows){const key=row.key+'\0'+row.color;if(!unique.has(key))unique.set(key,row);}
 const ordered=[...unique.values()].sort((a,b)=>a.key.localeCompare(b.key)||a.color.localeCompare(b.color));
 return {rows:ordered.slice(0,limit),omitted:Math.max(0,ordered.length-limit)};
}

// Search both the original and currently translated labels, without changing layer preferences.
export function matchesLayerSearch(query:string,...labels:string[]){
 const q=query.trim().toLowerCase();return !q||labels.some(s=>s.toLowerCase().includes(q));
}
