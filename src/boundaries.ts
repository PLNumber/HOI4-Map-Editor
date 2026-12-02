// Classify each shared interface independently of the map's fill mode.
export type BorderLayer = 'province' | 'state' | 'country' | 'region' | 'coast' | 'water' | 'impassable';
export type BorderProvince = {kind:'land'|'sea'|'lake';state:number|null;region:number};
export type BorderState = {base_owner:string|null;impassable:string|null};
export function classifyBorder(a:BorderProvince|undefined,b:BorderProvince,states:Record<string,BorderState>):BorderLayer[]{
 const result:BorderLayer[]=[];
 const sa=a&&a.state!==null?states[String(a.state)]:undefined;
 const sb=b.state!==null?states[String(b.state)]:undefined;
 const differentState=(a?.state??null)!==b.state;
 if(!a)result.push(b.kind==='land'?'coast':'water');
 else if(a.kind==='land'&&b.kind==='land'){
  result.push('province');
  if(differentState)result.push('state');
  if((sa?.base_owner??null)!==(sb?.base_owner??null))result.push('country');
 }else if(a.kind==='land'||b.kind==='land')result.push('coast');
 else result.push('water');
 if(a&&a.region!==b.region)result.push('region');
 // State impassability is not a special adjacency override or diplomatic restriction.
 // Keep the perimeter of each impassable state, including adjacent distinct impassable states.
 if(differentState&&(sa?.impassable==='yes'||sb?.impassable==='yes'))result.push('impassable');
 return result;
}
