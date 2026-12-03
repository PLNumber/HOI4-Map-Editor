import {directNode} from './script-document.ts';
export type ProvinceProperties={terrain:string;continent:string};
export type DefinitionProvince=ProvinceProperties&{id:number;kind:string};
export type DefinitionChange={id:number;original:ProvinceProperties;modified:ProvinceProperties};
const terrainKey=(s:string)=>/^[A-Za-z_][A-Za-z0-9_.-]*$/.test(s);
const continentId=(s:string)=>/^[1-9]\d{0,9}$/.test(s)&&Number(s)<=2147483647;
export function provincePropertyCatalog(provinces:readonly DefinitionProvince[]){
 const land=provinces.filter(p=>p.kind==='land');
 return {terrains:[...new Set(land.map(p=>p.terrain).filter(terrainKey))].sort(),continents:[...new Set(land.map(p=>p.continent).filter(continentId))].sort((a,b)=>Number(a)-Number(b))};
}
export function continentNames(raw:string):Map<string,string>{
 const node=directNode(raw,['continents']);
 if(!node?.children||raw[node.valueStart]!=='{')throw Error('Expected continents list');
 const result=new Map<string,string>(),seen=new Set<string>();
 for(const [i,n] of node.children.entries()){
  const name=raw.slice(n.valueStart,n.valueEnd);
  if(n.key!==null||n.children||!terrainKey(name)||seen.has(name))throw Error('Ambiguous continent definition');
  seen.add(name);result.set(String(i+1),name);
 }
 return result;
}
export function validateProvinceProperties(p:DefinitionProvince,value:ProvinceProperties,catalog:ReturnType<typeof provincePropertyCatalog>):ProvinceProperties{
 if(p.kind!=='land'||!Number.isSafeInteger(p.id)||p.id<=0)throw Error('Select a land province');
 if(value.terrain!==p.terrain&&!catalog.terrains.includes(value.terrain))throw Error('Terrain is not an observed land terrain');
 if(value.continent!==p.continent&&!catalog.continents.includes(value.continent))throw Error('Continent is not an observed land continent');
 return {...value};
}
export function changedDefinitions(original:ReadonlyMap<number,ProvinceProperties>,current:ReadonlyMap<number,ProvinceProperties>):DefinitionChange[]{
 const out:DefinitionChange[]=[];
 for(const [id,value] of current){const before=original.get(id);if(!before)throw Error('Unknown province definition');if(before.terrain!==value.terrain||before.continent!==value.continent)out.push({id,original:before,modified:value});}
 return out.sort((a,b)=>a.id-b.id);
}
