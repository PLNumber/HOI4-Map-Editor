//! Bounded standalone native script package, not engine semantic validation.
use serde::Deserialize;
use std::{fs,path::Path,time::{SystemTime,UNIX_EPOCH}};
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct SharedExportRequest{path:String,id:String,original:String,replacement:String,expected:String}
fn valid_target(path:&str,id:&str)->bool{
 let p:Vec<_>=path.split('/').collect();
 p.len()==3&&p[0]=="common"&&matches!(p[1],"scripted_effects"|"scripted_triggers"|"dynamic_modifiers")
 &&p[2].ends_with(".txt")&&!p[2].starts_with('.')&&p[2].bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b' '|b'-'))
 &&!id.is_empty()&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')
}
fn block_span(raw:&str,id:&str)->Result<(usize,usize),String>{
 let ts=crate::province_create::spans(raw)?;
 let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut found=None;let mut start=None;
 for (i,&(a,b)) in ts.iter().enumerate(){
  let value=&raw[a..b];
  if depth==0&&value==id&&token(i+1)==Some("="){
   if token(i+2)!=Some("{")||found.is_some()||start.is_some(){return Err("Ambiguous or unsupported shared script identity".into());}
   start=Some(a);
  }
  match value{
   "{"=>{depth+=1;if depth>128{return Err("Script nesting limit".into());}},
   "}"=>{depth=depth.checked_sub(1).ok_or("Unexpected closing brace")?;if depth==0{if let Some(a)=start.take(){found=Some((a,b));}}},
   _=>{}
  }
 }
 if depth!=0||start.is_some(){return Err("Unclosed script block".into());}
 found.ok_or("Shared script identity not found".into())
}
fn prepare(root:&Path,r:&SharedExportRequest)->Result<String,String>{
 if !valid_target(&r.path,&r.id)||[r.original.len(),r.replacement.len(),r.expected.len()].iter().any(|&n|n>16*1024*1024){return Err("Invalid or oversized shared script export".into());}
 let actual=crate::physical_sources::read_text(root,&r.path)?;
 if actual!=r.original{return Err("Shared script source changed".into());}
 let (a,b)=block_span(&actual,&r.id)?;
 let (x,y)=block_span(&r.replacement,&r.id)?;
 if x!=0||y!=r.replacement.len(){return Err("Replacement must be exactly one named block".into());}
 // Ensure independent native replay matches the frontend preview exactly.
 let next=format!("{}{}{}",&actual[..a],r.replacement,&actual[b..]);
 if next!=r.expected||next==actual{return Err("Preview mismatch or no changes".into());}
 block_span(&next,&r.id)?;
 Ok(next)
}
#[tauri::command]
pub async fn export_shared_script(request:SharedExportRequest)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;
  let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
  let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
  let text=prepare(&source,&request)?;
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
  let slug=format!("hoi4_script_{}_{stamp}",std::process::id());
  let output=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
  let descriptor=format!("name=\"HOI4 Script {stamp}\"\n");
  crate::export_package::publish(&output,&slug,&descriptor,vec![(request.path.clone(),text.clone().into_bytes())],||{
   crate::vanilla_loader::verify_export_roots(&root,&source)?;
   if prepare(&source,&request)?!=text{return Err("Source changed during export".into());}Ok(())
  })
 }).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn exact_block_preserves_neighbours_and_rejects_ambiguous(){
  let raw="# c\n@v = 1\nfoo = { if = { x > 2 } }\nbar = {}\n";
  let (a,b)=block_span(raw,"foo").unwrap();assert_eq!(&raw[a..b],"foo = { if = { x > 2 } }");
  assert!(block_span("foo={} foo={}","foo").is_err());
  assert!(block_span("foo={","foo").is_err());
  assert!(block_span("foo={} }","foo").is_err());
  assert!(!valid_target("common/on_actions/test.txt","foo"));
  assert!(!valid_target("common/scripted_effects/../x.txt","foo"));
 }
 #[test]fn exact_replay_and_stale_guard(){
  let root=std::env::temp_dir().join(format!("hoi4-shared-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  let path="common/scripted_effects/test.txt";fs::create_dir_all(root.join("common/scripted_effects")).unwrap();
  let original="foo = { a = yes }\nbar = {}\n";fs::write(root.join(path),original).unwrap();
  let mut r=SharedExportRequest{path:path.into(),id:"foo".into(),original:original.into(),replacement:"foo = { a = no }".into(),expected:original.replace("yes","no")};
  assert_eq!(prepare(&root,&r).unwrap(),r.expected);assert_eq!(fs::read_to_string(root.join(path)).unwrap(),original);
  r.replacement.push_str(" bar = {}");assert!(prepare(&root,&r).is_err());r.replacement="foo = { a = no }".into();
  fs::write(root.join(path),"foo={}").unwrap();assert!(prepare(&root,&r).is_err());fs::remove_dir_all(root).unwrap();
 }
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct NewSharedRequest{domain:String,id:String,raw:String}
fn new_path(r:&NewSharedRequest)->Result<String,String>{
 if !matches!(r.domain.as_str(),"scripted_effects"|"scripted_triggers"|"dynamic_modifiers")||r.id.len()>96||!r.id.as_bytes().first().is_some_and(|b|b.is_ascii_alphabetic()||*b==b'_')||!r.id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')||r.raw.len()>1024*1024{return Err("Invalid new script request".into());}
 let (a,b)=block_span(&r.raw,&r.id)?;
 if a!=0||b!=r.raw.len(){return Err("Expected exactly one named block".into());}
 Ok(format!("common/{}/hoi4_editor_{}.txt",r.domain,r.id))
}
fn prepare_new(root:&Path,r:&NewSharedRequest)->Result<String,String>{
 let path=new_path(r)?;
 let index=crate::physical_sources::inventory(root)?;
 if !index.warnings.is_empty(){return Err("Incomplete physical inventory; creation blocked".into());}
 let mut count=0usize;let mut bytes=0u64;
 for f in index.files{
  if f.path.eq_ignore_ascii_case(&path){return Err("New native path already exists".into());}
  let lower=f.path.to_ascii_lowercase();
  if !lower.ends_with(".txt")||!["common/scripted_effects/","common/scripted_triggers/","common/dynamic_modifiers/","common/on_actions/"].iter().any(|p|lower.starts_with(*p)){continue;}
  count+=1;bytes=bytes.checked_add(f.bytes).ok_or("Script scan overflow")?;
  if count>5000||bytes>160*1024*1024{return Err("Loose script scan limit exceeded".into());}
  let raw=crate::physical_sources::read_text(root,&f.path)?;
  let spans=crate::province_create::spans(&raw)?;
  // Conservative token collision check, even in a different supported domain.
  if spans.iter().any(|&(a,b)|raw[a..b].trim_matches('"').eq_ignore_ascii_case(&r.id)){return Err(format!("Existing script token candidate: {}",f.path));}
 }
 if count==0{return Err("No loose script source files found".into());}
 Ok(path)
}
#[tauri::command]
pub async fn export_new_shared_script(request:NewSharedRequest)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;
  let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
  let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
  let path=prepare_new(&source,&request)?;
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
  let slug=format!("hoi4_script_{}_{stamp}",std::process::id());
  let output=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
  let descriptor=format!("name=\"HOI4 Script {stamp}\"\n");
  crate::export_package::publish(&output,&slug,&descriptor,vec![(path.clone(),request.raw.clone().into_bytes())],||{
   crate::vanilla_loader::verify_export_roots(&root,&source)?;
   if prepare_new(&source,&request)?!=path{return Err("Source changed during export".into());}Ok(())
  })
 }).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod new_tests{
 use super::*;
 #[test]fn creation_never_overwrites_and_checks_loose_tokens(){
  let root=std::env::temp_dir().join(format!("hoi4-new-script-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  let dir=root.join("common/scripted_effects");fs::create_dir_all(&dir).unwrap();
  fs::write(dir.join("base.txt"),"existing = { x = yes }").unwrap();
  let mut r=NewSharedRequest{domain:"scripted_effects".into(),id:"custom_new".into(),raw:"custom_new = { x = yes }".into()};
  assert_eq!(prepare_new(&root,&r).unwrap(),"common/scripted_effects/hoi4_editor_custom_new.txt");
  assert_eq!(fs::read_dir(&dir).unwrap().count(),1);
  r.id="EXISTING".into();r.raw="EXISTING = {}".into();assert!(prepare_new(&root,&r).is_err());
  r.id="custom_new".into();r.raw="custom_new = {} other = {}".into();assert!(prepare_new(&root,&r).is_err());
  r.raw="custom_new = {}".into();fs::write(dir.join("hoi4_editor_custom_new.txt"),"unrelated = {}").unwrap();assert!(prepare_new(&root,&r).is_err());
  fs::remove_dir_all(root).unwrap();
 }
}

// Prepare all draft outputs without writing. This contract is for integration with
// the existing journal/checkpoint/export pipeline; no automatic publishing here.
#[derive(Deserialize)]
#[serde(tag="kind",content="request",rename_all="lowercase",deny_unknown_fields)]
pub enum SharedScriptDraft{Replace(SharedExportRequest),Create(NewSharedRequest)}
pub(crate) fn integrated_shared_files(root:&Path,drafts:&[SharedScriptDraft])->Result<Vec<(String,Vec<u8>)>,String>{
 if drafts.len()>16{return Err("Shared script draft count limit".into());}
 let mut paths=std::collections::BTreeSet::new();let mut ids=std::collections::BTreeSet::new();
 let mut bytes=0usize;let mut files=Vec::new();
 for draft in drafts{
  let (path,id,text,cost)=match draft{
   SharedScriptDraft::Replace(r)=>(r.path.clone(),r.id.as_str(),prepare(root,r)?,r.original.len().saturating_add(r.replacement.len()).saturating_add(r.expected.len())),
   SharedScriptDraft::Create(r)=>(prepare_new(root,r)?,r.id.as_str(),r.raw.clone(),r.raw.len())
  };
  if !paths.insert(path.to_ascii_lowercase())||!ids.insert(id.to_ascii_lowercase()){return Err("Conflicting shared script draft path or identity".into());}
  bytes=bytes.checked_add(cost).ok_or("Shared draft size overflow")?;
  if bytes>24*1024*1024{return Err("Shared script draft byte limit".into());}
  files.push((path,text.into_bytes()));
 }
 files.sort_by(|a,b|a.0.cmp(&b.0));
 Ok(files)
}
#[tauri::command]
pub async fn preflight_shared_script_batch(drafts:Vec<SharedScriptDraft>)->Result<(),String>{
 tauri::async_runtime::spawn_blocking(move||{integrated_shared_files(&crate::vanilla_loader::source_root()?,&drafts)?;Ok(())}).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod integrated_tests{
 use super::*;
 #[test]fn mixed_batch_is_read_only_and_detects_conflicting_drafts(){
  let root=std::env::temp_dir().join(format!("hoi4-shared-batch-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("common/scripted_effects")).unwrap();
  let path="common/scripted_effects/base.txt";let raw="old_id = { x = yes }\nkeep = {}";fs::write(root.join(path),raw).unwrap();
  let change=||SharedScriptDraft::Replace(SharedExportRequest{path:path.into(),id:"old_id".into(),original:raw.into(),replacement:"old_id = { x = no }".into(),expected:raw.replace("yes","no")});
  let create=||SharedScriptDraft::Create(NewSharedRequest{domain:"scripted_effects".into(),id:"new_id".into(),raw:"new_id = { x = yes }".into()});
  let files=integrated_shared_files(&root,&[change(),create()]).unwrap();assert_eq!(files.len(),2);
  assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);assert!(!root.join("common/scripted_effects/hoi4_editor_new_id.txt").exists());
  assert!(integrated_shared_files(&root,&[change(),change()]).is_err());assert!(integrated_shared_files(&root,&[create(),create()]).is_err());
  fs::write(root.join(path),"old_id = {}").unwrap();assert!(integrated_shared_files(&root,&[change()]).is_err());
  fs::remove_dir_all(root).unwrap();
 }
}
