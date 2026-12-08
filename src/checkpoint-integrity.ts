import {gfxDraftFromPayload} from './gfx-draft.ts';
import {contentDraftFromPayload} from './content-draft.ts';
import {checkpointSummary} from './checkpoint-preview.ts';
// Compare JSON values independently of object key order. Domain arrays represent
// sets of draft records, while arrays inside a record retain semantic ordering.
function canonical(value:unknown):string{
 if(value===null||typeof value!=='object')return JSON.stringify(value);
 if(Array.isArray(value))return '['+value.map(canonical).join(',')+']';
 const row=value as Record<string,unknown>;
 return '{'+Object.keys(row).sort().map(k=>JSON.stringify(k)+':'+canonical(row[k])).join(',')+'}';
}
export function verifyCheckpointRoundTrip(expectedRaw:string,actualRaw:string):void{
 checkpointSummary(expectedRaw);checkpointSummary(actualRaw);
 if(!!gfxDraftFromPayload(expectedRaw)!==!!gfxDraftFromPayload(actualRaw))throw Error('Restored checkpoint differs: gfxEdits');
 if(!!contentDraftFromPayload(expectedRaw)!==!!contentDraftFromPayload(actualRaw))throw Error('Restored checkpoint differs: contentEdits');
 const expected=JSON.parse(expectedRaw) as Record<string,unknown>,actual=JSON.parse(actualRaw) as Record<string,unknown>;
 if(Object.keys(expected).sort().join('\0')!==Object.keys(actual).sort().join('\0'))throw Error('Restored checkpoint fields differ');
 for(const [key,value] of Object.entries(expected)){
  const restored=actual[key];
  if(Array.isArray(value)&&Array.isArray(restored)){
   if(value.length!==restored.length)throw Error('Restored checkpoint record count differs: '+key);
   const a=value.map(canonical).sort(),b=restored.map(canonical).sort();
   if(a.some((v,i)=>v!==b[i]))throw Error('Restored checkpoint differs: '+key);
  }else if(canonical(value)!==canonical(restored))throw Error('Restored checkpoint differs: '+key);
 }
}
