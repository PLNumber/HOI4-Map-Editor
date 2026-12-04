// Typed identities from the original source and active session drafts.
// An identity is namespaced by domain; no silent shadowing or case collision.
export type ContentDomain='country'|'ideology'|'ideology_type'|'character'|'state'|'province'|'technology'|'idea'|'equipment'|'resource'|'event'|'focus'|'decision'|'asset'|'localisation';
export type ContentIdentity={domain:ContentDomain;id:string;origin:'source'|'draft';label?:string;path?:string};
export class ContentRegistry{
 private records=new Map<ContentDomain,Map<string,Readonly<ContentIdentity>>>();
 constructor(entries:readonly ContentIdentity[]){
  for(const entry of entries){if(!entry.id||entry.id!==entry.id.trim()||/[\u0000-\u001f]/.test(entry.id))throw Error('Invalid content identity');
   let domain=this.records.get(entry.domain);if(!domain){domain=new Map();this.records.set(entry.domain,domain);}
   const key=entry.id.toLowerCase();if(domain.has(key))throw Error('Duplicate content identity: '+entry.domain+':'+entry.id);domain.set(key,Object.freeze({...entry}));
  }
 }
 resolve(domain:ContentDomain,id:string):Readonly<ContentIdentity>|undefined{const found=this.records.get(domain)?.get(id.toLowerCase());return found?.id===id?found:undefined;}
 list(domain:ContentDomain):readonly Readonly<ContentIdentity>[]{return [...(this.records.get(domain)?.values()??[])].sort((a,b)=>a.id.localeCompare(b.id));}
 ids(domain:ContentDomain):string[]{return this.list(domain).map(x=>x.id);}
}
export function countryRegistry(source:readonly string[],drafts:readonly {tag:string;name:string}[]):ContentRegistry{
 return new ContentRegistry([...source.map(id=>({domain:'country' as const,id,origin:'source' as const})),...drafts.map(d=>({domain:'country' as const,id:d.tag,origin:'draft' as const,label:d.name}))]);
}
const politicalKeys=new Set(['owner','controller','add_core_of','add_claim_by','remove_core_of','remove_claim_by']);
export function dependentStateIds(tag:string,states:readonly {id:number;history:readonly {key:string;value:string}[]}[]):number[]{
 return states.filter(s=>s.history.some(f=>politicalKeys.has(f.key)&&f.value===tag)).map(s=>s.id).sort((a,b)=>a-b);
}
