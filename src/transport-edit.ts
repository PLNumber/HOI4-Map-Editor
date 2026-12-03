import {parseScript,type ScriptNode} from './script-document.ts';
import {parseRailways,parseSupply,parseAdjacencies} from './vanilla-sources.ts';
export const TRANSPORT_PATHS=['map/railways.txt','map/supply_nodes.txt','map/adjacencies.csv','map/adjacency_rules.txt'] as const;
export type TransportPath=typeof TRANSPORT_PATHS[number];
export type TransportChange={path:TransportPath;original:string;modified:string};
export type TransportContext={ids:ReadonlySet<number>;land:ReadonlySet<number>;water:ReadonlySet<number>;neighbors:(a:number,b:number)=>boolean;width:number;height:number};
const int=(s:string)=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):NaN;
const pair=(a:number,b:number)=>Math.min(a,b)+':'+Math.max(a,b);
function lineRecords(raw:string){
 const bom=raw.startsWith('\ufeff')?'\ufeff':'',body=raw.slice(bom.length);
 const lines=body.match(/[^\r\n]*(?:\r\n|\n|\r|$)/g)?.filter(Boolean)??[];
 return {bom,lines,nl:body.includes('\r\n')?'\r\n':'\n'};
}
export function patchTransportRow(raw:string,path:TransportPath,line:number|null,value:string|null){
 if(path===TRANSPORT_PATHS[3]||value!==null&&(!value.trim()||/[\r\n\0]/.test(value)))throw Error('Invalid transport row');
 const {bom,lines,nl}=lineRecords(raw),csv=path===TRANSPORT_PATHS[2];
 const content=(s:string)=>s.replace(/[\r\n]+$/,'');
 const sentinel=lines.findIndex(s=>/^\s*-1\s*;\s*-1(?:;|$)/.test(content(s)));
 if(csv&&sentinel<0)throw Error('Missing adjacency terminator');
 if(line===null){
  if(value===null)return raw;
  if(csv){lines.splice(sentinel,0,value+nl);}
  else{if(lines.length&&!/[\r\n]$/.test(lines[lines.length-1]))lines[lines.length-1]+=nl;lines.push(value+nl);}
 }else{
  const index=line-1,s=lines[index];if(!Number.isSafeInteger(line)||line<1||s===undefined||!content(s).trim()||content(s).trim().startsWith('#')||csv&&(index>=sentinel||/^\s*From;To;/.test(s)))throw Error('Invalid source row');
  const text=content(s),suffix=s.slice(text.length),comment=csv?'':text.includes('#')?text.slice(text.indexOf('#')):'';
  if(value===null){if(comment)lines[index]=comment+suffix;else lines.splice(index,1);}
  else{const prefix=text.match(/^\s*/)?.[0]??'';lines[index]=prefix+value.trim()+(comment?' '+comment:'')+suffix;}
 }
 return bom+lines.join('');
}
function one(nodes:readonly ScriptNode[],key:string){const a=nodes.filter(n=>n.key===key);if(a.length!==1||a[0].operator!=='=')throw Error('Missing or duplicate '+key);return a[0];}
function scalar(raw:string,n:ScriptNode){if(n.children)throw Error('Expected scalar');return raw.slice(n.valueStart,n.valueEnd);}
export type Rule={name:string;raw:string;start:number;end:number};
export function transportRules(raw:string,ids:ReadonlySet<number>):Rule[]{
 const roots=parseScript(raw),out:Rule[]=[],names=new Set<string>();
 for(const root of roots){
  if(root.key!=='adjacency_rule'||root.operator!=='='||!root.children||raw[root.valueStart]!=='{')throw Error('Unsupported adjacency rule root');
  const body=root.children,name=scalar(raw,one(body,'name')).match(/^"([A-Za-z0-9_.-]+)"$/)?.[1];
  if(!name||names.has(name))throw Error('Invalid or duplicate adjacency rule name');names.add(name);
  for(const status of ['contested','enemy','friend','neutral']){
   const n=one(body,status);if(!n.children||raw[n.valueStart]!=='{')throw Error('Invalid passage block: '+status);
   for(const kind of ['army','navy','submarine','trade']){
    const matches=n.children.filter(c=>c.key===kind);if(matches.length>1||matches.length===1&&(matches[0].operator!=='='||!['yes','no'].includes(scalar(raw,matches[0]))))throw Error('Invalid passage flag '+kind);
   }
  }
  for(const key of ['required_provinces','icon']){
   const matches=body.filter(n=>n.key===key);if(!matches.length)continue;if(matches.length!==1||matches[0].operator!=='=')throw Error('Ambiguous '+key);
   const n=matches[0],values=key==='icon'?[scalar(raw,n)]:(n.children??[]).map(c=>{if(c.key!==null)throw Error('Invalid required province');return scalar(raw,c);});
   if(key!=='icon'&&!n.children||values.some(v=>!ids.has(int(v))))throw Error('Invalid rule province reference');
  }
  out.push({name,raw:raw.slice(root.start,root.end),start:root.start,end:root.end});
 }
 return out;
}
export function patchTransportRule(raw:string,name:string|null,value:string|null,ids:ReadonlySet<number>){
 const rules=transportRules(raw,ids),old=name===null?undefined:rules.find(r=>r.name===name);
 if(name!==null&&!old)throw Error('Rule no longer exists');
 if(value!==null){const parsed=transportRules(value,ids);if(parsed.length!==1||old&&parsed[0].name!==old.name)throw Error('Enter one rule; renaming existing rule is not supported');}
 const nl=raw.includes('\r\n')?'\r\n':'\n',normalized=value?.replace(/\r?\n/g,nl);
 const next=old?raw.slice(0,old.start)+(normalized??'')+raw.slice(old.end):value===null?raw:raw+(raw.endsWith('\n')?'':nl)+normalized+nl;
 transportRules(next,ids);return next;
}
export function validateTransportRow(path:TransportPath,value:string,ctx:TransportContext,files:ReadonlyMap<TransportPath,string>,ignoreLine:number|null){
 const {ids,land,water,neighbors,width,height}=ctx;
 const adjacency=files.get(TRANSPORT_PATHS[2]);if(adjacency===undefined)throw Error('Adjacency source is required');
 const links=parseAdjacencies(adjacency,ids).records,blocked=new Set(links.filter(r=>r.type==='impassable').map(r=>pair(r.from,r.to)));
 if(path===TRANSPORT_PATHS[0]){
  const parsed=parseRailways(value,ids);if(parsed.issues.length||parsed.records.length!==1)throw Error('Railway: level count province IDs');
  const r=parsed.records[0];if(r.level>5||r.provinces.length>1000||new Set(r.provinces).size!==r.provinces.length||r.provinces.some(id=>!land.has(id)))throw Error('Railway requires unique land IDs and level 1–5');
  const existing=parseRailways(files.get(path)??'',ids).records.filter(r=>r.line!==ignoreLine),occupied=new Map<string,Set<number>>();
  for(const e of existing)for(let i=1;i<e.provinces.length;i++){const k=pair(e.provinces[i-1],e.provinces[i]),levels=occupied.get(k)??new Set();levels.add(e.level);occupied.set(k,levels);}
  for(let i=1;i<r.provinces.length;i++){const a=r.provinces[i-1],b=r.provinces[i],k=pair(a,b);if(!neighbors(a,b)||blocked.has(k))throw Error('Railway requires an unblocked shared edge: '+k);const levels=occupied.get(k);if(levels&&[...levels].some(l=>l!==r.level))throw Error('Conflicting railway level: '+k);}
 }else if(path===TRANSPORT_PATHS[1]){
  const parsed=parseSupply(value,ids);if(parsed.issues.length||parsed.records.length!==1||parsed.records[0].level!==1||!land.has(parsed.records[0].province))throw Error('Supply node requires level 1 and a land province');
  if(parseSupply(files.get(path)??'',ids).records.some(r=>r.line!==ignoreLine&&r.province===parsed.records[0].province))throw Error('Supply node already exists');
 }else if(path===TRANSPORT_PATHS[2]){
  const p=parseAdjacencies(value,ids);if(p.issues.length||p.records.length!==1||value.split(';').length<10)throw Error('Invalid adjacency row');
  const r=p.records[0];if(r.from===r.to||!['','sea','impassable'].includes(r.type))throw Error('Unsupported adjacency type');
  if(r.type==='impassable'&&(!land.has(r.from)||!land.has(r.to)||r.through!==null||!neighbors(r.from,r.to)))throw Error('Impassable adjacency requires shared land edge and no through province');
  if(r.type==='sea'&&(r.through===null||!water.has(r.through)))throw Error('Sea adjacency requires water through province');
  if(r.through===r.from||r.through===r.to)throw Error('Through province equals endpoint');
  const [x,y,z,w]=r.coordinates;if(x>=width||z>=width||y>=height||w>=height)throw Error('Adjacency coordinate outside map');
  if(links.some(e=>e.line!==ignoreLine&&pair(e.from,e.to)===pair(r.from,r.to)))throw Error('Adjacency pair already exists');
  if(r.rule&&!transportRules(files.get(TRANSPORT_PATHS[3])??'',ids).some(rule=>rule.name===r.rule))throw Error('Unknown adjacency rule');
  if(r.type==='impassable'&&parseRailways(files.get(TRANSPORT_PATHS[0])??'',ids).records.some(e=>e.provinces.some((id,i)=>i>0&&pair(id,e.provinces[i-1])===pair(r.from,r.to))))throw Error('Remove railway across this edge before blocking it');
 }else throw Error('Use the rule editor');
}
export function validateRuleRemoval(files:ReadonlyMap<TransportPath,string>,next:string,ids:ReadonlySet<number>){
 const names=new Set(transportRules(next,ids).map(r=>r.name));
 const previous=new Set(transportRules(files.get(TRANSPORT_PATHS[3])??'',ids).map(r=>r.name));
 for(const r of parseAdjacencies(files.get(TRANSPORT_PATHS[2])??'',ids).records)if(r.rule&&previous.has(r.rule)&&!names.has(r.rule))throw Error('Rule still referenced: '+r.rule);
}
