import {parseScript} from './script-document.ts';
// Read only explicit unique numeric sprite fields; never guess a missing frame.
export function countryTraitFrames(raws:readonly string[]):Map<string,number>{
 const frames=new Map<string,number>(),seen=new Set<string>(),ambiguous=new Set<string>();
 for(const raw of raws){try{
  for(const root of parseScript(raw)){if(root.key!=='leader_traits'||root.operator!=='='||!root.children)continue;
   for(const trait of root.children){if(!trait.key||trait.operator!=='='||!trait.children)continue;const key=trait.key.toLowerCase();if(seen.has(key)){ambiguous.add(key);continue;}seen.add(key);
    const slots=trait.children.filter(c=>c.key==='sprite');if(slots.length!==1||slots[0].operator!=='='||slots[0].children)continue;
    const value=raw.slice(slots[0].valueStart,slots[0].valueEnd);if(/^[1-9]\d*$/.test(value)&&Number(value)<=18)frames.set(key,Number(value));
   }
  }
 }catch{/* this file has no safely readable frame metadata */}}
 for(const key of ambiguous)frames.delete(key);return frames;
}
