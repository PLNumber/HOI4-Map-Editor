//! Export only modified existing state files to a fresh local mod package.
use serde::Deserialize;
use std::{collections::{HashSet,BTreeMap},fs,io::Write,path::{Path,PathBuf},time::{SystemTime,UNIX_EPOCH}};
#[derive(Deserialize)]
pub struct StateChange { source:String, original:String, modified:String, #[serde(default)] state_id:u32, #[serde(default)] names:Vec<NameOverride> }
#[derive(Deserialize)]
struct NameOverride { language:String, value:String, #[serde(default)] province_id:Option<u32> }
const LANGUAGES:&[&str]=&["english","korean","japanese","simp_chinese","german","french","spanish","russian","polish","braz_por"];
fn valid_name(value:&str)->bool{
 !value.is_empty()&&value.trim()==value&&value.chars().count()<=160&&!value.chars().any(|c|c.is_control()||matches!(c,'"'|'\\'|'$'|'['|']'|'§'))
}
fn localisation_files(source:&Path,changes:&[StateChange])->Result<BTreeMap<String,String>,String>{
 let mut files:BTreeMap<String,String>=BTreeMap::new();let mut seen=HashSet::new();
 for c in changes{if c.names.is_empty(){continue;}
 let (id,members)=crate::vanilla_loader::export_state_membership(&c.modified)?;
 if id!=c.state_id{return Err("Localisation state ID mismatch".into());}
 for n in &c.names{
  let (prefix,stem,target)=match n.province_id{Some(p) if p>0&&members.contains(&p)=>("VICTORY_POINTS","victory_points",p),Some(_)=>return Err("Victory point name outside state".into()),None=>("STATE","state_names",id)};
  if id==0||!LANGUAGES.contains(&n.language.as_str())||!valid_name(&n.value)||!seen.insert((n.language.clone(),prefix,target)){return Err("Invalid or duplicate localisation override".into());}
  let lang=&n.language;
  let original=source.join("localisation").join(lang).join(format!("{stem}_l_{lang}.yml"));
  if !fs::canonicalize(&original).map_err(|e|e.to_string())?.starts_with(source)||!original.is_file(){return Err("Language source unavailable".into());}
  let body=files.entry(lang.clone()).or_insert_with(||format!("\u{feff}l_{lang}:\n"));
  body.push_str(&format!(" {prefix}_{target}:0 \"{}\"\n",n.value));
 }}
 Ok(files)
}
fn validate_membership(changes:&[StateChange])->Result<(),String>{
 let mut before=HashSet::new();let mut after=HashSet::new();let mut ids=HashSet::new();
 for c in changes{
  let (id,a)=crate::vanilla_loader::export_state_membership(&c.original)?;
  let (new_id,b)=crate::vanilla_loader::export_state_membership(&c.modified)?;
  if id!=new_id||id!=c.state_id||!ids.insert(id)||a.is_empty()||b.is_empty(){return Err("Invalid state membership transaction".into());}
  for p in a{if p==0||!before.insert(p){return Err("Duplicate original province membership".into());}}
  for p in b{if p==0||!after.insert(p){return Err("Duplicate modified province membership".into());}}
 }
 if before!=after{return Err("Province membership must be conserved across changed states".into());}
 Ok(())
}
fn filename(source:&str)->Result<&str,String>{
 let name=source.strip_prefix("history/states/").ok_or("Only existing state files may be exported")?;
 if name.is_empty()||!name.ends_with(".txt")||name.contains(['/', '\\', ':','\0'])||name.chars().any(char::is_control)||name=="."||name==".." {return Err("Invalid state filename".into());}
 Ok(name)
}
fn create_file(path:&Path,bytes:&[u8])->Result<(),String>{
 let mut f=fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|e|e.to_string())?;
 f.write_all(bytes).and_then(|_|f.sync_all()).map_err(|e|e.to_string())
}
fn export(data:&Path,source:&Path,changes:Vec<StateChange>)->Result<String,String>{
 if changes.is_empty()||changes.len()>5000{return Err("No changes or too many changed states".into());}
 let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
 let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
 let states=fs::canonicalize(source.join("history/states")).map_err(|e|format!("Original state folder required: {e}"))?;
 if !states.starts_with(&source){return Err("State folder outside game source".into());}
 let mut names=HashSet::new();let mut total=0usize;
 for c in &changes{
  let name=filename(&c.source)?;
  if !names.insert(name.to_lowercase()){return Err("Duplicate export file".into());}
  total=total.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if total>40*1024*1024{return Err("Export request too large".into());}
  if (c.original==c.modified&&c.names.is_empty())||c.modified.is_empty(){return Err("Unchanged or empty state file".into());}
  let p=fs::canonicalize(states.join(name)).map_err(|e|format!("Missing original {name}: {e}"))?;
  if p.parent()!=Some(states.as_path())||!p.is_file(){return Err("Invalid original state path".into());}
  if fs::read(&p).map_err(|e|e.to_string())?!=c.original.as_bytes(){return Err(format!("Original source differs from loaded bundle: {name}. Reimport before exporting."));}
 }
 validate_membership(&changes)?;
 let localisation=localisation_files(&source,&changes)?;
 let dir=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
 let slug=format!("hoi4_map_edit_{}_{stamp}",std::process::id());
 let package=dir.join(&slug);fs::create_dir(&package).map_err(|e|e.to_string())?;
 let result=(||{
  let mod_dir=package.join(&slug);
  fs::create_dir_all(mod_dir.join("history/states")).map_err(|e|e.to_string())?;
  for c in &changes{if c.original!=c.modified{create_file(&mod_dir.join("history/states").join(filename(&c.source)?),c.modified.as_bytes())?;}}
  for (lang,body) in &localisation{let folder=mod_dir.join("localisation").join(lang).join("replace");fs::create_dir_all(&folder).map_err(|e|e.to_string())?;create_file(&folder.join(format!("{slug}_l_{lang}.yml")),body.as_bytes())?;}
  let descriptor=format!("name=\"HOI4 Map Edit {stamp}\"\ntags={{\n\t\"Map\"\n}}\n");
  create_file(&mod_dir.join("descriptor.mod"),descriptor.as_bytes())?;
  create_file(&package.join(format!("{slug}.mod")),format!("{descriptor}path=\"mod/{slug}\"\n").as_bytes())?;
  Ok(package.to_string_lossy().into_owned())
 })();
 if result.is_err(){let _=fs::remove_dir_all(&package);}
 result
}
#[tauri::command]
pub async fn export_state_changes(changes:Vec<StateChange>)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(||{let (data,source)=crate::vanilla_loader::export_roots()?;export(&data,&source,changes)})
 .await.map_err(|e|format!("Export task failed: {e}"))?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn name_validation(){
  assert!(valid_name("서울"));assert!(valid_name("São Paulo"));assert!(!valid_name("a\nb"));assert!(!valid_name("$KEY$"));assert!(!valid_name("a\"b"));
 }
 #[test]fn paths(){assert_eq!(filename("history/states/1-Test.txt").unwrap(),"1-Test.txt");for p in ["../x.txt","history/states/../x.txt","history/states/a\\b.txt","history/states/C:x.txt"]{assert!(filename(p).is_err());}}
 #[test]fn export_preserves_original_and_rejects_stale(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-export-test-{}-{stamp}",std::process::id()));
  let game=root.join("game");let data=root.join("app");fs::create_dir_all(&data).unwrap();let source=game.join("history/states/1-Test.txt");fs::create_dir_all(source.parent().unwrap()).unwrap();fs::write(&source,"state={id=1 manpower=10 provinces={10}}").unwrap();
  let change=|original:&str|StateChange{source:"history/states/1-Test.txt".into(),original:original.into(),modified:"state={id=1 manpower=20 provinces={10}}".into(),state_id:1,names:vec![]};
  assert!(export(&data,&game,vec![change("stale")]).is_err());let p=PathBuf::from(export(&data,&game,vec![change("state={id=1 manpower=10 provinces={10}}")]).unwrap());
  let slug=p.file_name().unwrap().to_str().unwrap();assert_eq!(fs::read_to_string(p.join(slug).join("history/states/1-Test.txt")).unwrap(),"state={id=1 manpower=20 provinces={10}}");
  assert_eq!(fs::read_to_string(&source).unwrap(),"state={id=1 manpower=10 provinces={10}}");assert!(p.join(format!("{slug}.mod")).is_file());fs::remove_dir_all(root).unwrap();
 }
}
