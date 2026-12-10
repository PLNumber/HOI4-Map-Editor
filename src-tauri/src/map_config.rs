//! Literal default.map declarations, not engine loading/overlay semantics.
use std::{collections::BTreeMap,fs,io::Read,path::{Path,PathBuf}};
const MAX_CONFIG:u64=1024*1024;
// These paths are still used by the existing native editors and exporters.
const FIXED:[(&str,&str);12]=[("definitions","definition.csv"),("provinces","provinces.bmp"),("positions","positions.txt"),("terrain","terrain.bmp"),("rivers","rivers.bmp"),("heightmap","heightmap.bmp"),("tree_definition","trees.bmp"),("continent","continent.txt"),("adjacency_rules","adjacency_rules.txt"),("adjacencies","adjacencies.csv"),("ambient_object","ambient_object.txt"),("seasons","seasons.txt")];
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn filename(raw:&str)->Result<String,String>{
 let s=if let Some(s)=raw.strip_prefix('"'){s.strip_suffix('"').ok_or("Unclosed filename")?}else{raw};
 if s.is_empty()||s=="."||s==".."||s.ends_with(['.',' '])||!s.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'-'|b'.')){return Err("Unsupported map filename".into());}
 Ok(s.to_owned())
}
pub(crate) fn parse(raw:&str)->Result<BTreeMap<String,String>,String>{
 let spans=crate::province_create::spans(raw)?;
 let t:Vec<_>=spans.iter().map(|&(a,b)|&raw[a..b]).collect();
 let mut out=BTreeMap::new();let mut i=0;
 while i<t.len(){
  let key=t[i];i+=1;
  if matches!(key,"{"|"}"|"=")||t.get(i)!=Some(&"="){return Err("Expected top-level map assignment".into());}
  i+=1;let value=*t.get(i).ok_or("Missing map assignment value")?;i+=1;
  if value=="{"{
   if FIXED.iter().any(|(k,_)|*k==key)||key=="climate"{return Err(format!("Expected literal filename for {key}"));}
   let mut depth=1usize;
   while depth>0{match *t.get(i).ok_or("Unclosed map block")?{"{"=>depth+=1,"}"=>depth-=1,_=>{}}i+=1;}
  }else{
   if matches!(value,"="|"}"){return Err("Invalid map assignment value".into());}
   if FIXED.iter().any(|(k,_)|*k==key)||key=="climate"{
    let name=filename(value).map_err(|e|format!("{key}: {e}"))?;
    if out.insert(key.to_owned(),name).is_some(){return Err(format!("Ambiguous map assignment: {key}"));}
   }
  }
 }
 Ok(out)
}
pub(crate) fn read(root:&Path)->Result<Option<BTreeMap<String,String>>,String>{
 let root=fs::canonicalize(root).map_err(err)?;let file=root.join("map/default.map");
 match fs::symlink_metadata(&file){Err(e) if e.kind()==std::io::ErrorKind::NotFound=>return Ok(None),Err(e)=>return Err(err(e)),Ok(m) if !m.is_file()||m.file_type().is_symlink()=>return Err("Unsafe default.map".into()),_=>{}}
 let path=fs::canonicalize(&file).map_err(err)?;if !path.starts_with(&root){return Err("default.map escapes selected root".into());}
 let mut raw=Vec::new();fs::File::open(path).map_err(err)?.take(MAX_CONFIG+1).read_to_end(&mut raw).map_err(err)?;
 if raw.len() as u64>MAX_CONFIG{return Err("default.map exceeds 1 MiB".into());}
 Ok(Some(parse(&String::from_utf8(raw).map_err(err)?)?))
}
pub(crate) fn validate_fixed(root:&Path)->Result<(),String>{
 if let Some(config)=read(root)?{
  for (key,expected) in FIXED{if let Some(actual)=config.get(key){if actual!=expected{return Err(format!("Custom map path {key}={actual} requires read-only map source inspection; native editing still expects {expected}"));}}}
 }
 Ok(())
}
// Only declared files physically present in this root are fingerprint inputs.
// Absence does not imply fallback or engine precedence.
pub(crate) fn declared_files(root:&Path)->Result<Vec<PathBuf>,String>{
 let mut out=Vec::new();if let Some(config)=read(root)?{for name in config.values(){let p=root.join("map").join(name);match fs::symlink_metadata(&p){Ok(m) if m.is_file()&&!m.file_type().is_symlink()=>out.push(p),Ok(_)=>return Err("Unsupported declared map file".into()),Err(e) if e.kind()==std::io::ErrorKind::NotFound=>{},Err(e)=>return Err(err(e))}}}Ok(out)
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn declarations_preserve_custom_paths_and_ignore_nested_and_comments(){
  let raw="\u{feff}terrain = \"terrain_custom.bmp\"\r\n# climate = \"ignored.txt\"\r\ntree={3 4 nested={terrain=\"wrong.bmp\"}}\r\ncontinent=continent.txt";
  let p=parse(raw).unwrap();assert_eq!(p.len(),2);assert_eq!(p["terrain"],"terrain_custom.bmp");assert_eq!(p["continent"],"continent.txt");
  for raw in ["terrain=a.bmp terrain=b.bmp","terrain=\"../x.bmp\"","terrain={a}","tree={1","terrain=\"C:\\\\x.bmp\""]{assert!(parse(raw).is_err(),"{raw}");}
 }
}
