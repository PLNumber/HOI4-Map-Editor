//! Conservative existing-country migration. The lexical audit is a blocker,
//! not permission to globally replace arbitrary IDs or text.
use crate::{country_dependencies::{scan,remaining_reference_count,reviewable_identifiers},mod_export::{country_scalar_span,country_history_tag,direct_plain_block,create_file},country_flags::valid_copy_tga};
use serde::Serialize;
use sha2::{Digest,Sha256};
use std::{collections::{BTreeMap,BTreeSet},fs,io::Read,path::Path,time::{SystemTime,UNIX_EPOCH}};
const MAX_FILE:u64=16*1024*1024;
const MAX_PACKAGE:usize=160*1024*1024;
const MAX_FILES:usize=5000;
#[derive(Serialize)]
struct ReviewCandidate{id:String,path:String,token:String,count:usize,retained:bool}
#[derive(Serialize)]
pub struct RenamePreview{source:String,target:String,files:Vec<String>,file_count:usize,history_files:usize,blockers:Vec<String>,blocker_count:usize,digest:Option<String>,review_candidates:Vec<ReviewCandidate>}
struct Plan{preview:RenamePreview,files:BTreeMap<String,Vec<u8>>,bytes:usize}
impl Plan{
 fn new(old:&str,new:&str)->Self{Self{preview:RenamePreview{source:old.into(),target:new.into(),files:vec![],file_count:0,history_files:0,blockers:vec![],blocker_count:0,digest:None,review_candidates:vec![]},files:BTreeMap::new(),bytes:0}}
 fn block(&mut self,message:String){self.preview.blocker_count+=1;if self.preview.blockers.len()<250{self.preview.blockers.push(message);}}
 fn add(&mut self,path:String,bytes:Vec<u8>,changed:bool)->Result<(),String>{
  safe_relative(&path)?;self.bytes=self.bytes.checked_add(bytes.len()).ok_or("Package size overflow")?;
  if self.bytes>MAX_PACKAGE||self.files.len()>=MAX_FILES||self.files.keys().any(|p|p.eq_ignore_ascii_case(&path)){return Err("Package limit or duplicate output path".into());}
  if changed&&self.preview.files.len()<1000{self.preview.files.push(path.clone());}
  self.files.insert(path,bytes);Ok(())
 }
 fn finish(&mut self){
  self.preview.file_count=self.files.len();
  if self.preview.blocker_count>0{return;}
  let mut h=Sha256::new();
  h.update(self.preview.source.as_bytes());h.update(self.preview.target.as_bytes());
  for(path,bytes)in &self.files{h.update((path.len() as u64).to_le_bytes());h.update(path.as_bytes());h.update((bytes.len() as u64).to_le_bytes());h.update(bytes);}
  // Pin each explicit retention decision even if that file has no output patch.
  for c in self.preview.review_candidates.iter().filter(|c|c.retained){h.update(c.id.as_bytes());}
  self.preview.digest=Some(h.finalize().iter().map(|b|format!("{b:02x}")).collect::<Vec<_>>().join(""));
 }
}
fn safe_relative(path:&str)->Result<(),String>{
 if path.is_empty()||path.contains(['\\',':','\0','\r','\n'])||path.split('/').any(|c|c.is_empty()||c=="."||c==".."||c.ends_with(['.',' '])){return Err("Unsafe source or output path".into());}Ok(())
}
fn read_file(root:&Path,rel:&str,limit:u64)->Result<Vec<u8>,String>{
 safe_relative(rel)?;let requested=root.join(rel);
 let m=fs::symlink_metadata(&requested).map_err(|e|e.to_string())?;
 let p=fs::canonicalize(&requested).map_err(|e|e.to_string())?;
 if !m.is_file()||m.file_type().is_symlink()||!p.starts_with(root)||m.len()>limit{return Err(format!("Unsafe or excessive source: {rel}"));}
 let mut bytes=Vec::new();fs::File::open(p).map_err(|e|e.to_string())?.take(limit+1).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
 if bytes.len() as u64>limit{return Err("Source grew beyond limit".into());}Ok(bytes)
}
fn read_text(root:&Path,rel:&str)->Result<String,String>{String::from_utf8(read_file(root,rel,MAX_FILE)?).map_err(|_|format!("Non-UTF8 source: {rel}"))}
fn flat_paths(root:&Path,dir:&str)->Result<Vec<String>,String>{
 let path=root.join(dir);let resolved=fs::canonicalize(&path).map_err(|e|e.to_string())?;
 if !resolved.starts_with(root)||!resolved.is_dir()||fs::symlink_metadata(&path).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Unsafe source folder".into());}
 let mut result=Vec::new();let mut seen=BTreeSet::new();
 for entry in fs::read_dir(&resolved).map_err(|e|e.to_string())?{
  let e=entry.map_err(|e|e.to_string())?;let ty=e.file_type().map_err(|e|e.to_string())?;
  let n=e.file_name().into_string().map_err(|_|"Non-UTF8 source name")?;
  // replace_path must not silently discard unrecognised content.
  if !ty.is_file()||!n.to_ascii_lowercase().ends_with(".txt")||!seen.insert(n.to_ascii_lowercase())||result.len()>=MAX_FILES{return Err(format!("Non-flat, non-text or ambiguous source directory: {dir}"));}
  let rel=format!("{dir}/{n}");safe_relative(&rel)?;result.push(rel);
 }
 result.sort();Ok(result)
}
fn valid_pair(old:&str,new:&str)->bool{old!=new&&old.len()==3&&old.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit())&&crate::mod_export::valid_new_country_tag(new)}
fn rename_key(raw:&str,old:&str,new:&str)->Result<String,String>{
 let ts=crate::province_create::spans(raw)?;let mut depth=0usize;let mut found=None;
 for(i,&(a,b))in ts.iter().enumerate(){
  match &raw[a..b]{
   "{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced country definition")?,
   k if depth==0&&k==old&&i.checked_sub(1).and_then(|j|ts.get(j)).is_none_or(|&(x,y)|&raw[x..y]!="=")=>{
    if found.is_some()||ts.get(i+1).is_none_or(|&(x,y)|&raw[x..y]!="="){return Err("Ambiguous country key".into());}found=Some((a,b));
   },_=>{}
  }
 }
 if depth!=0{return Err("Unbalanced country definition".into());}
 let(a,b)=found.ok_or("Missing country key")?;let mut next=raw.to_owned();next.replace_range(a..b,new);Ok(next)
}
fn patch_typed_references(raw:&str,old:&str,new:&str,state:bool)->Result<String,String>{
 let ts=crate::province_create::spans(raw)?;let mut spans=Vec::new();let mut depth=0usize;
 for(i,&(a,b))in ts.iter().enumerate(){
  let value=&raw[a..b];match value{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced script")?,_=>{}}
  if value!=old&&value!=format!("\"{old}\""){continue;}
  if i<2||&raw[ts[i-1].0..ts[i-1].1]!="="||ts.get(i+1).is_some_and(|&(x,y)|&raw[x..y]=="{"){continue;}
  let key=&raw[ts[i-2].0..ts[i-2].1];
  let common=matches!(key,"tag"|"original_tag"|"has_war_with"|"is_in_faction_with"|"is_subject_of"|"has_non_aggression_pact_with"|"exists");
  let state_key=state&&matches!(key,"owner"|"controller"|"add_core_of"|"remove_core_of"|"add_claim_by"|"remove_claim_by");
  if common||state_key{spans.push((a,b,value.starts_with('"')));}
 }
 if depth!=0{return Err("Unbalanced script".into());}
 let mut next=raw.to_owned();for(a,b,quoted)in spans.into_iter().rev(){let value=if quoted{format!("\"{new}\"")}else{new.into()};next.replace_range(a..b,&value);}Ok(next)
}
fn patch_state(raw:&str,old:&str,new:&str)->Result<String,String>{
 let(s,e)=direct_plain_block(raw,"state")?.ok_or("Missing state block")?;
 let Some((a,b))=direct_plain_block(&raw[s..e],"history")?else{return Ok(raw.into());};
 let start=s+a;let end=s+b;let mut next=raw.to_owned();
 next.replace_range(start..end,&patch_typed_references(&raw[start..end],old,new,true)?);
 if crate::vanilla_loader::export_state_membership(raw)?!=crate::vanilla_loader::export_state_membership(&next)?{return Err("State membership changed".into());}
 Ok(next)
}
fn country_loc_path(path:&str)->bool{
 let Some(rest)=path.strip_prefix("localisation/")else{return false;};
 let Some((lang,_))=rest.split_once('/')else{return false;};
 let name=rest.rsplit('/').next().unwrap_or("");
 ["countries","country_names","parties","party_names"].iter().any(|stem|{let suffix=format!("{stem}_l_{lang}.yml");name==suffix||name.ends_with(&format!("_{suffix}"))})
}
fn patch_loc(raw:&str,old:&str,new:&str)->Result<String,String>{
 let mut out=String::with_capacity(raw.len());let mut keys=BTreeSet::new();
 for line in raw.split_inclusive('\n'){
  let trimmed=line.trim_start_matches('\u{feff}').trim_start();let start=line.len()-trimmed.len();
  if let Some((key,_))=trimmed.split_once(':'){
   if (key==old||key.starts_with(&format!("{old}_")))&&key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){
    if !keys.insert(key){return Err("Duplicate country localisation key".into());}
    out.push_str(&line[..start]);out.push_str(new);out.push_str(&line[start+old.len()..]);continue;
   }
  }
  out.push_str(line);
 }
 Ok(out)
}
fn flag_target(path:&str,old:&str,new:&str)->Option<(String,String,u16,u16)>{
 let rest=path.strip_prefix("gfx/flags/")?;
 let(dir,file,w,h)=if let Some(f)=rest.strip_prefix("medium/"){("medium/",f,41,26)}else if let Some(f)=rest.strip_prefix("small/"){("small/",f,10,7)}else{("",rest,82,52)};
 let stem=file.strip_suffix(".tga")?;
 if stem.len()>100||!(stem==old||stem.starts_with(&format!("{old}_")))||!stem.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return None;}
 Some((format!("gfx/flags/{dir}{new}{}.tga",&stem[old.len()..]),stem.into(),w,h))
}
fn review_scope(path:&str)->bool{
 ["events/","decisions/","common/decisions/","common/national_focus/","common/ideas/","common/characters/","common/scripted_effects/","common/scripted_triggers/"].iter().any(|prefix|path.starts_with(*prefix))&&path.ends_with(".txt")
}
fn review_id(old:&str,new:&str,path:&str,raw:&str,token:&str)->String{
 let mut h=Sha256::new();
 for value in [old,new,path,raw,token]{h.update((value.len() as u64).to_le_bytes());h.update(value.as_bytes());}
 h.finalize().iter().map(|b|format!("{b:02x}")).collect::<Vec<_>>().join("")
}
#[cfg(test)]
fn prepare(root:&Path,old:&str,new:&str)->Result<Plan,String>{prepare_reviewed(root,old,new,&[])}
fn prepare_reviewed(root:&Path,old:&str,new:&str,retained:&[String])->Result<Plan,String>{
 if retained.len()>1000||retained.iter().any(|s|s.len()!=64||!s.bytes().all(|b|b.is_ascii_digit()||matches!(b,b'a'..=b'f'))){return Err("Invalid retention decision IDs".into());}
 let requested:BTreeSet<_>=retained.iter().cloned().collect();
 if requested.len()!=retained.len(){return Err("Duplicate retention decisions".into());}
 let mut used=BTreeSet::new();
 let canonical=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let root=canonical.as_path();
 if !valid_pair(old,new){return Err("Choose distinct valid country tags".into());}
 let mut p=Plan::new(old,new);
 let original=scan(root,old)?;let target=scan(root,new)?;
 for (label,report) in [("Original",&original),("Target",&target)]{
  if report.truncated||report.limited||report.issue_count>0||report.hits.len()!=report.total_hits{p.block(format!("{label} reference scan incomplete: {} issues, {} retained / {} total",report.issue_count,report.hits.len(),report.total_hits));for issue in &report.issues{p.block(issue.clone());}}
 }
 if target.total_hits>0{p.block(format!("Target tag has {} existing lexical candidates",target.total_hits));for h in target.hits.iter().take(30){p.block(format!("Target candidate: {}: {}",h.path,h.token));}}
 if p.preview.blocker_count>0{p.finish();return Ok(p);}
 let tag_paths=flat_paths(root,"common/country_tags")?;
 let mut registration=None;
 for rel in tag_paths{
  let raw=read_text(root,&rel)?;
  let dynamic=crate::mod_export::dynamic_country_registration(&raw)?;
  if let Some((a,b))=country_scalar_span(&raw,old)?{
   if dynamic{return Err("Dynamic country registration cannot be renamed".into());}
   if registration.is_some(){return Err("Duplicate original country tag".into());}
   let value=&raw[a..b];let relative=value.strip_prefix('"').and_then(|v|v.strip_suffix('"')).ok_or("Unsupported country definition path")?;
   if !relative.starts_with("countries/"){return Err("Invalid country definition path".into());}
   read_text(root,&format!("common/{relative}"))?;
   registration=Some((rel,raw));
  }
 }
 let(reg_path,reg_raw)=registration.ok_or("Original country tag not registered")?;
 let history=flat_paths(root,"history/countries")?;
 let matching:Vec<_>=history.iter().filter(|rel|country_history_tag(rel.rsplit('/').next().unwrap_or("")).as_deref()==Some(old)).collect();
 if matching.len()!=1{return Err("Original country must have exactly one history file".into());}
 let old_history=matching[0].clone();
 let old_name=old_history.rsplit('/').next().ok_or("Missing history filename")?;
 if !old_name.starts_with(old){return Err("Original history filename case is ambiguous".into());}
 let new_history=format!("history/countries/{new}{}",&old_name[old.len()..]);
 let mut handled=BTreeSet::new();
 let next=rename_key(&reg_raw,old,new)?;
 if remaining_reference_count(&next,old)>0{p.block(format!("Unresolved tag references in {reg_path}"));}
 if original.hits.iter().any(|h|h.path==reg_path&&h.kind=="path"){p.block(format!("Unsupported registration filename: {reg_path}"));}
 p.add(reg_path.clone(),next.into_bytes(),true)?;handled.insert(reg_path);
 for rel in history{
  let raw=read_text(root,&rel)?;
  let next=patch_typed_references(&raw,old,new,false)?;
  if remaining_reference_count(&next,old)>0{p.block(format!("Unresolved history references: {rel}"));}
  let renamed=rel==old_history;
  if original.hits.iter().any(|h|h.path==rel&&h.kind=="path")&&!renamed{p.block(format!("Unsupported country history filename: {rel}"));}
  if renamed&&remaining_reference_count(&new_history,old)>0{p.block(format!("Original tag remains in history filename: {new_history}"));}
  let output=if renamed{new_history.clone()}else{rel.clone()};
  if renamed&&fs::symlink_metadata(root.join(&output)).is_ok(){return Err("Destination history file already exists".into());}
  p.add(output,next.as_bytes().to_vec(),renamed||next!=raw)?;
  p.preview.history_files+=1;handled.insert(rel);
 }
 let mut flag_counts:BTreeMap<String,usize>=BTreeMap::new();
 let candidates:BTreeSet<_>=original.hits.iter().map(|h|h.path.clone()).collect();
 for rel in candidates{
  if handled.contains(&rel){continue;}
  if let Some((output,stem,w,h))=flag_target(&rel,old,new){
   let bytes=read_file(root,&rel,1024*1024)?;
   if !valid_copy_tga(&bytes,w,h){p.block(format!("Invalid flag data: {rel}"));continue;}
   if fs::symlink_metadata(root.join(&output)).is_ok(){p.block(format!("Destination flag already exists: {output}"));continue;}
   if remaining_reference_count(&output,old)>0{p.block(format!("Original tag remains in destination flag: {output}"));continue;}
   *flag_counts.entry(stem).or_default()+=1;p.add(output,bytes,true)?;continue;
  }
  if original.hits.iter().any(|h|h.path==rel&&h.kind=="path"){p.block(format!("Unresolved path reference: {rel}"));continue;}
  let allowed_state=rel.starts_with("history/states/")&&rel.ends_with(".txt");
  let allowed_script=(rel.starts_with("events/")||rel.starts_with("common/")||rel.starts_with("decisions/"))&&rel.ends_with(".txt");
  if rel!="common/countries/colors.txt"&&!allowed_state&&!allowed_script&&!country_loc_path(&rel){p.block(format!("Unsupported reference file: {rel}"));continue;}
  let raw=read_text(root,&rel)?;
  let next=if rel=="common/countries/colors.txt"{direct_plain_block(&raw,old)?.ok_or("Unsupported country color block")?;rename_key(&raw,old,new)?}else if allowed_state{patch_state(&raw,old,new)?}else if country_loc_path(&rel){patch_loc(&raw,old,new)?}else{patch_typed_references(&raw,old,new,false)?};
  let mut unresolved=remaining_reference_count(&next,old);
  if allowed_script&&review_scope(&rel){
   for(token,count)in reviewable_identifiers(&next,old){
    if p.preview.review_candidates.len()>=1000{p.block("Retention review candidate limit exceeded".into());break;}
    let id=review_id(old,new,&rel,&raw,&token);
    let retained=requested.contains(&id);
    if retained{used.insert(id.clone());unresolved=unresolved.checked_sub(count).ok_or("Invalid review count")?;}
    p.preview.review_candidates.push(ReviewCandidate{id,path:rel.clone(),token,count,retained});
   }
  }
  if unresolved>0{p.block(format!("{unresolved} unresolved reference candidates: {rel}"));}
  if next!=raw{p.add(rel,next.into_bytes(),true)?;}
 }
 if used!=requested{p.block("Stale or unsupported retention decisions; review current source again".into());}
 if flag_counts.get(old)!=Some(&3){p.block("Original country requires a complete three-size base flag set".into());}
 for(stem,n)in flag_counts{if n!=3{p.block(format!("Incomplete three-size flag variant: {stem}"));}}
 p.finish();Ok(p)
}
fn write_package(data:&Path,root:&Path,plan:Plan)->Result<String,String>{
 if plan.preview.digest.is_none(){return Err("Unresolved country rename blockers".into());}
 let out=crate::vanilla_loader::output_dir(data,root,"exports")?;
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
 let slug=format!("hoi4_rename_{}_{}_{stamp}",plan.preview.source,plan.preview.target);
 let package=out.join(&slug);fs::create_dir(&package).map_err(|e|e.to_string())?;
 let result=(||{let dir=package.join(&slug);
  for(path,bytes)in plan.files{let target=dir.join(path);fs::create_dir_all(target.parent().ok_or("Missing output folder")?).map_err(|e|e.to_string())?;create_file(&target,&bytes)?;}
  let desc=format!("name=\"HOI4 Country Rename {} to {}\"\ntags={{\n \"Alternative History\"\n}}\nreplace_path=\"history/countries\"\n",plan.preview.source,plan.preview.target);
  create_file(&dir.join("descriptor.mod"),desc.as_bytes())?;
  create_file(&package.join(format!("{slug}.mod")),format!("{desc}path=\"mod/{slug}\"\n").as_bytes())?;
  Ok(package.to_string_lossy().into_owned())
 })();
 if result.is_err(){let _=fs::remove_dir_all(&package);}result
}
#[tauri::command]
pub async fn plan_country_rename(old_tag:String,new_tag:String,retained_ids:Option<Vec<String>>)->Result<RenamePreview,String>{
 tauri::async_runtime::spawn_blocking(move||{let(_,root)=crate::vanilla_loader::export_roots()?;Ok(prepare_reviewed(&root,&old_tag,&new_tag,&retained_ids.unwrap_or_default())?.preview)}).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn export_country_rename(old_tag:String,new_tag:String,digest:String,retained_ids:Option<Vec<String>>)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{let(data,root)=crate::vanilla_loader::export_roots()?;let plan=prepare_reviewed(&root,&old_tag,&new_tag,&retained_ids.unwrap_or_default())?;
  if plan.preview.digest.as_deref()!=Some(digest.as_str()){return Err("Rename plan changed or unresolved references remain; preview again".into());}
  write_package(&data,&root,plan)
 }).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn typed_references_preserve_unknown_tokens_and_comments(){
  let raw="\u{feff}owner = AAA # AAA\r\nadd_core_of = AAA\r\n1939.1.1={controller=\"AAA\"} name=\"AAA\" AAA_focus=1";
  let next=patch_typed_references(raw,"AAA","XYZ",true).unwrap();
  assert_eq!(next,"\u{feff}owner = XYZ # AAA\r\nadd_core_of = XYZ\r\n1939.1.1={controller=\"XYZ\"} name=\"AAA\" AAA_focus=1");
  assert_eq!(remaining_reference_count(&next,"AAA"),2);
 }
 #[test]fn declaration_and_localisation_edits_are_span_limited(){
  assert_eq!(rename_key("AAA = \"countries/Test.txt\"\nBBB = \"countries/Other.txt\"","AAA","XYZ").unwrap(),"XYZ = \"countries/Test.txt\"\nBBB = \"countries/Other.txt\"");
  assert!(rename_key("AAA=x AAA=y","AAA","XYZ").is_err());
  assert_eq!(patch_loc("\u{feff}l_english:\r\n AAA:0 \"Test\"\r\n AAA_DEF:0 \"Test\"\r\n BBB:0 \"AAA\"\r\n","AAA","XYZ").unwrap(),"\u{feff}l_english:\r\n XYZ:0 \"Test\"\r\n XYZ_DEF:0 \"Test\"\r\n BBB:0 \"AAA\"\r\n");
  assert!(patch_loc(" AAA:0 \"a\"\n AAA:0 \"b\"","AAA","XYZ").is_err());
  assert!(country_loc_path("localisation/english/replace/TFR_countries_l_english.yml"));assert!(!country_loc_path("localisation/english/focus_l_english.yml"));
 }
 fn fixture()->std::path::PathBuf{
  let root=std::env::temp_dir().join(format!("hoi4-rename-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  for(rel,raw)in [("common/country_tags/00.txt","AAA=\"countries/Test.txt\"\nBBB=\"countries/Other.txt\""),("common/countries/Test.txt","color=rgb {1 2 3}"),("common/countries/Other.txt","color=rgb {4 5 6}"),("common/countries/colors.txt","AAA={color=rgb {1 2 3}}"),("history/countries/AAA - Test.txt","capital=1"),("history/countries/BBB - Other.txt","capital=2"),("history/states/1-Test.txt","state={id=1 provinces={1} history={owner=AAA add_core_of=AAA}}"),("localisation/english/countries_l_english.yml","l_english:\n AAA:0 \"Test\"\n AAA_DEF:0 \"Test\"")]{let path=root.join(rel);fs::create_dir_all(path.parent().unwrap()).unwrap();fs::write(path,raw).unwrap();}
  for(dir,w,h)in [("",82u16,52u16),("medium/",41,26),("small/",10,7)]{let path=root.join(format!("gfx/flags/{dir}AAA.tga"));fs::create_dir_all(path.parent().unwrap()).unwrap();let mut b=vec![0;18+w as usize*h as usize*4];b[2]=2;b[12..14].copy_from_slice(&w.to_le_bytes());b[14..16].copy_from_slice(&h.to_le_bytes());b[16]=32;b[17]=8;fs::write(path,b).unwrap();}
  root
 }
 #[test]fn explicit_retention_is_scoped_pinned_and_never_accepts_bare_or_quoted(){
  let root=fixture();fs::create_dir_all(root.join("events")).unwrap();let path=root.join("events/review.txt");
  fs::write(&path,"foo=AAA_focus\n# AAA_focus\ntag=AAA").unwrap();
  let plan=prepare(&root,"AAA","XYZ").unwrap();assert!(plan.preview.digest.is_none());assert_eq!(plan.preview.review_candidates.len(),1);
  let id=plan.preview.review_candidates[0].id.clone();
  let approved=prepare_reviewed(&root,"AAA","XYZ",&[id.clone()]).unwrap();assert!(approved.preview.digest.is_some(),"{:?}",approved.preview.blockers);
  assert_eq!(std::str::from_utf8(&approved.files["events/review.txt"]).unwrap(),"foo=AAA_focus\n# AAA_focus\ntag=XYZ");
  fs::write(&path,"foo=AAA_focus\n# changed\ntag=AAA").unwrap();assert!(prepare_reviewed(&root,"AAA","XYZ",&[id]).unwrap().preview.digest.is_none());
  fs::write(&path,"foo=AAA_focus name=\"AAA_focus\" other=AAA").unwrap();
  let p=prepare(&root,"AAA","XYZ").unwrap();let id=p.preview.review_candidates[0].id.clone();
  assert!(prepare_reviewed(&root,"AAA","XYZ",&[id]).unwrap().preview.digest.is_none());
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn native_plan_replaces_all_country_history_and_blocks_unresolved(){
  let root=fixture();let p=prepare(&root,"AAA","XYZ").unwrap();
  assert_eq!(p.preview.blocker_count,0,"{:?}",p.preview.blockers);assert!(p.preview.digest.is_some());
  assert!(p.files.contains_key("history/countries/XYZ - Test.txt"));assert!(!p.files.contains_key("history/countries/AAA - Test.txt"));assert!(p.files.contains_key("history/countries/BBB - Other.txt"));assert_eq!(p.preview.history_files,2);
  assert!(String::from_utf8(p.files["history/states/1-Test.txt"].clone()).unwrap().contains("owner=XYZ"));
  assert!(p.files.contains_key("gfx/flags/medium/XYZ.tga"));
  assert_eq!(prepare(&root,"AAA","XYZ").unwrap().preview.digest,p.preview.digest);
  fs::create_dir_all(root.join("events")).unwrap();fs::write(root.join("events/unsafe.txt"),"foo=AAA_focus").unwrap();let p=prepare(&root,"AAA","XYZ").unwrap();assert!(p.preview.digest.is_none());assert!(p.preview.blocker_count>0);
  fs::remove_file(root.join("events/unsafe.txt")).unwrap();fs::write(root.join("events/collision.txt"),"tag=XYZ").unwrap();assert!(prepare(&root,"AAA","XYZ").unwrap().preview.digest.is_none());
  fs::remove_dir_all(root).unwrap();
 }
}
