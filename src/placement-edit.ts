import {parseScript,type ScriptNode} from './script-document.ts';
export const PLACEMENT_PATHS=['map/buildings.txt','map/unitstacks.txt','map/weatherpositions.txt','map/ambient_object.txt','map/cities.txt'] as const;
export type PlacementPath=typeof PLACEMENT_PATHS[number];
export type PlacementChange={path:PlacementPath;original:string;modified:string};
export type PlacementContext={width:number;height:number;states:ReadonlySet<number>;regions:ReadonlySet<number>;provinces:ReadonlySet<number>;land:ReadonlySet<number>;at:(x:number,y:number)=>number;stateOf:(id:number)=>number|null|undefined};
const number=(v:string)=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)&&Number.isFinite(Number(v));
const id=(v:string)=>/^\d+$/.test(v)&&Number.isSafeInteger(Number(v))?Number(v):NaN;
const key=(v:string)=>/^[A-Za-z0-9_.-]+$/.test(v);
export type PlacementRow={line:number;fields:string[];raw:string};
function lines(raw:string){return raw.replace(/^\ufeff/,'').match(/[^\r\n]*(?:\r\n|\r|\n|$)/g)?.filter(Boolean)??[];}
export function placementRows(raw:string):PlacementRow[]{return lines(raw).flatMap((s,i)=>{const body=s.split('#')[0].trim();return body?[{line:i+1,fields:body.split(';').map(v=>v.trim()),raw:body}]:[];});}
export function worldToPixel(x:number,z:number,w:number,h:number){if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>=w||z<0||z>=h)throw Error('Position outside map');return {x:Math.floor(x),y:h-1-Math.floor(z)};}
export function validatePlacementRow(path:PlacementPath,row:string,ctx:PlacementContext,original:string,existing?:PlacementRow){
 if(/[\r\n\0#]/.test(row))throw Error('Expected one native placement row');
 const f=row.split(';').map(v=>v.trim()),owner=id(f[0]),building=path===PLACEMENT_PATHS[0],unit=path===PLACEMENT_PATHS[1],weather=path===PLACEMENT_PATHS[2];
 if(!building&&!unit&&!weather||f.length!==(weather?5:7))throw Error('Invalid placement columns');
 const a=weather?1:2;if(!f.slice(a,a+3).every(number))throw Error('Invalid X/Y/Z');
 const p=worldToPixel(Number(f[a]),Number(f[a+2]),ctx.width,ctx.height),pid=ctx.at(p.x,p.y);
 if(building){
  if(!ctx.states.has(owner)||!key(f[1])||!placementRows(original).some(r=>r.fields[1]===f[1])||!number(f[5])||!Number.isSafeInteger(id(f[6]))||id(f[6])!==0&&!ctx.provinces.has(id(f[6])))throw Error('Invalid building state, type, rotation or reference');
  if(ctx.land.has(pid)){if(ctx.stateOf(pid)!==owner)throw Error('Building position outside its state');}
  else if(id(f[6])===0||!existing||existing.fields[0]!==f[0]||existing.fields[1]!==f[1]||existing.fields[6]!==f[6]||existing.fields[2]!==f[2]||existing.fields[4]!==f[4])throw Error('Offshore model positions require manual review');
 }else if(unit){
  if(!ctx.provinces.has(owner)||!Number.isSafeInteger(id(f[1]))||!number(f[5])||!number(f[6])||!placementRows(original).some(r=>r.fields[1]===f[1]))throw Error('Invalid unit stack province or slot');
  if(pid!==owner)throw Error('Unit marker outside its province');
 }else if(!ctx.regions.has(owner)||!['small','big'].includes(f[4]))throw Error('Invalid weather region or size');
}
export function patchPlacementRow(raw:string,line:number|null,value:string|null){
 const ls=lines(raw),nl=raw.includes('\r\n')?'\r\n':'\n',bom=raw.startsWith('\ufeff')?'\ufeff':'';
 if(value!==null&&(!value.trim()||/[\r\n\0#]/.test(value)))throw Error('Invalid row');
 if(line===null){if(value===null)return raw;if(ls.length&&!/[\r\n]$/.test(ls[ls.length-1]))ls[ls.length-1]+=nl;ls.push(value+nl);}
 else{
  const old=ls[line-1];if(!Number.isSafeInteger(line)||line<1||old===undefined||!old.split('#')[0].trim())throw Error('Invalid row number');
  const eol=old.match(/[\r\n]+$/)?.[0]??'',body=old.slice(0,old.length-eol.length),comment=body.includes('#')?body.slice(body.indexOf('#')):'';
  if(value===null){if(comment)ls[line-1]=comment+eol;else ls.splice(line-1,1);}else ls[line-1]=(body.match(/^\s*/)?.[0]??'')+value+(comment?' '+comment:'')+eol;
 }
 return bom+ls.join('');
}
function field(nodes:ScriptNode[],k:string){const a=nodes.filter(n=>n.key===k);if(a.length!==1||a[0].operator!=='=')throw Error('Missing or duplicate '+k);return a[0];}
function vector(raw:string,n:ScriptNode){if(!n.children||n.children.length!==3||n.children.some(c=>c.key!==null||c.children||!number(raw.slice(c.valueStart,c.valueEnd))))throw Error('Invalid 3D vector');return n.children.map(c=>raw.slice(c.valueStart,c.valueEnd));}
export type Ambient={group:number;index:number;type:string;name:string;position:string[];rotation:string[];node:ScriptNode;parent:ScriptNode};
export function ambientObjects(raw:string):Ambient[]{
 const out:Ambient[]=[];
 for(const [group,p] of parseScript(raw).entries()){if(p.key!=='type'||p.operator!=='='||!p.children)throw Error('Unsupported ambient root');const t=field(p.children,'type'),type=raw.slice(t.valueStart,t.valueEnd);if(!/^"[A-Za-z0-9_.-]+"$/.test(type))throw Error('Invalid ambient type');
 for(const [index,n] of p.children.filter(c=>c.key==='object').entries()){if(!n.children||n.operator!=='=')throw Error('Invalid ambient object');const name=field(n.children,'name');out.push({group,index,type,name:raw.slice(name.valueStart,name.valueEnd),position:vector(raw,field(n.children,'position')),rotation:vector(raw,field(n.children,'rotation')),node:n,parent:p});}}
 return out;
}
export function patchAmbient(raw:string,record:Ambient,position:string[],rotation:string[],mode:'move'|'copy'|'delete',ctx:PlacementContext){
 const current=ambientObjects(raw).find(r=>r.group===record.group&&r.index===record.index);if(!current)throw Error('Stale ambient object');
 if(/frame_border|ambient_wind/.test(current.type))throw Error('Protected frame or global wind object');
 if(mode==='delete')return raw.slice(0,current.node.start)+raw.slice(current.node.end);
 if(position.length!==3||rotation.length!==3||![...position,...rotation].every(number))throw Error('Invalid object vectors');
 worldToPixel(Number(position[0]),Number(position[2]),ctx.width,ctx.height);
 const spans=[...field(current.node.children!,'position').children!.map((n,i)=>({n,value:position[i]})),...field(current.node.children!,'rotation').children!.map((n,i)=>({n,value:rotation[i]}))].sort((a,b)=>b.n.valueStart-a.n.valueStart);
 let object=raw.slice(current.node.start,current.node.end);
 for(const {n,value} of spans)object=object.slice(0,n.valueStart-current.node.start)+value+object.slice(n.valueEnd-current.node.start);
 if(mode==='copy'){const nl=raw.includes('\r\n')?'\r\n':'\n';return raw.slice(0,current.parent.close!) + nl+'\t'+object+nl+raw.slice(current.parent.close!);}
 return raw.slice(0,current.node.start)+object+raw.slice(current.node.end);
}
export function cityGroups(raw:string){return parseScript(raw).filter(n=>n.key==='city_group').map(n=>{if(!n.children)throw Error('Invalid city group');const c=field(n.children,'color_index'),d=field(n.children,'density'),color=id(raw.slice(c.valueStart,c.valueEnd)),density=raw.slice(d.valueStart,d.valueEnd);if(color>255||!Number.isSafeInteger(color)||!number(density))throw Error('Invalid city density');return {color,density,node:d};});}
export function patchCityDensity(raw:string,index:number,value:string){const g=cityGroups(raw)[index];if(!g||!number(value)||Math.abs(Number(value))>1)throw Error('City density must be between -1 and 1');return raw.slice(0,g.node.valueStart)+value+raw.slice(g.node.valueEnd);}
