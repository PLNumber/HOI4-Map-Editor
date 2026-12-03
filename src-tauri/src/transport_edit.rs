//! Validate transport drafts against the pinned original geometry before export.
#[allow(dead_code)]
#[path="../examples/inspect_map.rs"]
mod loader;
use serde::Deserialize;
use std::{collections::{BTreeMap,HashMap,HashSet},fs,path::Path};
const PATHS:[&str;4]=["map/railways.txt","map/supply_nodes.txt","map/adjacencies.csv","map/adjacency_rules.txt"];
#[derive(Deserialize)]
pub struct TransportChange{path:String,original:String,modified:String}
fn read(root:&Path,path:&str,limit:u64)->Result<Vec<u8>,String>{
 let p=fs::canonicalize(root.join(path)).map_err(|e|e.to_string())?;
 if !p.starts_with(root)||!p.is_file()||fs::metadata(&p).map_err(|e|e.to_string())?.len()>limit{return Err("Invalid transport source path or size".into());}
 fs::read(p).map_err(|e|e.to_string())
}
fn text(root:&Path,path:&str)->Result<String,String>{String::from_utf8(read(root,path,16*1024*1024)?).map_err(|e|e.to_string())}
fn pair(a:u32,b:u32)->(u32,u32){(a.min(b),a.max(b))}
fn numbers(s:&str)->Result<Vec<u32>,String>{s.split_whitespace().map(|v|v.parse::<u32>().map_err(|_|"Invalid numeric transport row".to_string())).collect()}
fn rows(raw:&str)->Vec<&str>{raw.trim_start_matches('\u{feff}').lines().map(|s|s.split('#').next().unwrap_or("").trim()).filter(|s|!s.is_empty()).collect()}
fn csv_rows(raw:&str)->Result<Vec<&str>,String>{
 let mut out=Vec::new();let mut ended=false;let mut header=false;
 for line in raw.trim_start_matches('\u{feff}').lines(){
  let s=line.trim();if s.is_empty()||s.starts_with('#'){continue;}
  let f:Vec<_>=s.split(';').map(str::trim).collect();
  if f.first()==Some(&"From")&&f.get(1)==Some(&"To")&&!header&&!ended&&out.is_empty(){header=true;continue;}
  if f.first()==Some(&"-1")&&f.get(1)==Some(&"-1")&&!ended{ended=true;continue;}
  if ended{return Err("Data after adjacency terminator".into());}out.push(s);
 }
 if !ended||!header{return Err("Adjacency header and terminator required".into());}Ok(out)
}
fn additions<'a>(old:&[&str],new:&[&'a str])->Vec<&'a str>{
 let mut counts:HashMap<String,usize>=HashMap::new();for &r in old{*counts.entry(r.to_owned()).or_insert(0)+=1;}
 new.iter().copied().filter(|r|{if let Some(n)=counts.get_mut(*r){if *n>0{*n-=1;return false;}}true}).collect()
}
#[derive(Debug)]
struct Link<'a>{from:u32,to:u32,kind:&'a str,through:Option<u32>,coords:[i64;4],rule:&'a str}
fn link<'a>(row:&'a str,ids:&HashSet<u32>)->Result<Link<'a>,String>{
 let f:Vec<_>=row.split(';').map(str::trim).collect();
 if f.len()<9{return Err("Incomplete adjacency row".into());}
 let id=|v:&str|v.parse::<u32>().ok().filter(|n|ids.contains(n)).ok_or("Unknown adjacency province".to_string());
 let from=id(f[0])?;let to=id(f[1])?;let through=if f[3]=="-1"{None}else{Some(id(f[3])?)};
 let mut coords=[0;4];for(i,v)in f[4..8].iter().enumerate(){coords[i]=v.parse::<i64>().map_err(|_|"Invalid coordinate")?;if coords[i]< -1{return Err("Invalid coordinate".into());}}
 Ok(Link{from,to,kind:f[2],through,coords,rule:f[8]})
}
fn valid_key(s:&str)->bool{!s.is_empty()&&s.bytes().all(|c|c.is_ascii_alphanumeric()||matches!(c,b'_'|b'-'|b'.'))}
type RuleMap<'a>=BTreeMap<String,&'a str>;
// Token spans from the same native script scanner as province lifecycle.
// Unknown triggers remain uninterpreted, but top-level rules and direct reference fields are checked.
fn rules<'a>(raw:&'a str,ids:&HashSet<u32>,validate:bool)->Result<RuleMap<'a>,String>{
 let spans=crate::province_create::spans(raw)?;
 let tok=|i:usize|spans.get(i).map(|&(a,b)|&raw[a..b]);
 let mut i=0;let mut out=BTreeMap::new();
 while i<spans.len(){
  let start=i;
  if tok(i)!=Some("adjacency_rule")||tok(i+1)!=Some("=")||tok(i+2)!=Some("{"){return Err("Unsupported adjacency rule root".into());}
  i+=3;let mut depth=1usize;let mut name=None;let mut statuses=HashSet::new();let mut refs=HashSet::new();
  while i<spans.len()&&depth>0{
   let t=tok(i).unwrap();
   if depth==1&&tok(i+1)==Some("="){
    if t=="name"{let value=tok(i+2).and_then(|s|s.strip_prefix('"')).and_then(|s|s.strip_suffix('"')).filter(|s|valid_key(s)).ok_or("Invalid rule name")?;if name.replace(value.to_owned()).is_some(){return Err("Duplicate rule name field".into());}}
    if validate&&matches!(t,"contested"|"enemy"|"friend"|"neutral"){
     if !statuses.insert(t)||tok(i+2)!=Some("{"){return Err("Invalid passage status".into());}
     let mut j=i+3;let mut d=1usize;let mut flags=HashSet::new();
     while j<spans.len()&&d>0{
      let k=tok(j).unwrap();if d==1&&matches!(k,"army"|"navy"|"submarine"|"trade"){
       if !flags.insert(k)||tok(j+1)!=Some("=")||!matches!(tok(j+2),Some("yes"|"no")){return Err("Invalid passage flag".into());}
      }
      if k=="{"{d+=1;}else if k=="}"{d-=1;}j+=1;
     }
     if d!=0{return Err("Unclosed passage status".into());}
    }
    if validate&&matches!(t,"icon"|"required_provinces"){
     if !refs.insert(t){return Err("Duplicate rule reference".into());}
     let known=|s:&str|s.parse::<u32>().is_ok_and(|n|ids.contains(&n));
     if t=="icon"{if !tok(i+2).is_some_and(known){return Err("Invalid rule icon province".into());}}
     else{if tok(i+2)!=Some("{"){return Err("Invalid required province list".into());}let mut j=i+3;while let Some(v)=tok(j){if v=="}"{break;}if !known(v){return Err("Unknown required province".into());}j+=1;}if tok(j)!=Some("}"){return Err("Unclosed required province list".into());}}
    }
   }
   if t=="{"{depth+=1;}else if t=="}"{depth-=1;}i+=1;
  }
  if depth!=0||validate&&statuses.len()!=4{return Err("Incomplete adjacency rule".into());}
  let name=name.ok_or("Missing rule name")?;
  if out.insert(name,&raw[spans[start].0..spans[i-1].1]).is_some(){return Err("Duplicate adjacency rule".into());}
 }
 Ok(out)
}
fn rail(row:&str,ids:&HashSet<u32>)->Result<(u32,Vec<u32>),String>{
 let n=numbers(row)?;if n.len()<4||n[0]==0||n[1] as usize!=n.len()-2||n[2..].iter().any(|p|!ids.contains(p)){return Err("Invalid railway row".into());}Ok((n[0],n[2..].to_vec()))
}
fn supply(row:&str,ids:&HashSet<u32>)->Result<(u32,u32),String>{
 let n=numbers(row)?;if n.len()!=2||n[0]==0||!ids.contains(&n[1]){return Err("Invalid supply row".into());}Ok((n[0],n[1]))
}
pub(crate) fn prepare(root:&Path,changes:&[TransportChange])->Result<BTreeMap<String,String>,String>{
 if changes.is_empty(){return Ok(BTreeMap::new());}if changes.len()>PATHS.len(){return Err("Too many transport files".into());}
 let original:BTreeMap<String,String>=PATHS.iter().map(|&p|Ok((p.to_owned(),text(root,p)?))).collect::<Result<_,String>>()?;
 let mut current=original.clone();let mut changed=BTreeMap::new();let mut size=0usize;
 for c in changes{
  size=size.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if size>40*1024*1024||c.modified.len()>16*1024*1024||c.modified.contains('\0')||original.get(&c.path)!=Some(&c.original)||c.original==c.modified||changed.insert(c.path.clone(),c.modified.clone()).is_some(){return Err("Invalid, stale or duplicate transport draft".into());}
  current.insert(c.path.clone(),c.modified.clone());
 }
 let defs=loader::parse_definitions(&text(root,"map/definition.csv")?)?;
 let map=loader::decode_bmp(&read(root,"map/provinces.bmp",64*1024*1024)?,&defs)?;
 let ids:HashSet<_>=map.ids.iter().copied().filter(|&id|id!=0).collect();
 let land:HashSet<_>=defs.values().filter(|p|p.kind=="land"&&ids.contains(&p.id)).map(|p|p.id).collect();
 let water:HashSet<_>=defs.values().filter(|p|p.kind!="land"&&ids.contains(&p.id)).map(|p|p.id).collect();
 let mut edges=HashSet::new();
 for y in 0..map.height{for x in 0..map.width{let i=y*map.width+x;let a=map.ids[i];if x+1<map.width&&a!=map.ids[i+1]{edges.insert(pair(a,map.ids[i+1]));}if y+1<map.height&&a!=map.ids[i+map.width]{edges.insert(pair(a,map.ids[i+map.width]));}}}
 let old_csv=csv_rows(&original[PATHS[2]])?;let new_csv=csv_rows(&current[PATHS[2]])?;
 let old_rules=rules(&original[PATHS[3]],&ids,false)?;let new_rules=rules(&current[PATHS[3]],&ids,false)?;
 for(name,raw)in &new_rules{if old_rules.get(name)!=Some(raw){rules(raw,&ids,true)?;}}
 let links:Vec<_>=new_csv.iter().map(|r|link(r,&ids)).collect::<Result<_,_>>()?;
 let blocked:HashSet<_>=links.iter().filter(|r|r.kind=="impassable").map(|r|pair(r.from,r.to)).collect();
 let rail_rows=rows(&current[PATHS[0]]);let old_rail=rows(&original[PATHS[0]]);
 let rails:Vec<_>=rail_rows.iter().map(|r|rail(r,&ids)).collect::<Result<_,_>>()?;
 let mut levels:HashMap<_,HashSet<u32>>=HashMap::new();
 for(l,ps)in &rails{for w in ps.windows(2){levels.entry(pair(w[0],w[1])).or_default().insert(*l);}}
 for row in additions(&old_rail,&rail_rows){
  let (l,ps)=rail(row,&ids)?;
  if l>5||ps.len()>1000||ps.iter().copied().collect::<HashSet<_>>().len()!=ps.len()||ps.iter().any(|p|!land.contains(p)){return Err("Railway requires unique land IDs and level 1–5".into());}
  for w in ps.windows(2){let p=pair(w[0],w[1]);if !edges.contains(&p)||blocked.contains(&p)||levels.get(&p).is_some_and(|v|v.len()>1){return Err("Blocked, nonadjacent or conflicting railway edge".into());}}
 }
 let old_supply=rows(&original[PATHS[1]]);let supply_rows=rows(&current[PATHS[1]]);
 let nodes:Vec<_>=supply_rows.iter().map(|r|supply(r,&ids)).collect::<Result<_,_>>()?;
 for row in additions(&old_supply,&supply_rows){let(l,p)=supply(row,&ids)?;if l!=1||!land.contains(&p)||nodes.iter().filter(|(_,n)|*n==p).count()!=1{return Err("Invalid or duplicate supply node".into());}}
 for row in additions(&old_csv,&new_csv){
  let r=link(row,&ids)?;let p=pair(r.from,r.to);
  if row.split(';').count()<10||r.from==r.to||!matches!(r.kind,""|"sea"|"impassable")||r.through==Some(r.from)||r.through==Some(r.to)||links.iter().filter(|a|pair(a.from,a.to)==p).count()!=1{return Err("Invalid or duplicate special adjacency".into());}
  if r.kind=="sea"&&!r.through.is_some_and(|id|water.contains(&id)){return Err("Sea link requires water through province".into());}
  if r.kind=="impassable"&&(!land.contains(&r.from)||!land.contains(&r.to)||r.through.is_some()||!edges.contains(&p)||levels.contains_key(&p)){return Err("Invalid impassable edge or existing railway".into());}
  if r.coords[0]>=map.width as i64||r.coords[2]>=map.width as i64||r.coords[1]>=map.height as i64||r.coords[3]>=map.height as i64{return Err("Adjacency coordinate outside map".into());}
  if !r.rule.is_empty()&&!new_rules.contains_key(r.rule){return Err("Unknown adjacency rule".into());}
 }
 for r in &links{if !r.rule.is_empty()&&old_rules.contains_key(r.rule)&&!new_rules.contains_key(r.rule){return Err("Removed rule remains referenced".into());}}
 Ok(changed)
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn rows_and_delta(){
  assert_eq!(rows("\u{feff}1 2 # comment\r\n# test\n2 3\n"),vec!["1 2","2 3"]);
  assert_eq!(additions(&["a","a","b"],&["a","a","a","c"]),vec!["a","c"]);
  assert!(csv_rows("From;To;Type\n1;2;sea\n-1;-1;\n1;3;sea").is_err());
 }
 #[test]fn rule_identity_and_references(){
  let ids=HashSet::from([1,2]);
  let s="adjacency_rule={name=\"CANAL\" contested={army=no} enemy={army=no} friend={army=yes} neutral={army=yes} required_provinces={1 2} icon=1}";
  assert!(rules(s,&ids,true).unwrap().contains_key("CANAL"));
  assert!(rules(&s.replace("icon=1","icon=3"),&ids,true).is_err());
 }
}
