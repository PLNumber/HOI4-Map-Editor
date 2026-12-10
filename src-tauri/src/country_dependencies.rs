//! Bounded lexical country dependency discovery. Read-only, no semantic rewrite.
use serde::Serialize;
use std::{collections::BTreeMap,fs,io::Read,path::Path};
const ROOTS:&[&str]=&["common","history","events","decisions","localisation","interface","map","gfx","music","sound","tutorial"];
const MAX_FILES:usize=50000;
const MAX_BYTES:u64=512*1024*1024;
const MAX_FILE:u64=16*1024*1024;
const MAX_HITS:usize=3000;
#[derive(Serialize)]
pub(crate) struct Hit{pub(crate) path:String,pub(crate) line:Option<usize>,pub(crate) column:Option<usize>,pub(crate) kind:&'static str,pub(crate) token:String,classification:&'static str}
#[derive(Serialize)]
pub struct Report{tag:String,roots:Vec<String>,missing:Vec<String>,files:usize,text_files:usize,bytes:u64,pub(crate) total_hits:usize,counts:BTreeMap<&'static str,usize>,pub(crate) hits:Vec<Hit>,pub(crate) issue_count:usize,pub(crate) issues:Vec<String>,pub(crate) truncated:bool,pub(crate) limited:bool}
impl Report{
 fn new(tag:&str)->Self{Self{tag:tag.into(),roots:vec![],missing:vec![],files:0,text_files:0,bytes:0,total_hits:0,counts:["bare_token","quoted_token","identifier_part","path"].into_iter().map(|k|(k,0)).collect(),hits:vec![],issue_count:0,issues:vec![],truncated:false,limited:false}}
 fn issue(&mut self,path:&str,msg:&str){self.issue_count+=1;if self.issues.len()<200{self.issues.push(format!("{path}: {msg}"));}}
 fn hit(&mut self,path:&str,line:Option<usize>,column:Option<usize>,kind:&'static str,token:&str){
  self.total_hits+=1;*self.counts.entry(kind).or_default()+=1;
  if self.hits.len()<MAX_HITS{self.hits.push(Hit{path:path.into(),line,column,kind,token:token.chars().take(160).collect(),classification:classify(kind,token,&self.tag)});}else{self.truncated=true;}
 }
}
// Classification is advisory: no lexical match alone authorizes a rewrite.
fn classify(kind:&str,token:&str,tag:&str)->&'static str{
 if kind=="path"{return "path_review";}
 if token==tag{return if kind=="quoted_token"{"quoted_review"}else{"literal_review"};}
 if token.eq_ignore_ascii_case(tag){return "case_variant_review";}
 "identifier_review"
}
fn word(b:u8)->bool{b.is_ascii_alphanumeric()||b==b'_'}
fn matches_tag(token:&str,tag:&str)->bool{if tag.len()!=3||!tag.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit()){token.eq_ignore_ascii_case(tag)}else{token.split('_').any(|s|s.eq_ignore_ascii_case(tag))}}
fn tokens(raw:&str,mut visit:impl FnMut(&str,usize,usize,bool),comments:bool){
 let bytes=raw.as_bytes();let(mut i,mut line,mut col,mut quoted)=(0,1,1,false);
 while i<bytes.len(){let b=bytes[i];
  if b==b'\n'{line+=1;col=1;i+=1;continue;}
  if b==b'#'&&!quoted&&comments{while i<bytes.len()&&bytes[i]!=b'\n'{i+=1;}continue;}
  if b==b'\\'&&quoted&&i+1<bytes.len()&&matches!(bytes[i+1],b'"'|b'\\'){i+=2;col+=2;continue;}
  if b==b'"'{quoted=!quoted;i+=1;col+=1;continue;}
  if word(b){let start=i;let c=col;while i<bytes.len()&&word(bytes[i]){i+=1;col+=1;}visit(&raw[start..i],line,c,quoted);continue;}
  i+=1;col+=1;
 }
}
fn scan_text(raw:&str,path:&str,report:&mut Report){
 let tag=report.tag.clone();
 tokens(raw,|token,line,column,quoted|{if matches_tag(token,&tag){let kind=if token==tag{if quoted{"quoted_token"}else{"bare_token"}}else{"identifier_part"};report.hit(path,Some(line),Some(column),kind,token);}},true);
}
// Only unquoted compound identifiers may be explicitly reviewed for retention.
pub(crate) fn reviewable_identifiers(raw:&str,tag:&str)->BTreeMap<String,usize>{
 let mut found=BTreeMap::new();
 tokens(raw,|token,_,_,quoted|{
  if !quoted&&token.len()<=160&&token.contains('_')&&matches_tag(token,tag)&&!token.eq_ignore_ascii_case(tag){*found.entry(token.to_owned()).or_default()+=1;}
 },true);
 found
}
pub(crate) fn remaining_reference_count(raw:&str,tag:&str)->usize{let mut n=0;tokens(raw,|token,_,_,_|{if matches_tag(token,tag){n+=1;}},true);n}
fn text_file(path:&Path)->bool{path.extension().and_then(|s|s.to_str()).is_some_and(|s|matches!(s.to_ascii_lowercase().as_str(),"txt"|"yml"|"yaml"|"gfx"|"asset"|"gui"|"lua"|"csv"|"json"|"map"))}
fn relative(root:&Path,path:&Path)->String{path.strip_prefix(root).unwrap_or(path).to_string_lossy().replace('\\',"/")}
fn scan_file(root:&Path,path:&Path,report:&mut Report){
 let rel=relative(root,path);
 if report.files>=MAX_FILES{report.limited=true;return;}
 report.files+=1;
 let tag=report.tag.clone();
 // Scan each relative path once; binary assets still contribute path candidates.
 tokens(&rel,|token,_,_,_|{if matches_tag(token,&tag){report.hit(&rel,None,None,"path",token);}},false);
 if !text_file(path){return;}
 let canonical=match fs::canonicalize(path){Ok(p) if p.starts_with(root)&&p.is_file()=>p,_=>{report.issue(&rel,"Unavailable or external file");return;}};
 let remaining=MAX_BYTES.saturating_sub(report.bytes);
 if remaining==0{report.limited=true;return;}
 let cap=MAX_FILE.min(remaining);
 let f=match fs::File::open(canonical){Ok(f)=>f,Err(e)=>{report.issue(&rel,&e.to_string());return;}};
 if f.metadata().map(|m|m.len()>cap).unwrap_or(true){report.issue(&rel,"File exceeds remaining scan budget or per-file limit");if remaining<MAX_FILE{report.limited=true;}return;}
 let mut bytes=Vec::new();
 if let Err(e)=f.take(cap+1).read_to_end(&mut bytes){report.issue(&rel,&e.to_string());return;}
 report.bytes=report.bytes.saturating_add(bytes.len() as u64);
 if bytes.len() as u64>cap{report.issue(&rel,"File grew beyond scan limit");if report.bytes>=MAX_BYTES{report.limited=true;}return;}
 match String::from_utf8(bytes){Ok(raw)=>{report.text_files+=1;scan_text(&raw,&rel,report);},Err(_)=>report.issue(&rel,"Non-UTF-8 text skipped")}
}
fn walk(root:&Path,dir:&Path,depth:usize,report:&mut Report){
 if report.limited{return;}
 let rel=relative(root,dir);
 if depth>32{report.issue(&rel,"Directory nesting limit");return;}
 if !fs::canonicalize(dir).is_ok_and(|p|p.starts_with(root)){report.issue(&rel,"External or unreadable directory");return;}
 let entries=match fs::read_dir(dir){Ok(e)=>e,Err(e)=>{report.issue(&rel,&e.to_string());return;}};
 let mut paths=Vec::new();
 for entry in entries{match entry{Ok(e)=>{if paths.len()>=MAX_FILES{report.limited=true;return;}paths.push(e.path());},Err(e)=>report.issue(&rel,&e.to_string())}}
 paths.sort();
 for path in paths{
  if report.limited{return;}
  let rel=relative(root,&path);
  match fs::symlink_metadata(&path){Ok(m) if m.file_type().is_symlink()=>report.issue(&rel,"Symbolic link skipped"),Ok(m) if m.is_dir()=>walk(root,&path,depth+1,report),Ok(m) if m.is_file()=>scan_file(root,&path,report),Ok(_)=>report.issue(&rel,"Unsupported file type"),Err(e)=>report.issue(&rel,&e.to_string())}
 }
}
pub(crate) fn scan(root:&Path,tag:&str)->Result<Report,String>{
 if tag.len()!=3||!tag.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit()){return Err("Invalid country tag".into());}scan_inner(root,tag)
}
pub(crate) fn scan_identifier(root:&Path,id:&str)->Result<Report,String>{if id.len()<4||id.len()>128||!id.bytes().all(word){return Err("Unsupported dependency identifier".into());}scan_inner(root,id)}
pub(crate) fn exact_reference_count(raw:&str,id:&str)->usize{let mut n=0;tokens(raw,|t,_,_,_|{if t.eq_ignore_ascii_case(id){n+=1;}},true);n}
fn scan_inner(root:&Path,tag:&str)->Result<Report,String>{
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let mut report=Report::new(tag);
 for scope in ROOTS{
  if report.limited{break;}
  let dir=root.join(scope);
  match fs::symlink_metadata(&dir){
   Ok(m) if m.is_dir()&&!m.file_type().is_symlink()=>{report.roots.push((*scope).into());walk(&root,&dir,0,&mut report);},
   Ok(_)=>report.issue(scope,"Unsupported source root"),
   Err(e) if e.kind()==std::io::ErrorKind::NotFound=>report.missing.push((*scope).into()),
   Err(e)=>report.issue(scope,&e.to_string())
  }
 }
 Ok(report)
}
#[tauri::command]
pub async fn scan_country_dependencies(tag:String)->Result<Report,String>{
 tauri::async_runtime::spawn_blocking(move||scan(&crate::vanilla_loader::source_root()?,&tag)).await.map_err(|e|e.to_string())?
}
// Reuse the bounded lexical scanner. This cannot prove that a definition is unused.
#[tauri::command]
pub async fn scan_shared_script_dependencies(id:String)->Result<Report,String>{
 tauri::async_runtime::spawn_blocking(move||scan_identifier(&crate::vanilla_loader::source_root()?,&id)).await.map_err(|e|e.to_string())?
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn lexical_candidates_skip_comments_and_substrings(){
  let mut r=Report::new("AAA");
  scan_text("owner=AAA # AAA\nname=\"AAA # AAA_DEF\"\nAAAA=x NOTAAA=x event=AAA.1\n# AAA\nfoo_AAA_bar=1\né AAA", "history/states/test.txt",&mut r);
  assert_eq!(r.counts["bare_token"],3);assert_eq!(r.counts["quoted_token"],1);assert_eq!(r.counts["identifier_part"],2);
  assert_eq!(r.total_hits,6);assert_eq!(r.hits.last().unwrap().line,Some(6));assert_eq!(r.hits.last().unwrap().column,Some(4));
 }
 #[test]fn reviewable_identifiers_exclude_bare_quoted_and_comments(){
  let found=reviewable_identifiers("tag=AAA AAA_focus=1 name=\"AAA_focus\" # AAA_focus\nfoo=AAA_focus other=aaa_flag","AAA");
  assert_eq!(found.get("AAA_focus"),Some(&2));assert_eq!(found.get("aaa_flag"),Some(&1));assert_eq!(found.len(),2);
 }
 #[test]fn classification_never_authorizes_rewrite(){
  assert_eq!(classify("path","AAA","AAA"),"path_review");
  assert_eq!(classify("bare_token","AAA","AAA"),"literal_review");
  assert_eq!(classify("quoted_token","AAA","AAA"),"quoted_review");
  assert_eq!(classify("identifier_part","aaa","AAA"),"case_variant_review");
  assert_eq!(classify("identifier_part","AAA_focus","AAA"),"identifier_review");
 }
 #[test]fn bounded_report_retains_total(){let mut r=Report::new("AAA");for _ in 0..MAX_HITS+1{r.hit("a",None,None,"path","AAA");}assert_eq!(r.hits.len(),MAX_HITS);assert!(r.truncated);assert_eq!(r.total_hits,MAX_HITS+1);}
 #[test]fn scan_reads_text_and_asset_paths(){
  let root=std::env::temp_dir().join(format!("hoi4-deps-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("history/countries")).unwrap();fs::create_dir_all(root.join("gfx/flags")).unwrap();
  fs::write(root.join("history/countries/AAA - Test.txt"),"capital=1\n# AAA").unwrap();fs::write(root.join("gfx/flags/AAA.tga"),[0u8;18]).unwrap();
  let r=scan(&root,"AAA").unwrap();assert_eq!(r.files,2);assert_eq!(r.text_files,1);assert_eq!(r.counts["path"],2);assert_eq!(r.total_hits,2);assert_eq!(r.issue_count,0);
  assert!(scan(&root,"../").is_err());fs::remove_dir_all(root).unwrap();
 }
}
