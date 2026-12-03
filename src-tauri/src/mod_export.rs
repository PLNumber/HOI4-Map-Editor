//! Export only modified existing state files to a fresh local mod package.
use serde::Deserialize;
use std::{collections::HashSet,fs,io::Write,path::{Path,PathBuf},time::{SystemTime,UNIX_EPOCH}};
#[derive(Deserialize)]
pub struct StateChange { source:String, original:String, modified:String }
fn filename(source:&str)->Result<&str,String>{
 let name=source.strip_prefix("history/states/").ok_or("Only existing state files may be exported")?;
 if name.is_empty()||!name.ends_with(".txt")||name.contains(['/', '\\', ':','\0'])||name.chars().any(char::is_control)||name=="."||name==".." {return Err("Invalid state filename".into());}
 Ok(name)
}
fn create_file(path:&Path,bytes:&[u8])->Result<(),String>{
 let mut f=fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|e|e.to_string())?;
 f.write_all(bytes).and_then(|_|f.sync_all()).map_err(|e|e.to_string())
}
fn export(data:&Path,source:&Path,changes:Vec<StateChange>)->Result<String,String>{
 if changes.is_empty()||changes.len()>5000{return Err("No changes or too many changed states".into());}
 let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
 let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
 let states=fs::canonicalize(source.join("history/states")).map_err(|e|format!("Original state folder required: {e}"))?;
 if !states.starts_with(&source){return Err("State folder outside game source".into());}
 let mut names=HashSet::new();let mut total=0usize;
 for c in &changes{
  let name=filename(&c.source)?;
  if !names.insert(name.to_lowercase()){return Err("Duplicate export file".into());}
  total=total.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if total>40*1024*1024{return Err("Export request too large".into());}
  if c.original==c.modified||c.modified.is_empty(){return Err("Unchanged or empty state file".into());}
  let p=fs::canonicalize(states.join(name)).map_err(|e|format!("Missing original {name}: {e}"))?;
  if p.parent()!=Some(states.as_path())||!p.is_file(){return Err("Invalid original state path".into());}
  if fs::read(&p).map_err(|e|e.to_string())?!=c.original.as_bytes(){return Err(format!("Original source differs from loaded bundle: {name}. Reimport before exporting."));}
 }
 let dir=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
 let slug=format!("hoi4_map_edit_{}_{stamp}",std::process::id());
 let package=dir.join(&slug);fs::create_dir(&package).map_err(|e|e.to_string())?;
 let result=(||{
  let mod_dir=package.join(&slug);
  fs::create_dir_all(mod_dir.join("history/states")).map_err(|e|e.to_string())?;
  for c in &changes{create_file(&mod_dir.join("history/states").join(filename(&c.source)?),c.modified.as_bytes())?;}
  let descriptor=format!("name=\"HOI4 Map Edit {stamp}\"\ntags={{\n\t\"Map\"\n}}\n");
  create_file(&mod_dir.join("descriptor.mod"),descriptor.as_bytes())?;
  create_file(&package.join(format!("{slug}.mod")),format!("{descriptor}path=\"mod/{slug}\"\n").as_bytes())?;
  Ok(package.to_string_lossy().into_owned())
 })();
 if result.is_err(){let _=fs::remove_dir_all(&package);}
 result
}
#[tauri::command]
pub async fn export_state_changes(changes:Vec<StateChange>)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(||{let (data,source)=crate::vanilla_loader::export_roots()?;export(&data,&source,changes)})
 .await.map_err(|e|format!("Export task failed: {e}"))?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn paths(){assert_eq!(filename("history/states/1-Test.txt").unwrap(),"1-Test.txt");for p in ["../x.txt","history/states/../x.txt","history/states/a\\b.txt","history/states/C:x.txt"]{assert!(filename(p).is_err());}}
 #[test]fn export_preserves_original_and_rejects_stale(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-export-test-{}-{stamp}",std::process::id()));
  let game=root.join("game");let data=root.join("app");fs::create_dir_all(&data).unwrap();let source=game.join("history/states/1-Test.txt");fs::create_dir_all(source.parent().unwrap()).unwrap();fs::write(&source,"state={id=1 manpower=10}").unwrap();
  let change=|original:&str|StateChange{source:"history/states/1-Test.txt".into(),original:original.into(),modified:"state={id=1 manpower=20}".into()};
  assert!(export(&data,&game,vec![change("stale")]).is_err());let p=PathBuf::from(export(&data,&game,vec![change("state={id=1 manpower=10}")]).unwrap());
  let slug=p.file_name().unwrap().to_str().unwrap();assert_eq!(fs::read_to_string(p.join(slug).join("history/states/1-Test.txt")).unwrap(),"state={id=1 manpower=20}");
  assert_eq!(fs::read_to_string(&source).unwrap(),"state={id=1 manpower=10}");assert!(p.join(format!("{slug}.mod")).is_file());fs::remove_dir_all(root).unwrap();
 }
}
