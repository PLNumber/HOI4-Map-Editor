//! Shared staged publication for all native mod package writers.
use serde::{Serialize,Deserialize};
use sha2::{Digest,Sha256};
use std::{collections::BTreeSet,fs,io::Read,path::Path};
const MANIFEST:&str="export-manifest.json";
const MAX_MANIFEST:u64=16*1024*1024;
const MAX_ENTRIES:usize=100_000;
const MAX_VERIFY_BYTES:u64=8*1024*1024*1024;
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Entry{path:String,bytes:u64,sha256:String}
#[derive(Serialize)]
struct Manifest<'a>{schema:&'static str,mod_folder:&'a str,files:&'a [Entry]}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn hex(hash:impl AsRef<[u8]>)->String{hash.as_ref().iter().map(|b|format!("{b:02x}")).collect()}
fn missing(path:&Path)->Result<(),String>{
 match fs::symlink_metadata(path){
  Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(()),
  Err(e)=>Err(err(e)),
  Ok(_)=>Err(format!("Output already exists: {}",path.display()))
 }
}
pub(crate) fn validate_plan(slug:&str,files:&[(String,Vec<u8>)])->Result<(),String>{
 if slug.is_empty()||!slug.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Invalid package identifier".into());}
 let mut paths:Vec<String>=files.iter().map(|(p,_)|format!("{slug}/{p}")).collect();
 paths.extend([format!("{slug}/descriptor.mod"),format!("{slug}.mod"),MANIFEST.into()]);
 crate::mod_export::validate_output_paths(&paths)?;
 if files.is_empty()||files.len()+2>MAX_ENTRIES{return Err("Empty or oversized mod package".into());}
 if files.iter().try_fold(0u64,|sum,(_,bytes)|sum.checked_add(bytes.len() as u64)).is_none_or(|sum|sum>MAX_VERIFY_BYTES){return Err("Package verification byte limit exceeded".into());}
 Ok(())
}
fn scan(root:&Path,dir:&Path,seen:&mut BTreeSet<String>,visited:&mut usize,depth:usize)->Result<(),String>{
 if depth>32{return Err("Package directory nesting limit exceeded".into());}
 for item in fs::read_dir(dir).map_err(err)?{
  *visited+=1;if *visited>MAX_ENTRIES*2{return Err("Package directory entry limit exceeded".into());}
  let path=item.map_err(err)?.path();let m=fs::symlink_metadata(&path).map_err(err)?;
  if m.file_type().is_symlink()||fs::canonicalize(&path).map_err(err)?!=path{return Err("Redirected output entry".into());}
  if m.is_dir(){scan(root,&path,seen,visited,depth+1)?;}
  else if m.is_file(){
   let relative=path.strip_prefix(root).map_err(err)?.components().map(|p|p.as_os_str().to_str().ok_or("Non-UTF8 output path")).collect::<Result<Vec<_>,_>>()?.join("/");
   if !seen.insert(relative){return Err("Duplicate package file".into());}
  }else{return Err("Unexpected output entry type".into());}
 }
 Ok(())
}
fn verify(root:&Path,entries:&[Entry],manifest:&[u8])->Result<(),String>{
 let mut seen=BTreeSet::new();let mut visited=0;scan(root,root,&mut seen,&mut visited,0)?;
 let expected:BTreeSet<String>=entries.iter().map(|e|e.path.clone()).chain(std::iter::once(MANIFEST.into())).collect();
 if seen!=expected{return Err("Staged package file inventory differs from plan".into());}
 for entry in entries{
  let mut file=fs::File::open(root.join(&entry.path)).map_err(err)?;
  if file.metadata().map_err(err)?.len()!=entry.bytes{return Err(format!("Output size mismatch: {}",entry.path));}
  let mut h=Sha256::new();let mut buf=[0u8;65536];let mut n=0u64;
  loop{let read=file.read(&mut buf).map_err(err)?;if read==0{break;}n+=read as u64;if n>entry.bytes{return Err("Output grew during verification".into());}h.update(&buf[..read]);}
  if n!=entry.bytes||hex(h.finalize())!=entry.sha256{return Err(format!("Output checksum mismatch: {}",entry.path));}
 }
 if fs::read(root.join(MANIFEST)).map_err(err)?!=manifest{return Err("Manifest mismatch".into());}
 Ok(())
}
// A private sibling is published only after all bytes, source guard and inventory
// are checked. Interrupted exports may leave a .partial directory, never a normal
// completed package. No previous package is overwritten by this writer.
pub(crate) fn publish(output:&Path,slug:&str,descriptor:&str,files:Vec<(String,Vec<u8>)>,prepublish:impl FnOnce()->Result<(),String>)->Result<String,String>{
 validate_plan(slug,&files)?;
 let output=fs::canonicalize(output).map_err(err)?;
 let final_path=output.join(slug);let stage=output.join(format!(".{slug}.partial"));
 missing(&final_path)?;fs::create_dir(&stage).map_err(err)?;
 let result=(||{
  if fs::canonicalize(&stage).map_err(err)?!=stage{return Err("Staging directory redirected".into());}
  let mut plan:Vec<_>=files.into_iter().map(|(p,b)|(format!("{slug}/{p}"),b)).collect();
  plan.push((format!("{slug}/descriptor.mod"),descriptor.as_bytes().to_vec()));
  plan.push((format!("{slug}.mod"),format!("{descriptor}path=\"mod/{slug}\"\n").into_bytes()));
  plan.sort_by(|a,b|a.0.cmp(&b.0));
  let mut entries=Vec::with_capacity(plan.len());
  for (path,bytes) in plan{
   let target=stage.join(&path);fs::create_dir_all(target.parent().ok_or("Missing parent")?).map_err(err)?;
   let entry=Entry{path,bytes:bytes.len() as u64,sha256:hex(Sha256::digest(&bytes))};
   crate::mod_export::create_file(&target,&bytes)?;entries.push(entry);
  }
  let manifest=serde_json::to_vec_pretty(&Manifest{schema:"hoi4-editor-export/1",mod_folder:slug,files:&entries}).map_err(err)?;
  if manifest.len() as u64>MAX_MANIFEST{return Err("Package manifest exceeds size limit".into());}
  crate::mod_export::create_file(&stage.join(MANIFEST),&manifest)?;
  prepublish()?;
  verify(&stage,&entries,&manifest)?;
  missing(&final_path)?;
  fs::rename(&stage,&final_path).map_err(err)?;
  Ok(final_path.to_string_lossy().into_owned())
 })();
 if result.is_err(){let _=fs::remove_dir_all(&stage);}
 result
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct StoredManifest{schema:String,mod_folder:String,files:Vec<Entry>}
#[derive(Serialize)]
pub struct PackageEntry{id:String,manifest_present:bool}
#[derive(Serialize)]
pub struct PackageListing{entries:Vec<PackageEntry>,skipped:usize,truncated:bool}
#[derive(Serialize)]
pub struct PackageReport{id:String,path:String,mod_folder:String,launcher_file:String,files:usize,bytes:u64,replace_paths:Vec<String>}
fn valid_id(id:&str)->bool{
 id.len()<=160&&id.starts_with("hoi4_")&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')&&id.rsplit('_').next().is_some_and(|s|!s.is_empty()&&s.bytes().all(|b|b.is_ascii_digit()))
}
fn package_root(output:&Path,id:&str)->Result<std::path::PathBuf,String>{
 if !valid_id(id){return Err("Invalid export package ID".into());}
 let root=output.join(id);let meta=fs::symlink_metadata(&root).map_err(err)?;
 if !meta.is_dir()||meta.file_type().is_symlink()||fs::canonicalize(&root).map_err(err)?!=root{return Err("Unsafe export package directory".into());}
 Ok(root)
}
fn list_at(output:&Path)->Result<PackageListing,String>{
 let mut entries=Vec::new();let mut skipped=0;
 for (i,item) in fs::read_dir(output).map_err(err)?.enumerate(){
  if i>=MAX_ENTRIES{return Err("Export directory entry limit exceeded".into());}
  let item=item.map_err(err)?;let name=item.file_name();let Some(id)=name.to_str()else{skipped+=1;continue;};
  let Ok(root)=package_root(output,id)else{skipped+=1;continue;};
  let manifest_present=fs::symlink_metadata(root.join(MANIFEST)).is_ok();
  entries.push(PackageEntry{id:id.into(),manifest_present});
 }
 entries.sort_by(|a,b|{let stamp=|id:&str|id.rsplit('_').next().and_then(|s|s.parse::<u128>().ok()).unwrap_or(0);stamp(&b.id).cmp(&stamp(&a.id)).then_with(||a.id.cmp(&b.id))});
 let truncated=entries.len()>500;entries.truncate(500);Ok(PackageListing{entries,skipped,truncated})
}
fn read_bounded(root:&Path,relative:&str,limit:u64)->Result<Vec<u8>,String>{
 let path=root.join(relative);let meta=fs::symlink_metadata(&path).map_err(err)?;
 if !meta.is_file()||meta.file_type().is_symlink()||fs::canonicalize(&path).map_err(err)?!=path||meta.len()>limit{return Err("Unsafe or oversized package metadata file".into());}
 let mut bytes=Vec::new();fs::File::open(path).map_err(err)?.take(limit+1).read_to_end(&mut bytes).map_err(err)?;
 if bytes.len() as u64>limit{return Err("Package metadata exceeds size limit".into());}Ok(bytes)
}
fn inspect_at(output:&Path,id:&str)->Result<PackageReport,String>{
 let root=package_root(output,id)?;
 let raw=read_bounded(&root,MANIFEST,MAX_MANIFEST)?;
 let manifest:StoredManifest=serde_json::from_slice(&raw).map_err(err)?;
 if manifest.schema!="hoi4-editor-export/1"||manifest.mod_folder!=id||manifest.files.len()<3||manifest.files.len()>MAX_ENTRIES{return Err("Unsupported or invalid export manifest".into());}
 let launcher=format!("{id}.mod");let descriptor=format!("{id}/descriptor.mod");let prefix=format!("{id}/");
 let mut total=0u64;
 for e in &manifest.files{
  if (e.path!=launcher&&!e.path.starts_with(&prefix))||e.sha256.len()!=64||!e.sha256.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b)){return Err("Invalid manifest entry".into());}
  total=total.checked_add(e.bytes).filter(|n|*n<=MAX_VERIFY_BYTES).ok_or("Package verification byte limit exceeded")?;
 }
 let mut paths:Vec<String>=manifest.files.iter().map(|e|e.path.clone()).collect();paths.push(MANIFEST.into());
 crate::mod_export::validate_output_paths(&paths)?;
 if !paths.contains(&launcher)||!paths.contains(&descriptor){return Err("Missing mod descriptors".into());}
 verify(&root,&manifest.files,&raw)?;
 let internal=String::from_utf8(read_bounded(&root,&descriptor,1024*1024)?).map_err(err)?;
 let external=String::from_utf8(read_bounded(&root,&launcher,1024*1024)?).map_err(err)?;
 if external!=format!("{internal}path=\"mod/{id}\"\n"){return Err("Launcher descriptor differs from mod descriptor".into());}
 let replace_paths=internal.lines().filter_map(|line|line.trim().strip_prefix("replace_path=\"").and_then(|v|v.strip_suffix('"')).map(str::to_owned)).collect();
 Ok(PackageReport{id:id.into(),path:root.to_string_lossy().into_owned(),mod_folder:id.into(),launcher_file:launcher,files:manifest.files.len(),bytes:total,replace_paths})
}
#[tauri::command]
pub async fn list_export_packages()->Result<PackageListing,String>{
 tauri::async_runtime::spawn_blocking(||{let output=crate::vanilla_loader::export_browser_root()?;list_at(&output)}).await.map_err(err)?
}
#[tauri::command]
pub async fn verify_export_package(id:String)->Result<PackageReport,String>{
 tauri::async_runtime::spawn_blocking(move||{let output=crate::vanilla_loader::export_browser_root()?;inspect_at(&output,&id)}).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 use std::{path::PathBuf,time::{SystemTime,UNIX_EPOCH}};
 fn fixture()->PathBuf{
  let root=std::env::temp_dir().join(format!("hoi4-publish-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir(&root).unwrap();fs::canonicalize(root).unwrap()
 }
 fn files()->Vec<(String,Vec<u8>)>{vec![("history/states/Test.txt".into(),b"state={id=1}".to_vec())]}
 #[test]fn verified_publication_preserves_existing_and_manifest(){
  let root=fixture();let p=PathBuf::from(publish(&root,"test","name=\"Test\"\n",files(),||Ok(())).unwrap());
  let manifest:serde_json::Value=serde_json::from_slice(&fs::read(p.join(MANIFEST)).unwrap()).unwrap();
  assert_eq!(manifest["files"].as_array().unwrap().len(),3);
  assert!(p.join("test/descriptor.mod").is_file());assert!(p.join("test.mod").is_file());assert!(!root.join(".test.partial").exists());
  assert!(publish(&root,"test","",files(),||Ok(())).is_err());assert_eq!(fs::read(p.join("test/history/states/Test.txt")).unwrap(),b"state={id=1}");
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn published_inventory_reverification_rejects_missing_extra_and_changed_files(){
  let root=fixture();let id="hoi4_fixture_123";
  let p=std::path::PathBuf::from(publish(&root,id,"name=\"Test\"\n",files(),||Ok(())).unwrap());
  let listing=list_at(&root).unwrap();assert_eq!(listing.entries.len(),1);assert!(listing.entries[0].manifest_present);
  assert_eq!(inspect_at(&root,id).unwrap().files,3);assert!(inspect_at(&root,"../outside").is_err());
  let extra=p.join("extra.txt");fs::write(&extra,b"extra").unwrap();assert!(inspect_at(&root,id).is_err());fs::remove_file(extra).unwrap();
  let target=p.join(id).join("history/states/Test.txt");fs::write(&target,b"state={id=2}").unwrap();assert!(inspect_at(&root,id).is_err());fs::remove_file(target).unwrap();assert!(inspect_at(&root,id).is_err());
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn rejects_changed_source_tampering_and_unsafe_paths(){
  let root=fixture();
  assert!(publish(&root,"test","",files(),||Err("source changed".into())).is_err());assert!(!root.join("test").exists());assert!(!root.join(".test.partial").exists());
  assert!(publish(&root,"test","",files(),||{fs::write(root.join(".test.partial/test/history/states/Test.txt"),b"state={id=2}").map_err(err)}).is_err());assert!(!root.join("test").exists());
  for path in ["../outside","CON.txt","map/aux","map/name. ","descriptor.mod","MAP/x:stream","map/a?b"]{assert!(publish(&root,"test","",vec![(path.into(),vec![1])],||Ok(())).is_err(),"{path}");}
  assert!(!root.join(".test.partial").exists());fs::remove_dir_all(root).unwrap();
 }
}

#[cfg(test)]
mod image_package_tests{
 use super::*;
 #[test]fn gfx_and_portrait_package_detects_pixel_tampering(){let root=std::env::temp_dir().join(format!("hoi4-image-package-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir(&root).unwrap();let root=fs::canonicalize(root).unwrap();let id="hoi4_images_123";let texture="gfx/leaders/editor_characters/test.tga";let gfx="interface/test.gfx";let files=vec![(texture.into(),vec![1,2,3,4]),(gfx.into(),b"spriteTypes={}".to_vec())];let result=publish(&root,id,"name=\"Image fixture\"\n",files,||Ok(())).unwrap();assert_eq!(inspect_at(&root,id).unwrap().files,4);let target=std::path::PathBuf::from(result).join(id).join(texture);fs::write(target,[1,2,4,3]).unwrap();assert!(inspect_at(&root,id).is_err());fs::remove_dir_all(root).unwrap();}
}
