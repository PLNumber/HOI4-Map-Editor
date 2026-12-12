import {worldToPixel} from './placement-edit.ts';
import type {Grid} from './spatial-audit.ts';
import type {SplitRect} from './province-create.ts';

export type ImpactPlacementKind='buildings'|'unitstacks';
export type ImpactPlacement={line:number;direct:boolean;point:{x:number;y:number}|null};
export type PlacementImpactScan={rows:ImpactPlacement[];invalid:number;outside:number;scanned:number};
const numeric=(s:string)=>/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&Number.isFinite(Number(s));
const integer=(s:string)=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s));
// Use the existing editor's geometric projection, not inferred engine placement semantics.
// Buildings column 1 is a STATE, column 7 a raw reference. Unitstacks column 1 is a province.
// Do not treat equal state IDs or coordinate numbers as province references.
export function scanPlacementImpact(raw:string,kind:ImpactPlacementKind,source:number,grid:Grid):PlacementImpactScan{
 const result:PlacementImpactScan={rows:[],invalid:0,outside:0,scanned:0};
 const lines=raw.replace(/^\ufeff/,'').split(/\r\n|\n|\r/);
 for(let i=0;i<lines.length;i++){
  const body=lines[i].split('#',1)[0].trim();if(!body)continue;
  result.scanned++;const f=body.split(';').map(s=>s.trim());
  const building=kind==='buildings';
  if(f.length!==7||!integer(f[0])||Number(f[0])===0||!(building?/^[A-Za-z0-9_.-]+$/.test(f[1]):integer(f[1]))||!f.slice(2,6).every(numeric)||!(building?integer(f[6]):numeric(f[6]))){result.invalid++;continue;}
  const direct=Number(f[building?6:0])===source;
  let point:ImpactPlacement['point']=null;
  try{const p=worldToPixel(Number(f[2]),Number(f[4]),grid.width,grid.height);if(grid.ids[p.y*grid.width+p.x]===source)point=p;}catch{result.outside++;}
  if(direct||point)result.rows.push({line:i+1,direct,point});
 }
 return result;
}
export function placementImpactCounts(scan:PlacementImpactScan,rect:SplitRect|null,whole=false){
 let direct=0,coordinates=0,overlap=0;const candidateLines:number[]=[];
 for(const row of scan.rows){
  const p=row.point,hit=!!p&&(whole||!!rect&&p.x>=rect.x&&p.x<rect.x+rect.width&&p.y>=rect.y&&p.y<rect.y+rect.height);
  if(row.direct)direct++;if(hit)coordinates++;if(row.direct&&hit)overlap++;
  if((row.direct||hit)&&candidateLines.length<12)candidateLines.push(row.line);
 }
 return {direct,coordinates,overlap,candidateLines};
}
