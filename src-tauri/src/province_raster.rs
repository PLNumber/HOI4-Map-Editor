//! Restricted inland raster overrides; original BMP bytes are never written.
#[allow(dead_code)]
#[path="../examples/inspect_map.rs"]
mod loader;
use serde::Deserialize;
use std::{collections::{HashMap,HashSet},fs,path::Path};
// Compare four-neighbour components of edited IDs only; original disconnected
// regions are retained. Do not require globally connected vanilla provinces.
fn component_counts(ids:&[u32],w:usize,h:usize,affected:&HashSet<u32>)->HashMap<u32,usize>{
 let mut seen=vec![false;ids.len()];let mut counts=HashMap::new();let mut stack=Vec::new();
 for i in 0..ids.len(){
  let id=ids[i];if seen[i]||!affected.contains(&id){continue;}
  *counts.entry(id).or_insert(0)+=1;seen[i]=true;stack.push(i);
  while let Some(cell)=stack.pop(){
   let x=cell%w;let y=cell/w;
   let ns=[(x>0).then(||cell-1),(x+1<w).then(||cell+1),(y>0).then(||cell-w),(y+1<h).then(||cell+w)];
   for j in ns.into_iter().flatten(){if !seen[j]&&ids[j]==id{seen[j]=true;stack.push(j);}}
  }
 }
 counts
}
#[derive(Deserialize)]
pub struct PixelChange{index:usize,original:u32,modified:u32}
pub(crate) fn patch(bytes:&[u8],csv:&str,changes:&[PixelChange])->Result<Vec<u8>,String>{
 if changes.len()>50_000||bytes.len()>64*1024*1024{return Err("Raster request exceeds limit".into());}
 let defs=loader::parse_definitions(csv)?;
 let map=loader::decode_bmp(bytes,&defs)?;
 if map.ids.len()>32_000_000{return Err("Raster exceeds pixel limit".into());}
 let by_id:HashMap<_,_>=defs.iter().map(|(&rgb,p)|(p.id,(rgb,p.kind.as_str()))).collect();
 let land=|id:u32|by_id.get(&id).is_some_and(|(_,kind)|*kind=="land")&&id!=0;
 let mut counts:HashMap<u32,usize>=HashMap::new();for &id in &map.ids{*counts.entry(id).or_default()+=1;}
 let mut seen=HashSet::new();let mut affected=HashSet::new();let mut expected=map.ids.clone();
 let mut delta:HashMap<u32,i64>=HashMap::new();
 let mut out=bytes.to_vec();
 let offset=u32::from_le_bytes(bytes[10..14].try_into().unwrap()) as usize;
 let top_down=i32::from_le_bytes(bytes[22..26].try_into().unwrap())<0;
 let stride=(map.width*3+3)&!3;
 for c in changes{
  let i=c.index;
  if i>=map.ids.len()||!seen.insert(i)||map.ids[i]!=c.original||c.original==c.modified||!land(c.original)||!land(c.modified){return Err("Stale, duplicate or invalid pixel edit".into());}
  let x=i%map.width;let y=i/map.width;
  if x==0||y==0||x+1==map.width||y+1==map.height||[i-1,i+1,i-map.width,i+map.width].iter().any(|&j|!land(map.ids[j])){return Err("Coast or exterior pixel edits are not supported".into());}
  affected.insert(c.original);affected.insert(c.modified);expected[i]=c.modified;
  *delta.entry(c.original).or_default()-=1;*delta.entry(c.modified).or_default()+=1;
  let rgb=by_id[&c.modified].0;let row=if top_down{y}else{map.height-1-y};let p=offset+row*stride+x*3;
  out[p]=rgb as u8;out[p+1]=(rgb>>8) as u8;out[p+2]=(rgb>>16) as u8;
 }
 for (id,d) in delta{if counts.get(&id).copied().unwrap_or(0) as i64+d<=0||!counts.contains_key(&id){return Err("Raster edits must preserve all present province IDs".into());}}
 if !changes.is_empty(){
  let before=component_counts(&map.ids,map.width,map.height,&affected);let after=component_counts(&expected,map.width,map.height,&affected);
  if affected.iter().any(|id|after.get(id).copied().unwrap_or(0)>before.get(id).copied().unwrap_or(0)){return Err("Pixel edits increase disconnected province components".into());}
  let verified=loader::decode_bmp(&out,&defs)?;if verified.ids!=expected{return Err("Raster BMP round-trip mismatch".into());}
 }
 Ok(out)
}
pub(crate) fn export_bytes(source:&Path,changes:&[PixelChange])->Result<Option<Vec<u8>>,String>{
 if changes.is_empty(){return Ok(None);}
 let read=|name:&str|->Result<Vec<u8>,String>{
  let path=fs::canonicalize(source.join("map").join(name)).map_err(|e|e.to_string())?;
  if !path.starts_with(source)||!path.is_file()||fs::metadata(&path).map_err(|e|e.to_string())?.len()>64*1024*1024{return Err("Invalid raster source".into());}
  fs::read(path).map_err(|e|e.to_string())
 };
 let csv=String::from_utf8(read("definition.csv")?).map_err(|e|e.to_string())?;
 Ok(Some(patch(&read("provinces.bmp")?,&csv,changes)?))
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn brush_cannot_fragment_a_province_or_stamp_an_island(){
  let w=7usize;let h=7usize;let stride=(w*3+3)&!3;
  let mut bytes=vec![0u8;54+stride*h];bytes[..2].copy_from_slice(b"BM");bytes[10..14].copy_from_slice(&54u32.to_le_bytes());bytes[14..18].copy_from_slice(&40u32.to_le_bytes());bytes[18..22].copy_from_slice(&(w as i32).to_le_bytes());bytes[22..26].copy_from_slice(&(-(h as i32)).to_le_bytes());bytes[26..28].copy_from_slice(&1u16.to_le_bytes());bytes[28..30].copy_from_slice(&24u16.to_le_bytes());
  for y in 0..h{for x in 0..w{let i=54+y*stride+x*3;if y==3&&(1..=5).contains(&x)||x==1&&y==1{bytes[i+2]=255;}else{bytes[i]=255;}}}
  let csv="1;255;0;0;land;false;plains;1\n2;0;0;255;land;false;plains;1";
  let result=patch(&bytes,csv,&[PixelChange{index:24,original:1,modified:2}]);
  assert!(matches!(result,Err(ref e) if e.contains("disconnected")));
  assert!(patch(&bytes,csv,&[PixelChange{index:22,original:1,modified:2}]).is_ok());
  assert!(patch(&bytes,csv,&[PixelChange{index:40,original:2,modified:1}]).is_err());
 }
 #[test]fn inland_patch_preserves_header_and_padding(){
  let mut bytes=vec![0u8;54+16*4];bytes[..2].copy_from_slice(b"BM");bytes[10..14].copy_from_slice(&54u32.to_le_bytes());bytes[14..18].copy_from_slice(&40u32.to_le_bytes());bytes[18..22].copy_from_slice(&5i32.to_le_bytes());bytes[22..26].copy_from_slice(&(-4i32).to_le_bytes());bytes[26..28].copy_from_slice(&1u16.to_le_bytes());bytes[28..30].copy_from_slice(&24u16.to_le_bytes());
  for y in 0..4{for x in 0..5{let i=54+y*16+x*3;if x<2{bytes[i+2]=255;}else{bytes[i]=255;}}bytes[54+y*16+15]=42;}
  let csv="1;255;0;0;land;false;plains;1\n2;0;0;255;land;false;plains;1";
  let out=patch(&bytes,csv,&[PixelChange{index:7,original:2,modified:1}]).unwrap();
  let mut expected=bytes.clone();expected[76..79].copy_from_slice(&[0,0,255]);assert_eq!(out,expected);
  assert!(patch(&bytes,csv,&[PixelChange{index:2,original:2,modified:1}]).is_err());
  assert!(patch(&bytes,csv,&[PixelChange{index:7,original:1,modified:2}]).is_err());
 }
}
