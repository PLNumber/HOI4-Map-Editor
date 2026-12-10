//! Read-only physical inventory; no game loader or descriptor semantics.
use serde::Serialize;
use std::{fs,io::Read,path::{Path,PathBuf},sync::Mutex};
use tauri_plugin_dialog::DialogExt;
const MAX_ENTRIES:usize=200_000;
const MAX_TEXT:u64=16*1024*1024;
static SELECTED:Mutex<Option<(u64,PathBuf)>>=Mutex::new(None);
static NEXT_ID:std::sync::atomic::AtomicU64=std::sync::atomic::AtomicU64::new(1);
#[derive(Serialize)]
pub struct PhysicalEntry{pub(crate) path:String,pub(crate) bytes:u64,pub(crate) text:bool}
#[derive(Serialize)]
pub struct PhysicalInventory{root:String,pub(crate) files:Vec<PhysicalEntry>,pub(crate) warnings:Vec<String>}
#[derive(Serialize)]
pub struct SelectedInventory{selection_id:u64,inventory:PhysicalInventory}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn linked(meta:&fs::Metadata)->bool{
 if meta.file_type().is_symlink(){return true;}
 #[cfg(windows)]
 {use std::os::windows::fs::MetadataExt;if meta.file_attributes()&0x400!=0{return true;}}
 false
}
fn text_file(path:&Path)->bool{
 path.extension().and_then(|v|v.to_str()).is_some_and(|v|matches!(v.to_ascii_lowercase().as_str(),"txt"|"csv"|"map"|"yml"|"yaml"|"json"|"gfx"|"gui"|"asset"|"md"|"lua"|"mod"|"dlc"|"ini"|"shader"|"fxh"|"info"|"fnt"|"sfx"))
}
fn valid_relative(path:&str)->bool{
 !path.is_empty()&&!path.contains(['\\',':','\0'])&&path.split('/').all(|s|!s.is_empty()&&s!="."&&s!=".."&&!s.ends_with(['.',' '])&&!s.chars().any(char::is_control))
}
pub(crate) fn inventory(root:&Path)->Result<PhysicalInventory,String>{
 let root=fs::canonicalize(root).map_err(err)?;
 if !root.is_dir(){return Err("Selected root is not a directory".into());}
 let mut result=PhysicalInventory{root:root.to_string_lossy().into_owned(),files:vec![],warnings:vec![]};
 let mut stack=vec![root.clone()];let mut visited=0usize;
 while let Some(dir)=stack.pop(){
  let real=fs::canonicalize(&dir).map_err(err)?;
  if !real.starts_with(&root){return Err("Directory escapes selected root".into());}
  for entry in fs::read_dir(&real).map_err(err)?{
   let entry=entry.map_err(err)?;visited+=1;
   if visited>MAX_ENTRIES{return Err("Physical inventory exceeds 200000 entries".into());}
   let p=entry.path();let meta=fs::symlink_metadata(&p).map_err(err)?;
   let Some(rel)=p.strip_prefix(&root).ok().and_then(|p|p.to_str()).map(|s|s.replace('\\',"/")) else{result.warnings.push("Skipped non-UTF-8 path".into());continue;};
   if !valid_relative(&rel)||linked(&meta){result.warnings.push(format!("Skipped linked or unsupported path: {rel}"));continue;}
   if meta.is_dir(){stack.push(p);}
   else if meta.is_file(){result.files.push(PhysicalEntry{path:rel,bytes:meta.len(),text:text_file(&p)});}
   else{result.warnings.push(format!("Skipped nonregular entry: {rel}"));}
  }
 }
 result.files.sort_by(|a,b|a.path.cmp(&b.path));
 Ok(result)
}
pub(crate) fn read_text(root:&Path,path:&str)->Result<String,String>{
 if !valid_relative(path){return Err("Invalid physical source path".into());}
 let root=fs::canonicalize(root).map_err(err)?;
 let mut p=root.clone();
 for part in path.split('/'){
  p.push(part);
  if linked(&fs::symlink_metadata(&p).map_err(err)?){return Err("Linked source path is unsupported".into());}
 }
 let p=fs::canonicalize(p).map_err(err)?;
 if !p.starts_with(&root)||!p.is_file()||!text_file(&p){return Err("Not an allowed text source".into());}
 let mut bytes=vec![];fs::File::open(p).map_err(err)?.take(MAX_TEXT+1).read_to_end(&mut bytes).map_err(err)?;
 if bytes.len() as u64>MAX_TEXT{return Err("Text exceeds 16 MiB preview limit".into());}
 String::from_utf8(bytes).map_err(|_|"Source is not UTF-8; original bytes retained".into())
}
// Strict direct file lookup for the selected physical map. No case folding or
// inherited default path; rejects aliases, junctions and non-regular files.
pub(crate) fn read_map_file(root:&Path,name:&str,limit:u64)->Result<Vec<u8>,String>{
 if !valid_relative(name)||name.contains('/')||!name.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'.'|b'_'|b'-')){return Err("Unsupported map filename".into());}
 let root=fs::canonicalize(root).map_err(err)?;let dir=root.join("map");
 let meta=fs::symlink_metadata(&dir).map_err(err)?;if linked(&meta)||!meta.is_dir(){return Err("Unsafe map directory".into());}
 let dir=fs::canonicalize(&dir).map_err(err)?;if !dir.starts_with(&root){return Err("Map directory escapes root".into());}
 let mut candidates=vec![];for e in fs::read_dir(&dir).map_err(err)?{let e=e.map_err(err)?;if e.file_name().to_str().is_some_and(|s|s.eq_ignore_ascii_case(name)){candidates.push(e);}}
 if candidates.len()!=1||candidates[0].file_name().to_str()!=Some(name){return Err(format!("Missing or ambiguous physical map file: {name}"));}
 let path=candidates[0].path();let meta=fs::symlink_metadata(&path).map_err(err)?;
 if linked(&meta)||!meta.is_file()||meta.len()>limit{return Err("Unsafe or oversized map file".into());}
 let path=fs::canonicalize(path).map_err(err)?;if !path.starts_with(&dir){return Err("Map file escapes root".into());}
 let mut bytes=vec![];fs::File::open(path).map_err(err)?.take(limit+1).read_to_end(&mut bytes).map_err(err)?;
 if bytes.len() as u64>limit{return Err("Map file exceeds byte limit".into());}Ok(bytes)
}
#[tauri::command]
pub async fn preview_physical_map(selection_id:Option<u64>)->Result<tauri::ipc::Response,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let bytes=if let Some(id)=selection_id{
   let selected=SELECTED.lock().map_err(err)?;let Some((current,root))=selected.as_ref() else{return Err("No selected mod folder".into());};
   if *current!=id{return Err("Stale mod selection".into());}
   crate::reference_map::preview_bytes(root)?
  }else{crate::reference_map::preview_bytes(&crate::vanilla_loader::source_root()?)?};
  Ok(tauri::ipc::Response::new(bytes))
 }).await.map_err(err)?
}
#[tauri::command]
pub async fn preview_compared_map(selection_id:u64)->Result<tauri::ipc::Response,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let selected=SELECTED.lock().map_err(err)?;
  let Some((id,root))=selected.as_ref() else{return Err("No selected mod folder".into());};
  if *id!=selection_id{return Err("Stale mod selection".into());}
  crate::map_layer_preview::preview(&crate::vanilla_loader::source_root()?,root).map(tauri::ipc::Response::new)
 }).await.map_err(err)?
}
#[tauri::command]
pub async fn select_physical_mod_root(app:tauri::AppHandle)->Result<Option<SelectedInventory>,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let Some(folder)=app.dialog().file().set_title("Select mod folder (read only)").blocking_pick_folder() else{return Ok(None);};
  let root=fs::canonicalize(folder.into_path().map_err(err)?).map_err(err)?;
  let mut data=inventory(&root)?;
  if !data.files.iter().any(|f|f.path=="descriptor.mod"){data.warnings.push("Internal descriptor.mod missing; physical inventory only".into());}
  let mut selected=SELECTED.lock().map_err(err)?;
  let id=NEXT_ID.fetch_add(1,std::sync::atomic::Ordering::Relaxed);
  *selected=Some((id,root));
  Ok(Some(SelectedInventory{selection_id:id,inventory:data}))
 }).await.map_err(err)?
}
#[tauri::command]
pub async fn list_physical_vanilla_root()->Result<PhysicalInventory,String>{
 tauri::async_runtime::spawn_blocking(||inventory(&crate::vanilla_loader::source_root()?)).await.map_err(err)?
}
#[tauri::command]
pub async fn read_physical_mod_source(selection_id:u64,path:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let selected=SELECTED.lock().map_err(err)?;
  let Some((id,root))=selected.as_ref() else{return Err("No selected mod folder".into());};
  if *id!=selection_id{return Err("Stale mod selection".into());}
  read_text(root,&path)
 }).await.map_err(err)?
}
#[tauri::command]
pub async fn read_physical_vanilla_source(path:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||read_text(&crate::vanilla_loader::source_root()?,&path)).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn sparse_mod_inventory_and_read(){
  let root=std::env::temp_dir().join(format!("hoi4-physical-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("common/custom")).unwrap();
  fs::write(root.join("descriptor.mod"),"name=\"Test\"").unwrap();
  fs::write(root.join("common/custom/a.txt"),"x = yes").unwrap();
  fs::write(root.join("asset.bin"),[1u8,2]).unwrap();
  let index=inventory(&root).unwrap();assert_eq!(index.files.len(),3);
  assert_eq!(read_text(&root,"common/custom/a.txt").unwrap(),"x = yes");
  assert!(read_text(&root,"../bad.txt").is_err());
  assert!(read_text(&root,"asset.bin").is_err());
  assert_eq!(fs::read(root.join("descriptor.mod")).unwrap(),b"name=\"Test\"");
  fs::remove_dir_all(root).unwrap();
 }
 #[cfg(unix)]
 #[test]fn linked_path_blocked(){
  let root=std::env::temp_dir().join(format!("hoi4-physical-link-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("data")).unwrap();
  fs::write(root.join("data/a.txt"),"x").unwrap();
  std::os::unix::fs::symlink(root.join("data"),root.join("link")).unwrap();
  assert_eq!(inventory(&root).unwrap().warnings.len(),1);
  assert!(read_text(&root,"link/a.txt").is_err());
  fs::remove_dir_all(root).unwrap();
 }
}
