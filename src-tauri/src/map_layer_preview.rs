//! Explicit hypothetical vanilla -> one loose mod comparison, never launcher resolution.
use std::path::Path;
use crate::physical_sources::{inventory,read_map_file,read_text,PhysicalEntry};
fn masks(raw:&str)->Result<Vec<String>,String>{
 let spans=crate::province_create::spans(raw)?;
 let t:Vec<_>=spans.iter().map(|&(a,b)|&raw[a..b]).collect();
 let mut i=0;let mut masks=Vec::new();
 while i<t.len(){
  let key=t[i];i+=1;if matches!(key,"{"|"}"|"=")||t.get(i)!=Some(&"="){return Err("Unsupported descriptor assignment".into());}i+=1;
  let value=*t.get(i).ok_or("Missing descriptor value")?;i+=1;
  if key=="archive"{return Err("Archive contents unresolved".into());}
  if value=="{"{
   if key=="replace_path"{return Err("Expected literal replace_path".into());}
   let start=i;let mut depth=1usize;while depth>0{match *t.get(i).ok_or("Unclosed descriptor block")?{"{"=>depth+=1,"}"=>depth-=1,_=>{}}i+=1;}
   if key=="dependencies"&&i!=start+1{return Err("Declared mod dependencies unresolved".into());}
  }else{
   if matches!(value,"="|"}")||key=="dependencies"{return Err("Unsupported descriptor value".into());}
   if key=="replace_path"{
    let path=value.strip_prefix('"').and_then(|s|s.strip_suffix('"')).unwrap_or(value);
    if path.is_empty()||path.contains(['\\',':','"'])||path.split('/').any(|s|s.is_empty()||s=="."||s==".."||s.ends_with(['.',' '])||s.chars().any(char::is_control)){return Err("Unsupported replace_path".into());}
    masks.push(path.to_ascii_lowercase());
   }
  }
 }
 Ok(masks)
}
fn candidate(v:&[PhysicalEntry],m:&[PhysicalEntry],masks:&[String],name:&str)->Result<bool,String>{
 let path=format!("map/{name}");let key=path.to_ascii_lowercase();
 let matches=|entries:&[PhysicalEntry]|->Result<bool,String>{
  let rows:Vec<_>=entries.iter().filter(|f|f.path.eq_ignore_ascii_case(&path)).collect();
  if rows.len()>1||rows.first().is_some_and(|r|r.path!=path){return Err(format!("Ambiguous source: {path}"));}
  Ok(!rows.is_empty())
 };
 let vanilla=matches(v)?;let modification=matches(m)?;
 if modification{return Ok(true);}
 if masks.iter().any(|p|key.starts_with(&format!("{p}/"))){return Err(format!("Masked by replace_path: {path}"));}
 if vanilla{return Ok(false);}
 Err(format!("Missing physical map source: {path}"))
}
pub(crate) fn preview(vanilla:&Path,mod_root:&Path)->Result<Vec<u8>,String>{
 if vanilla==mod_root{return Err("Choose a separate mod root".into());}
 let v=inventory(vanilla)?;let m=inventory(mod_root)?;
 if !v.warnings.is_empty()||!m.warnings.is_empty(){return Err("Incomplete physical inventories; hypothetical preview blocked".into());}
 let declarations:Vec<_>=m.files.iter().filter(|f|f.path.eq_ignore_ascii_case("descriptor.mod")).collect();
 if declarations.len()!=1||declarations[0].path!="descriptor.mod"{return Err("Missing or ambiguous physical descriptor.mod".into());}
 let raw=read_text(mod_root,"descriptor.mod")?;let masks=masks(&raw)?;
 crate::reference_map::preview_from_reader(|name,limit|{
  let use_mod=candidate(&v.files,&m.files,&masks,name)?;
  let (root,layer)=if use_mod{(mod_root,"mod")}else{(vanilla,"vanilla")};
  Ok((read_map_file(root,name,limit)?,layer.to_owned()))
 })
}
#[cfg(test)]
mod tests{
 use super::*;
 fn entry(path:&str)->PhysicalEntry{PhysicalEntry{path:path.into(),bytes:1,text:true}}
 #[test]fn explicit_map_masks_and_candidate_provenance(){
  let v=vec![entry("map/default.map"),entry("map/provinces.bmp")];let m=vec![entry("map/default.map")];
  let mask=masks("name=\"Example\" replace_path=\"map\" tags={\"Map\"}").unwrap();
  assert!(candidate(&v,&m,&mask,"default.map").unwrap());
  assert!(candidate(&v,&m,&mask,"provinces.bmp").is_err());
  assert!(!candidate(&v,&m,&[],"provinces.bmp").unwrap());
  assert!(candidate(&v,&[entry("map/Default.map")],&[],"default.map").is_err());
 }
 #[test]fn unresolved_descriptor_blocked(){
  for raw in ["dependencies={\"Parent\"}","archive=\"mod.zip\"","replace_path=\"../map\"","name={","replace_path={map}"]{assert!(masks(raw).is_err(),"{raw}");}
  assert!(masks("dependencies={} # archive=ignored\nname=example").is_ok());
 }
}
