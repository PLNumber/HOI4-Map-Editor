//! Bounded read-only asset discovery. No original assets are copied into a project.
use serde::Serialize;
use std::{fs,io::Read,path::{Path,PathBuf}};
const MAX_FILES:usize=100_000;
const MAX_IMAGE:u64=16*1024*1024;
const MAX_GFX:u64=8*1024*1024;
#[derive(Serialize)]
pub struct AssetSource{path:String,bytes:u64}
#[derive(Serialize)]
pub struct AssetInventory{files:Vec<AssetSource>,warnings:Vec<String>}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn valid_relative(path:&str,folder:&str,extensions:&[&str])->bool{
 path.len()<=1024&&path.starts_with(&format!("{folder}/"))&&!path.contains(['\\',':','\0'])&&path.split('/').all(|p|!p.is_empty()&&p!="."&&p!=".."&&!p.ends_with(['.',' '])&&!p.chars().any(char::is_control))&&Path::new(path).extension().and_then(|p|p.to_str()).is_some_and(|p|extensions.iter().any(|e|p.eq_ignore_ascii_case(e)))
}
fn safe_path(root:&Path,path:&str,folder:&str,extensions:&[&str])->Result<PathBuf,String>{
 if !valid_relative(path,folder,extensions){return Err("Invalid asset path".into());}
 let root=fs::canonicalize(root).map_err(err)?;let p=root.join(path);let m=fs::symlink_metadata(&p).map_err(err)?;
 if !m.is_file()||m.file_type().is_symlink()||fs::canonicalize(&p).map_err(err)?!=p{return Err("Unsafe or redirected asset".into());}Ok(p)
}
fn read(root:&Path,path:&str,folder:&str,extensions:&[&str],limit:u64)->Result<Vec<u8>,String>{
 let p=safe_path(root,path,folder,extensions)?;let f=fs::File::open(p).map_err(err)?;
 if f.metadata().map_err(err)?.len()>limit{return Err("Asset exceeds preview byte limit".into());}
 let mut bytes=Vec::new();f.take(limit+1).read_to_end(&mut bytes).map_err(err)?;
 if bytes.len() as u64>limit{return Err("Asset exceeds preview byte limit".into());}Ok(bytes)
}
fn walk(root:&Path,dir:&Path,folder:&str,extensions:&[&str],out:&mut AssetInventory,visited:&mut usize,depth:usize)->Result<(),String>{
 if depth>32{return Err("Asset directory nesting limit exceeded".into());}
 for item in fs::read_dir(dir).map_err(err)?{
  *visited+=1;if *visited>MAX_FILES*3{return Err("Asset traversal limit exceeded".into());}
  let item=item.map_err(err)?;let p=item.path();let ty=item.file_type().map_err(err)?;
  if ty.is_symlink()||fs::canonicalize(&p).map_err(err)?!=p{if out.warnings.len()<100{out.warnings.push(format!("Skipped redirected asset: {}",p.display()));}continue;}
  if ty.is_dir(){walk(root,&p,folder,extensions,out,visited,depth+1)?;}
  else if ty.is_file(){let rel=p.strip_prefix(root).map_err(err)?.to_string_lossy().replace('\\',"/");
   if valid_relative(&rel,folder,extensions){out.files.push(AssetSource{path:rel,bytes:item.metadata().map_err(err)?.len()});if out.files.len()>MAX_FILES{return Err("Asset inventory limit exceeded".into());}}
  }
 }
 Ok(())
}
fn inventory(root:&Path,folder:&str,extensions:&[&str])->Result<AssetInventory,String>{
 let root=fs::canonicalize(root).map_err(err)?;let dir=root.join(folder);let mut out=AssetInventory{files:vec![],warnings:vec![]};
 if !dir.is_dir(){out.warnings.push(format!("Missing asset directory: {folder}"));return Ok(out);}
 if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected asset root".into());}
 let mut visited=0;walk(&root,&dir,folder,extensions,&mut out,&mut visited,0)?;out.files.sort_by(|a,b|a.path.cmp(&b.path));Ok(out)
}
// Require a unique exact path, including on case-insensitive filesystems.
pub(crate) fn exact_gfx_texture(root:&Path,path:&str)->Result<Vec<u8>,String>{
 let found=inventory(root,"gfx",&["dds","tga","png"])?;
 if !found.warnings.is_empty(){return Err("Incomplete image inventory".into());}
 let matches:Vec<_>=found.files.iter().filter(|f|f.path.eq_ignore_ascii_case(path)).collect();
 if matches.len()!=1||matches[0].path!=path{return Err("Missing or ambiguous texture path".into());}
 read(root,path,"gfx",&["dds","tga","png"],MAX_IMAGE)
}
#[tauri::command]
pub async fn list_image_sources()->Result<AssetInventory,String>{
 tauri::async_runtime::spawn_blocking(||inventory(&crate::vanilla_loader::source_root()?,"gfx",&["dds","tga","png","jpg","jpeg"])).await.map_err(err)?
}
#[tauri::command]
pub async fn read_image_source(path:String)->Result<tauri::ipc::Response,String>{
 tauri::async_runtime::spawn_blocking(move||Ok(tauri::ipc::Response::new(read(&crate::vanilla_loader::source_root()? ,&path,"gfx",&["dds","tga","png","jpg","jpeg"],MAX_IMAGE)?))).await.map_err(err)?
}
#[tauri::command]
pub async fn list_sprite_sources()->Result<AssetInventory,String>{
 tauri::async_runtime::spawn_blocking(||inventory(&crate::vanilla_loader::source_root()?,"interface",&["gfx"])).await.map_err(err)?
}
#[tauri::command]
pub async fn read_sprite_source(path:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||String::from_utf8(read(&crate::vanilla_loader::source_root()? ,&path,"interface",&["gfx"],MAX_GFX)?).map_err(err)).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn asset_scope_and_inventory(){
  let root=std::env::temp_dir().join(format!("hoi4-assets-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("gfx/test")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();
  fs::write(root.join("gfx/test/a.DDS"),b"fixture").unwrap();fs::write(root.join("gfx/test/a.txt"),b"ignored").unwrap();fs::write(root.join("interface/test.gfx"),b"spriteTypes={}").unwrap();
  assert_eq!(inventory(&root,"gfx",&["dds"]).unwrap().files.len(),1);assert_eq!(read(&root,"gfx/test/a.DDS","gfx",&["dds"],64).unwrap(),b"fixture");
  assert!(read(&root,"gfx/test/a.DDS","gfx",&["dds"],1).is_err());assert!(read(&root,"gfx/../interface/test.gfx","gfx",&["dds"],64).is_err());assert!(read(&root,"gfx/test/a.txt","gfx",&["dds"],64).is_err());
  assert_eq!(inventory(&root,"interface",&["gfx"]).unwrap().files.len(),1);fs::remove_dir_all(root).unwrap();
 }
}
