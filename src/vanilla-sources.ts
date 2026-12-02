export type SourceEntry={path:string;category:string;bytes:number;text:boolean};
export type Inventory={files:SourceEntry[];missing:string[];warnings:string[]};
export type Rail={level:number;provinces:number[];line:number};
export type Supply={level:number;province:number;line:number};
export type Parsed<T>={records:T[];issues:string[]};
function rows(raw:string){return raw.replace(/^\uFEFF/,'').split(/\r?\n/).map((s,i)=>({line:i+1,parts:s.split('#')[0].trim().split(/\s+/)})).filter(r=>r.parts[0]);}
function integer(s:string){return /^\d+$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):NaN;}
export function parseRailways(raw:string,ids:ReadonlySet<number>):Parsed<Rail>{
 const records:Rail[]=[],issues:string[]=[];
 for(const r of rows(raw)){const [level,count,...provinces]=r.parts.map(integer);if(!Number.isInteger(level)||level<1||!Number.isInteger(count)||count<2||count!==provinces.length||provinces.some(id=>!ids.has(id))){issues.push('Invalid railway line '+r.line);continue;}records.push({level,provinces,line:r.line});}
 return {records,issues};
}
export function parseSupply(raw:string,ids:ReadonlySet<number>):Parsed<Supply>{
 const records:Supply[]=[],issues:string[]=[];
 for(const r of rows(raw)){const [level,province]=r.parts.map(integer);if(r.parts.length!==2||!Number.isInteger(level)||level<1||!ids.has(province)){issues.push('Invalid supply line '+r.line);continue;}records.push({level,province,line:r.line});}
 return {records,issues};
}
export function names(raw:string):Map<string,string>{
 const out=new Map<string,string>(),duplicates=new Set<string>();
 for(const line of raw.split(/\r?\n/)){const m=line.match(/^\s*([A-Za-z0-9_.-]+):(?:\d+)?\s*"((?:\\.|[^"\\])*)"\s*(?:#.*)?$/);if(!m)continue;
  if(!/^(STATE_\d+|STRATEGICREGION_\d+|VICTORY_POINTS_\d+)$/.test(m[1]))continue;
  if(out.has(m[1])&&out.get(m[1])!==m[2])duplicates.add(m[1]);else out.set(m[1],m[2].replace(/\\"/g,'"'));
 }
 for(const key of duplicates)out.delete(key);return out;
}
export type Definition={key:string;path:string;raw:string};
// Extract named top-level blocks or children of a named wrapper. Ignore all inner script syntax.
export function definitions(raw:string,path:string,wrapper?:string):Definition[]{
 const tokens=[...raw.matchAll(/#[^\r\n]*|"(?:\\.|[^"\\])*"|[{}=]|[^\s#{}="]+/g)].filter(m=>!m[0].startsWith('#'));
 const out:Definition[]=[];let depth=0,inside=false,wrapperDepth=0;
 for(let i=0;i<tokens.length;i++){
  const t=tokens[i][0];if(t==='{'){depth++;continue;}if(t==='}'){depth--;if(depth<0)throw Error('Unbalanced block: '+path);if(inside&&depth<wrapperDepth)inside=false;continue;}
  if(tokens[i+1]?.[0]!=='='||tokens[i+2]?.[0]!=='{')continue;
  if(wrapper&&depth===0&&t===wrapper){inside=true;wrapperDepth=1;continue;}
  if(wrapper?(!inside||depth!==wrapperDepth):depth!==0)continue;
  let end=i+3,n=1;while(end<tokens.length&&n){if(tokens[end][0]==='{')n++;else if(tokens[end][0]==='}')n--;end++;}
  if(n)throw Error('Unclosed definition: '+path);
  const last=tokens[end-1];out.push({key:t,path,raw:raw.slice(tokens[i].index!,last.index!+last[0].length)});i=end-1;
 }
 if(depth!==0)throw Error('Unbalanced source: '+path);return out;
}
export function catalogSpec(path:string):string|null|undefined{
 if(!path.endsWith('.txt'))return undefined;
 if(path.startsWith('common/buildings/'))return 'buildings';
 if(path.startsWith('common/resources/'))return 'resources';
 if(path.startsWith('common/state_category/'))return 'state_categories';
 if(path.startsWith('common/terrain/'))return 'categories';
 if(path.startsWith('common/strategic_locations/'))return null;
 return undefined;
}
export function railIndex(records:Rail[]):Map<number,Rail[]>{
 const out=new Map<number,Rail[]>();for(const r of records)for(const id of new Set(r.provinces)){const list=out.get(id)||[];list.push(r);out.set(id,list);}return out;
}

export type Adjacency={from:number;to:number;type:string;through:number|null;coordinates:[number,number,number,number];rule:string;comment:string;line:number};
export function parseAdjacencies(raw:string,ids:ReadonlySet<number>):Parsed<Adjacency>{
 const records:Adjacency[]=[],issues:string[]=[];
 for(const [i,line] of raw.replace(/^\uFEFF/,'').split(/\r?\n/).entries()){
  const text=line.trim();if(!text||text.startsWith('#')||text.startsWith('From;To;'))continue;
  const a=text.split(';').map(v=>v.trim());if(a[0]==='-1'&&a[1]==='-1')break;
  const signed=(s:string)=>/^-?\d+$/.test(s)&&Number.isSafeInteger(Number(s))?Number(s):NaN;
  const from=signed(a[0]),to=signed(a[1]),through=signed(a[3]),coords=a.slice(4,8).map(signed);
  if(a.length<9||!ids.has(from)||!ids.has(to)||(through!==-1&&!ids.has(through))||coords.length!==4||coords.some(v=>!Number.isInteger(v)||v< -1)){issues.push('Invalid adjacency line '+(i+1));continue;}
  records.push({from,to,type:a[2],through:through===-1?null:through,coordinates:coords as Adjacency['coordinates'],rule:a[8],comment:a.slice(9).join(';'),line:i+1});
 }
 return {records,issues};
}
