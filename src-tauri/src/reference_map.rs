//! Isolated read-only vector preview of literal, physically present map inputs.
#[allow(dead_code)]
#[path="../examples/vectorize_map.rs"]
mod vector;
use serde::Serialize;
use std::{collections::{BTreeMap,HashMap},fmt::Write as _,path::Path};
const MAX_BMP:u64=96*1024*1024;
const MAX_PATH_BYTES:usize=32*1024*1024;
const MAX_EDGES:usize=4_000_000;
#[derive(Serialize)]
struct Province{ id:u32,rgb:String,kind:String,terrain:String,continent:String,area:usize,path:String }
#[derive(Serialize)]
struct Preview{width:usize,height:usize,definitions:usize,definition_file:String,province_file:String,config_source:String,definition_source:String,province_source:String,provinces:Vec<Province>}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn load(root:&Path)->Result<Preview,String>{
 load_from_reader(|name,limit|Ok((crate::physical_sources::read_map_file(root,name,limit)?,"physical".into())))
}
fn load_from_reader(mut read:impl FnMut(&str,u64)->Result<(Vec<u8>,String),String>)->Result<Preview,String>{
 let (raw,config_source)=read("default.map",1024*1024)?;
 let config=crate::map_config::parse(&String::from_utf8(raw).map_err(err)?)?;
 let definition_file=config.get("definitions").ok_or("Missing explicit definitions declaration")?;
 let province_file=config.get("provinces").ok_or("Missing explicit provinces declaration")?;
 let (csv_bytes,definition_source)=read(definition_file,16*1024*1024)?;let csv=String::from_utf8(csv_bytes).map_err(err)?;
 let defs=vector::loader::parse_definitions(&csv)?;
 if defs.len()>50_000{return Err("Reference map definition limit: 50000".into());}
 let (bytes,province_source)=read(province_file,MAX_BMP)?;
 let map=vector::loader::decode_bmp(&bytes,&defs)?;
 if map.ids.len()>32_000_000||map.ids.contains(&0){return Err("Unsupported reference map pixel count or province zero".into());}
 // Bound memory before allocating potentially huge checkerboard edge lists.
 let mut edge_count=0usize;let (w,h)=(map.width,map.height);
 for y in 0..h{for x in 0..w{
  let i=y*w+x;let id=map.ids[i];
  edge_count+=usize::from(y==0||map.ids[i-w]!=id)+usize::from(x+1==w||map.ids[i+1]!=id)+usize::from(y+1==h||map.ids[i+w]!=id)+usize::from(x==0||map.ids[i-1]!=id);
  if edge_count>MAX_EDGES{return Err("Reference map boundary complexity limit".into());}
 }}
 let mut counts=BTreeMap::new();for &id in &map.ids{*counts.entry(id).or_insert(0usize)+=1;}
 let by_id:HashMap<_,_>=defs.iter().map(|(&rgb,p)|(p.id,(rgb,p.kind.as_str()))).collect();
 let mut attributes=HashMap::new();
 for line in csv.trim_start_matches('\u{feff}').lines(){let f:Vec<_>=line.split(';').map(str::trim).collect();if f.len()>=8{if let Ok(id)=f[0].parse::<u32>(){attributes.insert(id,(f[6],f[7]));}}}
 let mut provinces=Vec::new();let mut path_bytes=0usize;
 for (id,edges) in vector::edges(&map){
  let rings=vector::rings(&edges)?.iter().map(|r|vector::corners(r)).collect::<Vec<_>>();
  let area=counts[&id];vector::verify(&map,id,&rings,area)?;
  let (rgb,kind)=by_id[&id];let (terrain,continent)=attributes.get(&id).copied().ok_or("Missing definition attributes")?;
  let mut path=String::new();for r in &rings{for (i,&(x,y)) in r.iter().enumerate(){write!(path,"{}{x} {y}",if i==0{"M"}else{"L"}).map_err(err)?;}path.push('Z');}
  path_bytes+=path.len();if path_bytes>MAX_PATH_BYTES{return Err("Reference SVG path size limit".into());}
  provinces.push(Province{id,rgb:format!("#{rgb:06x}"),kind:kind.into(),terrain:terrain.into(),continent:continent.into(),area,path});
 }
 Ok(Preview{width:w,height:h,definitions:defs.len(),definition_file:format!("map/{definition_file}"),province_file:format!("map/{province_file}"),config_source,definition_source,province_source,provinces})
}
pub(crate) fn preview_bytes(root:&Path)->Result<Vec<u8>,String>{
 serialize_preview(load(root)?)
}
pub(crate) fn preview_from_reader(read:impl FnMut(&str,u64)->Result<(Vec<u8>,String),String>)->Result<Vec<u8>,String>{serialize_preview(load_from_reader(read)?)}
fn serialize_preview(preview:Preview)->Result<Vec<u8>,String>{
 let bytes=serde_json::to_vec(&preview).map_err(err)?;
 if bytes.len()>48*1024*1024{return Err("Reference map preview exceeds 48 MiB".into());}Ok(bytes)
}
#[cfg(test)]
mod tests{
 use super::*;use std::fs;
 fn fixture()->std::path::PathBuf{
  let root=std::env::temp_dir().join(format!("hoi4-reference-map-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("map")).unwrap();root
 }
 fn bmp()->Vec<u8>{
  let mut b=vec![0u8;70];b[..2].copy_from_slice(b"BM");b[2..6].copy_from_slice(&70u32.to_le_bytes());b[10..14].copy_from_slice(&54u32.to_le_bytes());b[14..18].copy_from_slice(&40u32.to_le_bytes());b[18..22].copy_from_slice(&2i32.to_le_bytes());b[22..26].copy_from_slice(&(-2i32).to_le_bytes());b[26..28].copy_from_slice(&1u16.to_le_bytes());b[28..30].copy_from_slice(&24u16.to_le_bytes());b[54..62].copy_from_slice(&[0,0,255,255,0,0,0,0]);b[62..70].copy_from_slice(&[255,0,0,255,0,0,0,0]);b
 }
 #[test]fn mixed_reader_preserves_provenance_and_requires_exact_pixel_mapping(){
  let data=load_from_reader(|name,_|match name{
   "default.map"=>Ok((b"definitions=custom.csv provinces=custom.bmp".to_vec(),"vanilla".into())),
   "custom.csv"=>Ok((b"1;255;0;0;land;false;hills;1\n2;0;0;255;sea;false;ocean;0".to_vec(),"mod".into())),
   "custom.bmp"=>Ok((bmp(),"vanilla".into())),_=>Err("unexpected filename".into())
  }).unwrap();
  assert_eq!(data.config_source,"vanilla");assert_eq!(data.definition_source,"mod");assert_eq!(data.province_source,"vanilla");assert_eq!(data.provinces.len(),2);
 }
 #[test]fn custom_map_names_are_used_without_fallback_and_pixels_reconstruct(){
  let root=fixture();let map=root.join("map");let csv="1;255;0;0;land;false;custom_hill;8\n2;0;0;255;sea;false;ocean;0";
  fs::write(map.join("default.map"),"definitions=\"custom.csv\"\nprovinces=\"custom.bmp\"\nterrain=\"terrain_other.bmp\"").unwrap();
  fs::write(map.join("custom.csv"),csv).unwrap();fs::write(map.join("custom.bmp"),bmp()).unwrap();fs::write(map.join("provinces.bmp"),b"wrong").unwrap();
  let p=load(&root).unwrap();assert_eq!((p.width,p.height),(2,2));assert_eq!(p.provinces.len(),2);assert_eq!(p.provinces[0].area,1);assert_eq!(p.provinces[0].terrain,"custom_hill");assert_eq!(p.provinces[0].continent,"8");assert_eq!(p.province_file,"map/custom.bmp");assert_eq!(p.provinces[1].area,3);
  assert_eq!(fs::read(map.join("custom.bmp")).unwrap(),bmp());
  fs::remove_file(map.join("custom.bmp")).unwrap();assert!(load(&root).is_err());
  fs::write(map.join("default.map"),"definitions=custom.csv").unwrap();assert!(load(&root).is_err());fs::remove_dir_all(root).unwrap();
 }
}
