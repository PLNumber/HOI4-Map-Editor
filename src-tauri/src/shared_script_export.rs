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
