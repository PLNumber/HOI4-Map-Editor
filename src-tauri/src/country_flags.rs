//! Read existing flag variants and validate whole three-size replacement sets.
use serde::Deserialize;
use std::{collections::{BTreeMap,HashSet},fs,path::{Path,PathBuf}};
const SIZES:[(&str,u16,u16);3]=[("",82,52),("medium",41,26),("small",10,7)];
#[derive(Deserialize)]
pub struct FlagSet{pub tag:String,pub stem:String,original:Vec<Vec<u8>>,modified:Vec<Vec<u8>>}
fn valid_tag(tag:&str)->bool{tag.len()==3&&tag.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit())}
fn valid_stem(tag:&str,stem:&str)->bool{valid_tag(tag)&&stem.len()<=100&&(stem==tag||stem.starts_with(&format!("{tag}_"))&&stem.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'))}
fn flag_dir(source:&Path,dir:&str)->Result<PathBuf,String>{
 let requested=source.join("gfx/flags").join(dir);
 let p=fs::canonicalize(&requested).map_err(|e|e.to_string())?;
 if !p.starts_with(source)||!p.is_dir()||fs::symlink_metadata(&requested).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid flag directory".into());}
 Ok(p)
}
fn read_one(source:&Path,stem:&str,dir:&str)->Result<Vec<u8>,String>{
 let folder=flag_dir(source,dir)?;
 let path=folder.join(format!("{stem}.tga"));
 let meta=fs::symlink_metadata(&path).map_err(|e|e.to_string())?;
 if !meta.is_file()||meta.file_type().is_symlink()||meta.len()>1024*1024||fs::canonicalize(&path).map_err(|e|e.to_string())?.parent()!=Some(folder.as_path()){return Err("Invalid original flag file".into());}
 fs::read(path).map_err(|e|e.to_string())
}
fn dimensions(b:&[u8],w:u16,h:u16)->bool{b.len()>=18&&u16::from_le_bytes([b[12],b[13]])==w&&u16::from_le_bytes([b[14],b[15]])==h}
pub(crate) fn native_tga(b:&[u8],w:u16,h:u16)->bool{
 if !dimensions(b,w,h)||b.len()!=18+w as usize*h as usize*4||b[2]!=2||b[16]!=32||b[17]!=8{return false;}
 b[..18].iter().enumerate().all(|(i,&v)|matches!(i,2|12|13|14|15|16|17)||v==0)
}
// Validate actual pixel payload, not just the header, before cloning original bytes.
pub(crate) fn valid_copy_tga(b:&[u8],w:u16,h:u16)->bool{
 if !dimensions(b,w,h)||b[1]!=0||!matches!(b[2],2|10)||!matches!(b[16],24|32)||b[17]&192!=0{return false;}
 let stride=(b[16]/8)as usize;let mut at=18+b[0]as usize;let mut remaining=w as usize*h as usize;
 if b[2]==2{return at.checked_add(remaining*stride).is_some_and(|end|end<=b.len());}
 while remaining>0{
  let Some(&packet)=b.get(at)else{return false;};at+=1;
  let count=(packet as usize&127)+1;if count>remaining{return false;}
  at+=if packet&128!=0{stride}else{count*stride};if at>b.len(){return false;}remaining-=count;
 }
 true
}
pub fn clone_original_set(source:&Path,tag:&str,stem:&str,expected:&[Vec<u8>])->Result<Vec<Vec<u8>>,String>{
 let original=read_set(source,tag,stem)?;
 if original.as_slice()!=expected{return Err("Template flag changed since selection".into());}
 for (i,(_,w,h)) in SIZES.into_iter().enumerate(){if !valid_copy_tga(&original[i],w,h){return Err("Invalid template flag pixel data".into());}}
 Ok(original)
}
fn read_set(source:&Path,tag:&str,stem:&str)->Result<Vec<Vec<u8>>,String>{
 if !valid_stem(tag,stem){return Err("Invalid flag variant".into());}
 let mut result=Vec::new();
 for (dir,w,h) in SIZES{let b=read_one(source,stem,dir)?;if !dimensions(&b,w,h)||b[1]!=0||!matches!(b[2],2|10)||!matches!(b[16],24|32)||b[17]&192!=0{return Err("Unsupported original flag format".into());}result.push(b);}
 Ok(result)
}
fn list_sets(source:&Path,tag:&str)->Result<Vec<String>,String>{
 if !valid_tag(tag){return Err("Invalid country tag".into());}
 let mut result=Vec::new();let folder=flag_dir(source,"")?;
 for entry in fs::read_dir(folder).map_err(|e|e.to_string())?{
  let entry=entry.map_err(|e|e.to_string())?;let name=entry.file_name();let Some(name)=name.to_str()else{continue;};let Some(stem)=name.strip_suffix(".tga")else{continue;};
  if valid_stem(tag,stem)&&read_set(source,tag,stem).is_ok(){result.push(stem.to_owned());}
 }
 result.sort();result.dedup();Ok(result)
}
#[tauri::command]
pub async fn list_country_flags(tag:String)->Result<Vec<String>,String>{
 tauri::async_runtime::spawn_blocking(move||{let root=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(|e|e.to_string())?;list_sets(&root,&tag)}).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn read_country_flags(tag:String,stem:String)->Result<Vec<Vec<u8>>,String>{
 tauri::async_runtime::spawn_blocking(move||{let root=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(|e|e.to_string())?;read_set(&root,&tag,&stem)}).await.map_err(|e|e.to_string())?
}
pub fn prepare(source:&Path,drafts:&[FlagSet])->Result<BTreeMap<String,Vec<u8>>,String>{
 let mut output=BTreeMap::new();let mut seen=HashSet::new();
 if drafts.len()>200{return Err("Too many flag replacements".into());}
 for d in drafts{
  if !valid_stem(&d.tag,&d.stem)||!seen.insert(d.stem.to_ascii_lowercase())||d.original.len()!=3||d.modified.len()!=3{return Err("Invalid or duplicate flag set".into());}
  if read_set(source,&d.tag,&d.stem)?!=d.original{return Err("Original flags changed since loading".into());}
  if d.original==d.modified{return Err("Unchanged flag set".into());}
  for (i,(dir,w,h)) in SIZES.into_iter().enumerate(){
   let b=&d.modified[i];if !native_tga(b,w,h){return Err("Invalid generated flag TGA".into());}
   let path=if dir.is_empty(){format!("gfx/flags/{}.tga",d.stem)}else{format!("gfx/flags/{dir}/{}.tga",d.stem)};
   output.insert(path,b.clone());
  }
 }
 Ok(output)
}
#[cfg(test)]
mod tests{
 use super::*;
 fn tga(w:u16,h:u16,v:u8)->Vec<u8>{let mut b=vec![0;18+w as usize*h as usize*4];b[2]=2;b[12..14].copy_from_slice(&w.to_le_bytes());b[14..16].copy_from_slice(&h.to_le_bytes());b[16]=32;b[17]=8;b[18..].fill(v);b}
 #[test]fn cloning_checks_complete_tga_payload(){
  let raw=tga(82,52,7);assert!(valid_copy_tga(&raw,82,52));assert!(!valid_copy_tga(&raw[..18],82,52));
  let mut rle=tga(10,7,0);rle.truncate(18);rle[2]=10;rle.extend([128+69,1,2,3,255]);assert!(valid_copy_tga(&rle,10,7));rle[18]=255;assert!(!valid_copy_tga(&rle,10,7));
 }
 #[test]fn flag_set_checks_native_dimensions_and_original_bytes(){
  let stamp=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-flags-{}-{stamp}",std::process::id()));
  let mut originals=vec![];let mut modified=vec![];
  for(dir,w,h)in SIZES{let folder=root.join("gfx/flags").join(dir);fs::create_dir_all(&folder).unwrap();let old=tga(w,h,1);fs::write(folder.join("AAA_custom.tga"),&old).unwrap();originals.push(old);modified.push(tga(w,h,2));}
  let source=fs::canonicalize(&root).unwrap();assert_eq!(list_sets(&source,"AAA").unwrap(),vec!["AAA_custom".to_owned()]);
  let make=|stem:&str,original:Vec<Vec<u8>>,modified:Vec<Vec<u8>>|FlagSet{tag:"AAA".into(),stem:stem.into(),original,modified};
  assert_eq!(prepare(&source,&[make("AAA_custom",originals.clone(),modified.clone())]).unwrap().len(),3);
  assert!(prepare(&source,&[make("AAA_../bad",originals.clone(),modified.clone())]).is_err());
  let mut bad=modified.clone();bad.swap(0,1);assert!(prepare(&source,&[make("AAA_custom",originals.clone(),bad)]).is_err());
  let mut stale=originals.clone();stale[0][18]=99;assert!(prepare(&source,&[make("AAA_custom",stale,modified)]).is_err());
  assert_eq!(read_set(&source,"AAA","AAA_custom").unwrap(),originals);fs::remove_dir_all(root).unwrap();
 }
}
