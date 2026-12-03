//! Bounded read-only binary access for map environment layers, never arbitrary paths.
use std::{fs,io::Read,path::Path};
const MAX_BYTES:u64=64*1024*1024;
pub(crate) fn read_layer(root:&Path,layer:&str)->Result<Vec<u8>,String>{
 let name=match layer{"rivers"=>"rivers.bmp","heightmap"=>"heightmap.bmp","provinces"=>"provinces.bmp","terrain"=>"terrain.bmp","trees"=>"trees.bmp","cities"=>"cities.bmp",_=>return Err("Unsupported environment layer".into())};
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let path=fs::canonicalize(root.join("map").join(name)).map_err(|e|e.to_string())?;
 if !path.starts_with(&root)||!path.is_file(){return Err("Invalid environment source path".into());}
 let mut data=Vec::new();fs::File::open(path).map_err(|e|e.to_string())?.take(MAX_BYTES+1).read_to_end(&mut data).map_err(|e|e.to_string())?;
 if data.len() as u64>MAX_BYTES{return Err("Environment source exceeds 64 MiB".into());}
 Ok(data)
}
#[tauri::command]
pub async fn read_environment_layer(layer:String)->Result<tauri::ipc::Response,String>{
 tauri::async_runtime::spawn_blocking(move||read_layer(&crate::vanilla_loader::source_root()?,&layer).map(tauri::ipc::Response::new)).await.map_err(|e|e.to_string())?
}

use serde::Deserialize;
use std::collections::{BTreeMap,HashSet};
const EDIT_LAYERS:[&str;5]=["terrain","heightmap","rivers","trees","cities"];
#[derive(Deserialize)]
pub struct EnvironmentChange{layer:String,pixels:Vec<EnvironmentPixel>}
#[derive(Deserialize)]
pub struct EnvironmentPixel{index:usize,original:u8,modified:u8}
fn u16_at(b:&[u8],i:usize)->u16{u16::from_le_bytes([b[i],b[i+1]])}
fn u32_at(b:&[u8],i:usize)->u32{u32::from_le_bytes(b[i..i+4].try_into().unwrap())}
fn i32_at(b:&[u8],i:usize)->i32{i32::from_le_bytes(b[i..i+4].try_into().unwrap())}
fn dimensions(b:&[u8])->Result<(usize,usize),String>{
 if b.len()<54||&b[..2]!=b"BM"{return Err("Invalid BMP signature".into());}
 let w=i32_at(b,18);let h=i32_at(b,22).checked_abs().ok_or("Invalid BMP height")?;
 if w<1||h<1||(w as u64)*(h as u64)>32_000_000{return Err("Invalid BMP dimensions".into());}
 Ok((w as usize,h as usize))
}
fn patch_indexed(bytes:&[u8],layer:&str,atlas:(usize,usize),changes:&[EnvironmentPixel])->Result<Vec<u8>,String>{
 if !EDIT_LAYERS.contains(&layer)||changes.is_empty()||changes.len()>50_000||bytes.len()>MAX_BYTES as usize{return Err("Invalid environment patch request".into());}
 let (w,h)=dimensions(bytes)?;
 if matches!(layer,"heightmap"|"rivers")&&(w,h)!=atlas{return Err("Environment dimensions differ from atlas".into());}
 let dib=u32_at(bytes,14) as usize;let offset=u32_at(bytes,10) as usize;
 let colors=match u32_at(bytes,46){0=>256,n=>n as usize};
 let stride=(w+3)&!3;let top=i32_at(bytes,22)<0;
 if !(40..=124).contains(&dib)||colors>256||offset<14+dib+4*colors||offset.checked_add(stride*h).is_none_or(|end|end>bytes.len())||u16_at(bytes,26)!=1||u16_at(bytes,28)!=8||u32_at(bytes,30)!=0{return Err("Expected uncompressed indexed 8-bit BMP".into());}
 if matches!(layer,"heightmap"|"rivers")&&colors!=256{return Err("Heightmap and rivers require 256 palette entries".into());}
 if layer=="heightmap"{for i in 0..colors{let p=14+dib+i*4;if bytes[p..p+3]!=[i as u8;3]{return Err("Expected identity grayscale palette".into());}}}
 let mut observed=HashSet::new();
 for row in 0..h{let p=offset+row*stride;for &v in &bytes[p..p+w]{
  if v as usize>=colors||layer=="rivers"&&v>11&&v!=254&&v!=255{return Err("Unsupported original pixel index".into());}observed.insert(v);
 }}
 let allowed=|v:u8|match layer{"heightmap"=>true,"rivers"=>v<=11||v==255,_=>observed.contains(&v)};
 let mut seen=HashSet::new();let mut out=bytes.to_vec();
 for c in changes{
  if c.index>=w*h||!seen.insert(c.index)||c.original==c.modified||!allowed(c.modified)||layer=="rivers"&&c.original==254{return Err("Invalid, duplicate or protected environment pixel".into());}
  let x=c.index%w;let y=c.index/w;let p=offset+(if top{y}else{h-y-1})*stride+x;
  if bytes[p]!=c.original{return Err("Stale environment pixel".into());}
  out[p]=c.modified;
 }
 Ok(out)
}
pub(crate) fn prepare_edits(root:&Path,changes:&[EnvironmentChange])->Result<BTreeMap<String,Vec<u8>>,String>{
 let mut out=BTreeMap::new();if changes.is_empty(){return Ok(out);}
 if changes.len()>EDIT_LAYERS.len(){return Err("Too many environment layers".into());}
 let atlas=dimensions(&read_layer(root,"provinces")?)?;let mut seen=HashSet::new();
 for c in changes{
  if !EDIT_LAYERS.contains(&c.layer.as_str())||!seen.insert(c.layer.as_str()){return Err("Invalid or duplicate environment layer".into());}
  let bytes=read_layer(root,&c.layer)?;
  let modified=patch_indexed(&bytes,&c.layer,atlas,&c.pixels)?;
  out.insert(format!("map/{}.bmp",c.layer),modified);
 }
 Ok(out)
}

#[cfg(test)]
mod tests{
 use super::*;
 fn fixture(top:bool)->Vec<u8>{
 let off=1078usize;let mut b=vec![0u8;off+8];b[0]=66;b[1]=77;b[10..14].copy_from_slice(&(off as u32).to_le_bytes());b[14..18].copy_from_slice(&40u32.to_le_bytes());b[18..22].copy_from_slice(&3i32.to_le_bytes());b[22..26].copy_from_slice(&(if top{-2i32}else{2i32}).to_le_bytes());b[26..28].copy_from_slice(&1u16.to_le_bytes());b[28..30].copy_from_slice(&8u16.to_le_bytes());
 for i in 0..256{b[54+i*4..57+i*4].fill(i as u8);}
 b[off..].copy_from_slice(&[0,2,2,77,2,0,2,77]);b
 }
 #[test]fn indexed_patch_preserves_every_other_byte(){
 for top in [true,false]{let b=fixture(top);let at=1078+if top{1}else{5};let out=patch_indexed(&b,"terrain",(20,20),&[EnvironmentPixel{index:1,original:b[at],modified:if b[at]==0{2}else{0}}]).unwrap();assert_eq!(out.iter().zip(&b).enumerate().filter(|(_, (a,z))|a!=z).map(|(i,_)|i).collect::<Vec<_>>(),vec![at]);}
 }
 #[test]fn indexed_patch_rejects_invalid_and_protected_pixels(){
 let mut b=fixture(true);b[1078]=254;
 assert!(patch_indexed(&b,"rivers",(3,2),&[EnvironmentPixel{index:0,original:254,modified:0}]).is_err());
 assert!(patch_indexed(&b,"trees",(3,2),&[EnvironmentPixel{index:1,original:2,modified:4}]).is_err());
 assert!(patch_indexed(&b,"heightmap",(3,2),&[EnvironmentPixel{index:1,original:9,modified:4}]).is_err());
 assert!(patch_indexed(&b,"heightmap",(3,2),&[EnvironmentPixel{index:1,original:2,modified:4},EnvironmentPixel{index:1,original:2,modified:5}]).is_err());
 }
 #[test]fn rejects_arbitrary_path(){assert!(read_layer(Path::new("."),"../provinces").is_err());}
}
