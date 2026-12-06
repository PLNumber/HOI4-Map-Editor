//! Shared staged publication for all native mod package writers.
use serde::Serialize;
use sha2::{Digest,Sha256};
use std::{collections::BTreeSet,fs,io::Read,path::Path};
const MANIFEST:&str="export-manifest.json";
#[derive(Serialize)]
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
 if files.is_empty(){return Err("Empty mod package".into());}
 Ok(())
}
fn scan(root:&Path,dir:&Path,seen:&mut BTreeSet<String>)->Result<(),String>{
 for item in fs::read_dir(dir).map_err(err)?{
  let path=item.map_err(err)?.path();let m=fs::symlink_metadata(&path).map_err(err)?;
  if m.file_type().is_symlink()||fs::canonicalize(&path).map_err(err)?!=path{return Err("Redirected output entry".into());}
  if m.is_dir(){scan(root,&path,seen)?;}
  else if m.is_file(){
   let relative=path.strip_prefix(root).map_err(err)?.components().map(|p|p.as_os_str().to_str().ok_or("Non-UTF8 output path")).collect::<Result<Vec<_>,_>>()?.join("/");
   if !seen.insert(relative){return Err("Duplicate package file".into());}
  }else{return Err("Unexpected output entry type".into());}
 }
 Ok(())
}
fn verify(root:&Path,entries:&[Entry],manifest:&[u8])->Result<(),String>{
 let mut seen=BTreeSet::new();scan(root,root,&mut seen)?;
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
 #[test]fn rejects_changed_source_tampering_and_unsafe_paths(){
  let root=fixture();
  assert!(publish(&root,"test","",files(),||Err("source changed".into())).is_err());assert!(!root.join("test").exists());assert!(!root.join(".test.partial").exists());
  assert!(publish(&root,"test","",files(),||{fs::write(root.join(".test.partial/test/history/states/Test.txt"),b"state={id=2}").map_err(err)}).is_err());assert!(!root.join("test").exists());
  for path in ["../outside","CON.txt","map/aux","map/name. ","descriptor.mod","MAP/x:stream","map/a?b"]{assert!(publish(&root,"test","",vec![(path.into(),vec![1])],||Ok(())).is_err(),"{path}");}
  assert!(!root.join(".test.partial").exists());fs::remove_dir_all(root).unwrap();
 }
}
