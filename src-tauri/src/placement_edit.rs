//! Validate placement drafts against the original map and membership.
#[allow(dead_code)]
#[path="../examples/inspect_map.rs"]
mod loader;
use serde::Deserialize;
use std::{collections::{BTreeMap,HashMap,HashSet},fs,path::Path};
const PATHS:[&str;5]=["map/buildings.txt","map/unitstacks.txt","map/weatherpositions.txt","map/ambient_object.txt","map/cities.txt"];
#[derive(Deserialize)]
pub struct PlacementChange{path:String,original:String,modified:String}
fn read(root:&Path,path:&Path,limit:u64)->Result<Vec<u8>,String>{
 let p=fs::canonicalize(path).map_err(|e|e.to_string())?;
 if !p.starts_with(root)||!p.is_file()||fs::metadata(&p).map_err(|e|e.to_string())?.len()>limit{return Err("Invalid placement source".into());}
 fs::read(p).map_err(|e|e.to_string())
}
fn text(root:&Path,path:&Path)->Result<String,String>{String::from_utf8(read(root,path,16*1024*1024)?).map_err(|e|e.to_string())}
fn memberships(root:&Path,dir:&str,block:&str)->Result<(HashSet<u32>,HashMap<u32,u32>),String>{
 let folder=fs::canonicalize(root.join(dir)).map_err(|e|e.to_string())?;
 if !folder.starts_with(root){return Err("Invalid membership folder".into());}
 let mut ids=HashSet::new();let mut owner=HashMap::new();
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let p=entry.map_err(|e|e.to_string())?.path();
  if !p.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
  let (id,members)=crate::vanilla_loader::export_membership(&text(root,&p)?,block)?;
  if !ids.insert(id){return Err("Duplicate membership ID".into());}
  for n in members{if owner.insert(n,id).is_some(){return Err("Duplicate member".into());}}
 }
 Ok((ids,owner))
}
fn rows(raw:&str)->Vec<&str>{raw.trim_start_matches('\u{feff}').lines().map(|s|s.split('#').next().unwrap_or("").trim()).filter(|s|!s.is_empty()).collect()}
fn fields(row:&str)->Vec<&str>{row.split(';').map(str::trim).collect()}
fn decimal(s:&str)->Result<f64,String>{let n=s.parse::<f64>().map_err(|_|"Invalid decimal")?;if s.len()>64||!n.is_finite()||s.bytes().any(|b|!b.is_ascii_digit()&&!matches!(b,b'+'|b'-'|b'.')){return Err("Invalid decimal".into());}Ok(n)}
fn id(s:&str)->Result<u32,String>{s.parse::<u32>().map_err(|_|"Invalid reference ID".into())}
fn pixel(map:&loader::Map,x:f64,z:f64)->Result<u32,String>{
 if !x.is_finite()||!z.is_finite()||x<0.||z<0.||x>=map.width as f64||z>=map.height as f64{return Err("Position outside map".into());}
 Ok(map.ids[(map.height-1-z.floor() as usize)*map.width+x.floor() as usize])
}
fn changed_rows<'a>(old:&[&str],new:&[&'a str])->Vec<&'a str>{
 let mut counts:HashMap<String,usize>=HashMap::new();for &r in old{*counts.entry(r.to_owned()).or_default()+=1;}
 new.iter().copied().filter(|r|{if let Some(n)=counts.get_mut(*r){if *n>0{*n-=1;return false;}}true}).collect()
}
struct Context<'a>{map:&'a loader::Map,ids:HashSet<u32>,land:HashSet<u32>,states:HashSet<u32>,regions:HashSet<u32>,state_of:HashMap<u32,u32>}
fn validate_rows(path:&str,old:&str,new:&str,c:&Context<'_>)->Result<(),String>{
 let before=rows(old);let after=rows(new);if after.is_empty(){return Err("Cannot empty placement source".into());}
 let templates:Vec<_>=before.iter().map(|r|fields(r)).collect();
 for row in changed_rows(&before,&after){
  let f=fields(row);let weather=path==PATHS[2];let building=path==PATHS[0];let a=if weather{1}else{2};
  if f.len()!=if weather{5}else{7}{return Err("Invalid placement columns".into());}
  let owner=id(f[0])?;let p=pixel(c.map,decimal(f[a])?,decimal(f[a+2])?)?;decimal(f[a+1])?;
  if building{
   let target=id(f[6])?;decimal(f[5])?;
   if !c.states.contains(&owner)||!templates.iter().any(|t|t.len()==7&&t[1]==f[1])||target!=0&&!c.ids.contains(&target){return Err("Invalid building state/type/reference".into());}
   if c.land.contains(&p){if c.state_of.get(&p)!=Some(&owner){return Err("Building outside its state".into());}}
   else if target==0||!templates.iter().any(|t|t.len()==7&&[0,1,2,4,6].iter().all(|&i|t[i]==f[i])){return Err("Offshore placement requires manual review".into());}
  }else if weather{
   if !c.regions.contains(&owner)||!matches!(f[4],"small"|"big"){return Err("Invalid weather placement".into());}
  }else{
   id(f[1])?;decimal(f[5])?;decimal(f[6])?;
   if !c.ids.contains(&owner)||p!=owner||!templates.iter().any(|t|t.len()==7&&t[1]==f[1]){return Err("Invalid unit position or slot".into());}
  }
 }
 Ok(())
}
fn tokens(raw:&str)->Result<Vec<&str>,String>{Ok(crate::province_create::spans(raw)?.into_iter().map(|(a,b)|&raw[a..b]).collect())}
fn close(t:&[&str],start:usize)->Result<usize,String>{
 if t.get(start)!=Some(&"{"){return Err("Expected script block".into());}
 let mut depth=0usize;
 for (i,&v) in t.iter().enumerate().skip(start){if v=="{"{depth+=1;}else if v=="}"{depth-=1;if depth==0{return Ok(i);}}}
 Err("Unclosed placement block".into())
}
// Return direct assignment value spans (end exclusive). Restrict to plain scalar/block syntax.
fn assignments(t:&[&str],start:usize,end:usize)->Result<Vec<(usize,usize,usize)>,String>{
 let mut out=vec![];let mut i=start;
 while i<end{
  if i+2>=end||t[i+1]!="="||matches!(t[i],"{"|"}"|"="){return Err("Unsupported placement assignment".into());}
  let a=i+2;let z=if t[a]=="{"{close(t,a)?+1}else{if matches!(t[a],"}"|"="){return Err("Invalid placement value".into());}a+1};
  if z>end{return Err("Placement assignment outside block".into());}out.push((i,a,z));i=z;
 }Ok(out)
}
#[derive(PartialEq,Eq)]
struct Object{shape:Vec<String>,values:Vec<String>}
fn object(t:&[&str])->Result<Object,String>{
 let mut shape:Vec<_>=t.iter().map(|s|s.to_string()).collect();let mut values=vec![];
 for field in ["position","rotation"]{
  let matches:Vec<_>=assignments(t,1,t.len()-1)?.into_iter().filter(|(k,_,_)|t[*k]==field).collect();
  if matches.len()!=1{return Err("Missing or duplicate object vector".into());}let(_,a,z)=matches[0];
  if z-a!=5||t[a]!="{"||t[z-1]!="}"{return Err("Invalid object vector".into());}
  for i in a+1..z-1{decimal(t[i])?;values.push(t[i].to_owned());shape[i]="#VECTOR#".into();}
 }
 Ok(Object{shape,values})
}
struct Group{header:Vec<String>,objects:Vec<Object>,protected:bool}
fn groups(raw:&str)->Result<Vec<Group>,String>{
 let t=tokens(raw)?;let mut out=vec![];
 for(k,a,z)in assignments(&t,0,t.len())?{
  if t[k]!="type"||t[a]!="{"{return Err("Unsupported ambient root".into());}
  let mut header=vec![];let mut objects=vec![];let mut protected=false;
  for(j,b,e)in assignments(&t,a+1,z-1)?{
   if t[j]=="object"{objects.push(object(&t[b..e])?);}
   else{if t[j]=="type"&&(t[b].contains("frame_border")||t[b].contains("ambient_wind")){protected=true;}header.extend(t[j..e].iter().map(|s|s.to_string()));}
  }
  out.push(Group{header,objects,protected});
 }Ok(out)
}
fn validate_ambient(old:&str,new:&str,map:&loader::Map)->Result<(),String>{
 let a=groups(old)?;let b=groups(new)?;if a.len()!=b.len(){return Err("Ambient groups changed".into());}
 for(x,y)in a.iter().zip(&b){
  if x.header!=y.header||x.protected!=y.protected||x.protected&&x.objects!=y.objects{return Err("Protected ambient group changed".into());}
  if y.objects.len()>x.objects.len().saturating_add(10000){return Err("Too many ambient objects".into());}
  for obj in &y.objects{if x.objects.iter().any(|o|o==obj){continue;}if !x.objects.iter().any(|o|o.shape==obj.shape){return Err("Unknown ambient model/template".into());}pixel(map,decimal(&obj.values[0])?,decimal(&obj.values[2])?)?;}
 }Ok(())
}
fn city_shape(raw:&str)->Result<(Vec<String>,Vec<String>),String>{
 let t=tokens(raw)?;let mut shape:Vec<_>=t.iter().map(|s|s.to_string()).collect();let mut values=vec![];
 for(k,a,z)in assignments(&t,0,t.len())?{if t[k]!="city_group"{continue;}if t[a]!="{"{return Err("Invalid city group".into());}
  let ds:Vec<_>=assignments(&t,a+1,z-1)?.into_iter().filter(|(i,_,_)|t[*i]=="density").collect();
  if ds.len()!=1{return Err("Missing city density".into());}let(_,b,e)=ds[0];if e-b!=1{return Err("Invalid city density".into());}decimal(t[b])?;values.push(t[b].to_owned());shape[b]="#DENSITY#".into();
 }Ok((shape,values))
}
fn validate_city(old:&str,new:&str)->Result<(),String>{let(a,av)=city_shape(old)?;let(b,bv)=city_shape(new)?;if a!=b||av.len()!=bv.len(){return Err("Only city density may change".into());}
 for(x,y)in av.iter().zip(&bv){if x!=y&&decimal(y)?.abs()>1.{return Err("City density outside editor bounds".into());}}Ok(())}
pub(crate) fn prepare(root:&Path,changes:&[PlacementChange])->Result<BTreeMap<String,String>,String>{
 if changes.is_empty(){return Ok(BTreeMap::new());}
 if changes.len()>PATHS.len(){return Err("Too many placement files".into());}
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let defs=loader::parse_definitions(&text(&root,&root.join("map/definition.csv"))?)?;
 let map=loader::decode_bmp(&read(&root,&root.join("map/provinces.bmp"),64*1024*1024)?,&defs)?;
 let (states,state_of)=memberships(&root,"history/states","state")?;let(regions,_)=memberships(&root,"map/strategicregions","strategic_region")?;
 let c=Context{map:&map,ids:defs.values().filter(|p|p.id!=0).map(|p|p.id).collect(),land:defs.values().filter(|p|p.kind=="land"&&p.id!=0).map(|p|p.id).collect(),states,regions,state_of};
 let mut out=BTreeMap::new();let mut total=0usize;
 for change in changes{
  total=total.saturating_add(change.original.len()).saturating_add(change.modified.len());
  if !PATHS.contains(&change.path.as_str())||total>40*1024*1024||change.modified.len()>16*1024*1024||change.modified.contains('\0')||change.original==change.modified||out.contains_key(&change.path){return Err("Invalid placement draft".into());}
  let original=text(&root,&root.join(&change.path))?;if original!=change.original{return Err("Stale placement source".into());}
  match change.path.as_str(){"map/ambient_object.txt"=>validate_ambient(&original,&change.modified,&map)?,"map/cities.txt"=>validate_city(&original,&change.modified)?,path=>validate_rows(path,&original,&change.modified,&c)?}
  out.insert(change.path.clone(),change.modified.clone());
 }Ok(out)
}
#[cfg(test)]mod tests{
 use super::*;
 #[test]fn coords(){let map=loader::Map{width:2,height:2,ids:vec![1,2,3,4]};assert_eq!(pixel(&map,0.5,0.5).unwrap(),3);assert!(pixel(&map,2.,0.).is_err());}
 #[test]fn city_only(){let a="city_group={color_index=1 density=0.2 building={distance=1 mesh={\"house\"}}}";assert!(validate_city(a,&a.replace("0.2","0.5")).is_ok());assert!(validate_city(a,&a.replace("house","new")).is_err());}
 #[test]fn ambient_template(){let map=loader::Map{width:10,height:10,ids:vec![1;100]};let a="type={type=\"water\" object={name=\"x\" position={1 2 3} rotation={0 0 0}}}";assert!(validate_ambient(a,&a.replace("1 2 3","2 2 3"),&map).is_ok());assert!(validate_ambient(a,&a.replace("name=\"x\"","name=\"y\""),&map).is_err());}
}
