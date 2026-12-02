//! Bounded read-only binary access for map environment layers, never arbitrary paths.
use std::{fs,io::Read,path::Path};
const MAX_BYTES:u64=64*1024*1024;
fn read_layer(root:&Path,layer:&str)->Result<Vec<u8>,String>{
 let name=match layer{"rivers"=>"rivers.bmp","heightmap"=>"heightmap.bmp","provinces"=>"provinces.bmp",_=>return Err("Unsupported environment layer".into())};
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let path=fs::canonicalize(root.join("map").join(name)).map_err(|e|e.to_string())?;
 if !path.starts_with(&root)||!path.is_file(){return Err("Invalid environment source path".into());}
 let mut data=Vec::new();fs::File::open(path).map_err(|e|e.to_string())?.take(MAX_BYTES+1).read_to_end(&mut data).map_err(|e|e.to_string())?;
 if data.len() as u64>MAX_BYTES{return Err("Environment source exceeds 64 MiB".into());}
 Ok(data)
}
#[tauri::command]
pub async fn read_environment_layer(layer:String)->Result<tauri::ipc::Response,String>{
 tauri::async_runtime::spawn_blocking(move||read_layer(&crate::vanilla_loader::locate()?.join("vanilla"),&layer).map(tauri::ipc::Response::new)).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn rejects_arbitrary_path(){assert!(read_layer(Path::new("."),"../provinces").is_err());}
}
