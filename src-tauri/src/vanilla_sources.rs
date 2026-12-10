//! Read-only source inventory and lazy access. Original data never leaves local disk.
use serde::Serialize;
use std::{fs,io::Read,path::{Path,PathBuf}};
const ROOTS:&[(&str,&str)]=&[
 ("map","Map"),("history/states","State history"),("history/countries","Country history"),
 ("common/buildings","Buildings"),("common/resources","Resources"),("common/state_category","State categories"),
 ("common/terrain","Terrain"),("common/strategic_locations","Strategic locations"),
 ("common/countries","Country definitions"),("common/country_tags","Country tags"),
 ("common/bookmarks","Bookmarks"),("common/ideologies","Ideologies"),("common/technologies","Technologies"),("common/ideas","Ideas"),("common/idea_tags","Idea slots"),("common/characters","Characters"),("common/national_focus","National focuses"),("common/continuous_focus","Continuous focuses"),("common/scientist_traits","Scientist traits"),("common/special_projects/specialization","Scientist specializations"),("common/country_leader","Country leader traits"),("common/unit_leader","Unit leader traits"),("history/units","Unit history"),("localisation","Localisation")];
const MAX_TEXT:u64=16*1024*1024;
#[derive(Serialize)]
pub struct Source {path:String,category:String,bytes:u64,text:bool}
#[derive(Serialize)]
pub struct Inventory {files:Vec<Source>,missing:Vec<String>,warnings:Vec<String>}
fn allowed(path:&str)->bool{ROOTS.iter().any(|(p,_)|path.strip_prefix(p).is_some_and(|s|s.starts_with('/')))}
fn text_file(path:&Path)->bool{path.extension().and_then(|s|s.to_str()).is_some_and(|s|matches!(s.to_ascii_lowercase().as_str(),"txt"|"csv"|"map"|"yml"|"yaml"|"json"|"gfx"|"asset"|"md"|"lua"))}
fn walk(root:&Path,dir:&Path,category:&str,out:&mut Inventory)->Result<(),String>{
 let entries=fs::read_dir(dir).map_err(|e|format!("{}: {e}",dir.display()))?;
 for entry in entries{
  let e=entry.map_err(|e|e.to_string())?;let p=e.path();let ty=e.file_type().map_err(|e|e.to_string())?;
  if ty.is_symlink(){out.warnings.push(format!("Skipped symbolic link: {}",p.display()));continue;}
  if ty.is_dir(){walk(root,&p,category,out)?;}
  else if ty.is_file(){
   let rel=p.strip_prefix(root).map_err(|e|e.to_string())?.to_string_lossy().replace('\\',"/");
   let bytes=e.metadata().map_err(|e|e.to_string())?.len();
   out.files.push(Source{path:rel,category:category.into(),bytes,text:text_file(&p)});
   if out.files.len()>50000{return Err("Source inventory exceeds 50000 files".into());}
  }
 }
 Ok(())
}
fn inventory(root:&Path)->Result<Inventory,String>{
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let mut out=Inventory{files:vec![],missing:vec![],warnings:vec![]};
 for (relative,category) in ROOTS{
  let dir=root.join(relative);
  if !dir.is_dir(){out.missing.push(relative.to_string());continue;}
  let canonical=fs::canonicalize(&dir).map_err(|e|e.to_string())?;
  if !canonical.starts_with(&root){out.warnings.push(format!("Skipped external directory: {relative}"));continue;}
  walk(&root,&dir,category,&mut out)?;
 }
 out.files.sort_by(|a,b|a.path.cmp(&b.path));Ok(out)
}
fn safe_text(root:&Path,path:&str)->Result<String,String>{
 if !allowed(path)||path.contains(['\\',':','\0'])||path.split('/').any(|s|s.is_empty()||s=="."||s==".."){return Err("Invalid source path".into());}
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let p=fs::canonicalize(root.join(path)).map_err(|e|e.to_string())?;
 if !p.starts_with(&root)||!text_file(&p)||!p.is_file(){return Err("Not an allowed text source".into());}
 let f=fs::File::open(p).map_err(|e|e.to_string())?;
 let mut bytes=vec![];f.take(MAX_TEXT+1).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
 if bytes.len() as u64>MAX_TEXT{return Err("Text exceeds 16 MiB preview limit".into());}
 String::from_utf8(bytes).map_err(|_|"Source is not valid UTF-8; raw bytes preserved locally".into())
}
fn root()->Result<PathBuf,String>{crate::vanilla_loader::source_root()}
#[tauri::command]
pub async fn list_vanilla_sources()->Result<Inventory,String>{
 tauri::async_runtime::spawn_blocking(||inventory(&root()?)).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn read_vanilla_source(path:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||safe_text(&root()?,&path)).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn scope(){assert!(allowed("map/railways.txt"));assert!(allowed("history/states/1-test.txt"));assert!(allowed("history/units/test.txt"));assert!(allowed("common/characters/test.txt"));assert!(allowed("common/continuous_focus/generic.txt"));assert!(!allowed("common/continuous_focusx/generic.txt"));assert!(allowed("common/country_leader/test.txt"));assert!(allowed("common/unit_leader/test.txt"));assert!(allowed("common/technologies/test.txt"));assert!(allowed("common/ideas/test.txt"));assert!(allowed("common/idea_tags/test.txt"));assert!(allowed("common/ideologies/test.txt"));assert!(!allowed("history/unitsx/test.txt"));assert!(!allowed("mapx/file.txt"));}
 #[test]fn local_read(){let root=std::env::temp_dir().join(format!("hoi4-inventory-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("map")).unwrap();fs::write(root.join("map/a.txt"),"1 2").unwrap();fs::write(root.join("map/a.bmp"),[0u8;4]).unwrap();let result=inventory(&root).unwrap();assert_eq!(result.files.len(),2);assert_eq!(safe_text(&root,"map/a.txt").unwrap(),"1 2");assert!(safe_text(&root,"map/a.bmp").is_err());assert!(safe_text(&root,"map/../a.txt").is_err());fs::remove_dir_all(root).unwrap();}
}
