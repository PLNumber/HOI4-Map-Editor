import {directNode,editDirect} from './script-document.ts';
export type PopularityEntry={key:string;value:string};
export function popularityUnits(value:string):number|null{
 if(!/^(?:\d{1,3}(?:\.\d{1,4})?|\.\d{1,4})$/.test(value))return null;
 const [whole,fraction='']=value.split('.');const units=Number(whole||'0')*10000+Number(fraction.padEnd(4,'0'));
 return units<=1000000?units:null;
}
export function popularityEntries(value:string):PopularityEntry[]{
 if(!value||value.length>32000)throw Error('Invalid popularity allocation');
 const seen=new Set<string>();return value.split(',').map(pair=>{const [key,v,...extra]=pair.split('=');if(!/^[A-Za-z0-9_]{1,128}$/.test(key)||v===undefined||extra.length||seen.has(key)||popularityUnits(v)===null)throw Error('Invalid or duplicate popularity entry');seen.add(key);return {key,value:v};});
}
export function popularityValue(raw:string):string|null{
 try{const n=directNode(raw,['set_popularities']);if(!n?.children||raw[n.valueStart]!=='{')return null;
 const result=n.children.map(c=>{if(!c.key||c.operator!=='='||c.children)throw Error('Unsupported popularity entry');return c.key+'='+raw.slice(c.valueStart,c.valueEnd);}).join(',');popularityEntries(result);return result;}catch{return null;}
}
export function validPopularity(value:string,ideologies:ReadonlySet<string>):boolean{
 try{const entries=popularityEntries(value);return entries.length<=200&&entries.every(e=>ideologies.has(e.key))&&entries.reduce((sum,e)=>sum+popularityUnits(e.value)!,0)===1000000;}catch{return false;}
}
export function patchPopularity(raw:string,value:string,ideologies:ReadonlySet<string>):string{
 const original=popularityValue(raw);if(original===null||!validPopularity(original,ideologies)||!validPopularity(value,ideologies))throw Error('Existing valid 100% popularity allocation required');
 const before=popularityEntries(original),after=popularityEntries(value);if(before.length>after.length||before.some((e,i)=>e.key!==after[i].key))throw Error('Original popularity keys and order must remain unchanged');
 let next=raw;for(const [i,e] of before.entries()){if(e.value!==after[i].value)next=editDirect(next,['set_popularities',e.key],after[i].value);}
 const added=after.slice(before.length);if(added.length){const block=directNode(next,['set_popularities']);if(!block||block.close===null)throw Error('Missing plain popularity block');const nl=raw.includes('\r\n')?'\r\n':'\n';const insertion=nl+added.map(e=>'\t'+e.key+' = '+e.value).join(nl)+nl;next=next.slice(0,block.close)+insertion+next.slice(block.close);}
 if(popularityValue(next)!==value)throw Error('Unexpected popularity result');return next;
}
export function validElectionDate(value:string):boolean{
 const m=value.match(/^(?:"(\d{1,4})\.(\d{1,2})\.(\d{1,2})"|(\d{1,4})\.(\d{1,2})\.(\d{1,2}))$/);if(!m)return false;
 const y=Number(m[1]??m[4]),month=Number(m[2]??m[5]),day=Number(m[3]??m[6]);
 const leap=y%4===0&&(y%100!==0||y%400===0);return y>0&&month>=1&&month<=12&&day>=1&&day<=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31][month-1];
}
