//! Export modified and newly created state files to a fresh local mod package.
use serde::Deserialize;
use std::{collections::{HashSet,BTreeMap,BTreeSet},fs,io::Write,path::{Path,PathBuf},time::{SystemTime,UNIX_EPOCH}};
#[derive(Deserialize)]
pub struct StateChange { source:String, original:String, modified:String, #[serde(default)] new_file:bool, #[serde(default)] deleted:bool, #[serde(default)] state_id:u32, #[serde(default)] names:Vec<NameOverride> }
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
#[derive(Deserialize)]
pub struct RegionChange{source:String,region_id:u32,original:String,modified:String,#[serde(default)] new_file:bool,#[serde(default)] deleted:bool,#[serde(default)] names:Vec<NameOverride>}
fn region_scalar(raw:&str,key:&str)->Result<Option<(usize,usize)>,String>{
 let ts=crate::province_create::spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0i32;let mut found=None;
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
 "{"=>depth+=1,"}"=>depth-=1,
 value if depth==1&&value==key=>{
  if found.is_some()||token(i+1)!=Some("=")||matches!(token(i+2),None|Some("{")|Some("}")|Some("=")){return Err("Ambiguous region field".into());}
  found=Some(ts[i+2]);
 },_=>{}
 }}
 Ok(found)
}
fn region_members(raw:&str)->Result<(u32,Vec<u32>),String>{crate::vanilla_loader::export_membership(raw,"strategic_region")}
fn region_index(files:&BTreeMap<String,String>)->Result<(HashSet<u32>,BTreeMap<u32,u32>),String>{
 let mut ids=HashSet::new();let mut members=BTreeMap::new();
 for raw in files.values(){let(id,ps)=region_members(raw)?;if id==0||!ids.insert(id){return Err("Duplicate region ID".into());}for p in ps{if p==0||members.insert(p,id).is_some(){return Err("Duplicate province region membership".into());}}}
 Ok((ids,members))
}
fn region_files(source:&Path,changes:&[RegionChange],files:&mut BTreeMap<String,String>,localisation:&mut BTreeMap<String,String>,states:&[StateChange],added:Option<u32>,removed:Option<u32>)->Result<bool,String>{
 if changes.is_empty()&&files.is_empty(){return Ok(false);}
 let folder=fs::canonicalize(source.join("map/strategicregions")).map_err(|e|e.to_string())?;
 if !folder.starts_with(source){return Err("Region folder outside game source".into());}
 let mut originals=BTreeMap::new();let mut observed=HashSet::new();let mut paths=HashSet::new();
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let path=entry.map_err(|e|e.to_string())?.path();
  if !path.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
  let canonical=fs::canonicalize(&path).map_err(|e|e.to_string())?;
  if canonical.parent()!=Some(folder.as_path())||!canonical.is_file()||fs::metadata(&canonical).map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid native region file".into());}
  let raw=fs::read_to_string(&canonical).map_err(|e|e.to_string())?;
  if let Ok(Some((a,b)))=region_scalar(&raw,"naval_terrain"){if valid_terrain(&raw[a..b]){observed.insert(raw[a..b].to_owned());}}
  let name=path.file_name().and_then(|s|s.to_str()).ok_or("Invalid region filename")?;
  let relative=format!("map/strategicregions/{name}");if !paths.insert(relative.to_lowercase()){return Err("Duplicate region filename".into());}originals.insert(relative,raw);
 }
 let (old_ids,old_members)=region_index(&originals)?;
 let mut effective=originals.clone();for (path,raw) in files.iter(){if !originals.contains_key(path){return Err("Invalid planned region path".into());}effective.insert(path.clone(),raw.clone());}
 let mut seen=HashSet::new();let mut deleted=HashSet::new();let mut created=HashSet::new();let mut bytes=0usize;
 for c in changes{
  let id=c.region_id;bytes=bytes.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if bytes>40*1024*1024||id==0||!seen.insert(id)||c.names.len()>LANGUAGES.len()||c.deleted&&(c.new_file||!c.modified.is_empty()||!c.names.is_empty()){return Err("Invalid region change".into());}
  if c.new_file{
   if old_ids.contains(&id)||!c.original.is_empty()||c.source!=format!("map/strategicregions/{id}-Editor.txt")||!paths.insert(c.source.to_lowercase()){return Err("New region collision".into());}created.insert(id);
  }else{
   let raw=originals.get(&c.source).ok_or("Unknown original region file")?;
   if raw!=&c.original||region_members(raw)?.0!=id{return Err("Stale original region".into());}
  }
  if c.deleted{if added.is_some()||removed.is_some(){return Err("Region deletion cannot coexist with province lifecycle".into());}deleted.insert(id);effective.remove(&c.source);continue;}
  let (actual,ps)=region_members(&c.modified)?;
  if actual!=id||c.new_file&&ps.is_empty(){return Err("Invalid modified region identity".into());}
  if let Some((a,b))=region_scalar(&c.modified,"naval_terrain")?{
   let value=&c.modified[a..b];let unchanged=originals.get(&c.source).and_then(|raw|region_scalar(raw,"naval_terrain").ok().flatten().map(|(a,b)|&raw[a..b]))==Some(value);
   if !unchanged&&(!valid_terrain(value)||!observed.contains(value)){return Err("Unobserved naval terrain".into());}
  }
  // Province creation/removal has independently validated membership; never override it.
  if let Some(planned)=files.get(&c.source){if region_members(planned)?!=region_members(&c.modified)?{return Err("Region draft conflicts with province lifecycle".into());}}
  effective.insert(c.source.clone(),c.modified.clone());
  if !c.names.is_empty(){
   let (a,b)=region_scalar(&c.modified,"name")?.ok_or("Missing region name key")?;
   if &c.modified[a..b]!=format!("\"STRATEGICREGION_{id}\"").as_str(){return Err("Noncanonical region name key".into());}
   let mut langs=HashSet::new();
   for n in &c.names{
    if n.province_id.is_some()||!LANGUAGES.contains(&n.language.as_str())||!valid_name(&n.value)||!langs.insert(&n.language){return Err("Invalid region localisation".into());}
    let lang=&n.language;let original=source.join("localisation").join(lang).join(format!("strategic_region_names_l_{lang}.yml"));
    if !fs::canonicalize(&original).map_err(|e|e.to_string())?.starts_with(source)||!original.is_file(){return Err("Region localisation source unavailable".into());}
    let body=localisation.entry(lang.clone()).or_insert_with(||format!("\u{feff}l_{lang}:\n"));
    body.push_str(&format!(" STRATEGICREGION_{id}:0 \"{}\"\n",n.value));
   }
  }
 }
 let (ids,members)=region_index(&effective)?;
 let max=old_ids.iter().copied().max().unwrap_or(0);
 let mut new_ids:Vec<_>=created.into_iter().collect();new_ids.sort_unstable();
 if new_ids.iter().enumerate().any(|(i,id)|u64::from(*id)!=u64::from(max)+i as u64+1)||!deleted.is_empty()&&!new_ids.is_empty()||deleted.iter().any(|id|ids.iter().any(|n|n>id)){return Err("Region IDs must be appended or removed from the highest end".into());}
 let mut expected:HashSet<_>=old_members.keys().copied().collect();
 if let Some(id)=added{if !expected.insert(id){return Err("New province already in regions".into());}}
 if let Some(id)=removed{if !expected.remove(&id){return Err("Removed province not in regions".into());}}
 if expected!=members.keys().copied().collect(){return Err("Region membership must be conserved".into());}
 let moved:HashSet<_>=members.iter().filter_map(|(&p,&r)|(old_members.get(&p)!=Some(&r)).then_some(p)).collect();
 if !moved.is_empty(){
  let mut state_files=BTreeMap::new();
  let state_dir=source.join("history/states");
  for e in fs::read_dir(&state_dir).map_err(|e|e.to_string())?{
   let p=e.map_err(|e|e.to_string())?.path();if !p.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
   let p=fs::canonicalize(p).map_err(|e|e.to_string())?;if !p.starts_with(source)||!p.is_file(){return Err("Invalid state path".into());}
   let n=p.file_name().and_then(|n|n.to_str()).ok_or("Invalid state filename")?;state_files.insert(format!("history/states/{n}"),fs::read_to_string(p).map_err(|e|e.to_string())?);
  }
  for c in states{if c.deleted{state_files.remove(&c.source);}else{state_files.insert(c.source.clone(),c.modified.clone());}}
  for raw in state_files.values(){let (_,ps)=crate::vanilla_loader::export_state_membership(raw)?;if ps.iter().any(|p|moved.contains(p)){
   let first=ps.first().and_then(|p|members.get(p)).ok_or("Moved state lacks region")?;
   if ps.iter().any(|p|members.get(p)!=Some(first)){return Err("Land state crosses strategic regions".into());}
  }}
 }
 let replace=!deleted.is_empty();
 *files=if replace{effective}else{effective.into_iter().filter(|(p,r)|originals.get(p)!=Some(r)).collect()};
 Ok(replace)
}
fn validate_membership(changes:&[StateChange],new_province:Option<u32>,removed_province:Option<u32>)->Result<(),String>{
 let mut before=HashSet::new();let mut after=HashSet::new();let mut ids=HashSet::new();
 for c in changes{
  if c.state_id==0||!ids.insert(c.state_id)||c.deleted&&(c.new_file||!c.modified.is_empty()||!c.names.is_empty()){return Err("Invalid state lifecycle transaction".into());}
  let b=if c.deleted{Vec::new()}else{let (id,members)=crate::vanilla_loader::export_state_membership(&c.modified)?;if id!=c.state_id||members.is_empty(){return Err("Invalid state membership transaction".into());}members};
  if c.new_file{if !c.original.is_empty(){return Err("New state must not have original bytes".into());}}
  else{
   let (id,a)=crate::vanilla_loader::export_state_membership(&c.original)?;
   if id!=c.state_id||a.is_empty(){return Err("Invalid original state membership".into());}
   for p in a{if p==0||!before.insert(p){return Err("Duplicate original province membership".into());}}
  }
  for p in b{if p==0||!after.insert(p){return Err("Duplicate modified province membership".into());}}
 }
 if let Some(id)=new_province{if id==0||!before.insert(id){return Err("New province already in original membership".into());}}
 if let Some(id)=removed_province{if !before.remove(&id){return Err("Removed province missing from original membership".into());}}
 if before!=after{return Err("Province membership must be conserved across changed states".into());}
 Ok(())
}
fn filename(source:&str)->Result<&str,String>{
 let name=source.strip_prefix("history/states/").ok_or("Only state files may be exported")?;
 if name.is_empty()||!name.ends_with(".txt")||name.contains(['/', '\\', ':','\0'])||name.chars().any(char::is_control)||name=="."||name==".." {return Err("Invalid state filename".into());}
 Ok(name)
}
pub(crate) fn create_file(path:&Path,bytes:&[u8])->Result<(),String>{
 let mut f=fs::OpenOptions::new().write(true).create_new(true).open(path).map_err(|e|e.to_string())?;
 f.write_all(bytes).and_then(|_|f.sync_all()).map_err(|e|e.to_string())
}
#[derive(Clone,Deserialize,PartialEq)]
struct ProvinceProperties {terrain:String,continent:String}
#[derive(Deserialize)]
pub struct DefinitionChange {id:u32,original:ProvinceProperties,modified:ProvinceProperties}
fn valid_terrain(s:&str)->bool{
 let mut chars=s.chars();chars.next().is_some_and(|c|c.is_ascii_alphabetic()||c=='_')&&chars.all(|c|c.is_ascii_alphanumeric()||matches!(c,'_'|'.'|'-'))
}
fn valid_continent(s:&str)->bool{s.parse::<u32>().is_ok_and(|n|n>0&&n<=2147483647&&n.to_string()==s)}
fn replace_field(old:&str,value:&str)->String{
 let trimmed=old.trim();let start=old.len()-old.trim_start().len();
 format!("{}{}{}",&old[..start],value,&old[start+trimmed.len()..])
}
fn patch_definitions(raw:&str,changes:&[DefinitionChange])->Result<String,String>{
 if changes.is_empty(){return Ok(raw.into());}
 let identities=crate::province_create::definition_identity(raw)?;
 let mut pending=BTreeMap::new();
 for c in changes{if c.id==0||c.original==c.modified||pending.insert(c.id,c).is_some(){return Err("Invalid or duplicate province definition edit".into());}}
 let mut ids=HashSet::new();let mut terrains=HashSet::new();let mut continents=HashSet::new();
 for line in raw.split_inclusive('\n'){
  let row=line.trim_end_matches(['\r','\n']).trim_start_matches('\u{feff}');
  let f=row.split(';').map(str::trim).collect::<Vec<_>>();
  if f.len()<8{continue;}
  let Ok(id)=f[0].parse::<u32>()else{continue;};
  if !ids.insert(id){return Err("Duplicate province definition ID".into());}
  if id>0&&f[4]=="land"{if valid_terrain(f[6]){terrains.insert(f[6]);}if valid_continent(f[7]){continents.insert(f[7]);}}
 }
 let mut out=String::with_capacity(raw.len());
 for line in raw.split_inclusive('\n'){
  let row=line.trim_end_matches(['\r','\n']);let suffix=&line[row.len()..];
  let mut f=row.split(';').map(str::to_owned).collect::<Vec<_>>();
  let id=f.first().and_then(|s|s.trim_start_matches('\u{feff}').trim().parse::<u32>().ok());
  let Some(c)=id.and_then(|id|pending.remove(&id))else{out.push_str(line);continue;};
  if f.len()<8||f[4].trim()!="land"||f[6].trim()!=c.original.terrain||f[7].trim()!=c.original.continent{return Err("Stale or unsupported province definition".into());}
  if c.original.terrain!=c.modified.terrain{
   if !terrains.contains(c.modified.terrain.as_str()){return Err("Unknown land terrain".into());}
   f[6]=replace_field(&f[6],&c.modified.terrain);
  }
  if c.original.continent!=c.modified.continent{
   if !continents.contains(c.modified.continent.as_str()){return Err("Unknown land continent".into());}
   f[7]=replace_field(&f[7],&c.modified.continent);
  }
  out.push_str(&f.join(";"));out.push_str(suffix);
 }
 if !pending.is_empty(){return Err("Missing province definition".into());}
 if crate::province_create::definition_identity(&out)?!=identities{return Err("Province property edit changed ID/RGB/type mapping".into());}
 Ok(out)
}
#[derive(Deserialize)]
pub struct CountryCapitalChange{tag:String,path:String,original:String,modified:String,state:u32}
pub(crate) fn country_scalar_span(raw:&str,key:&str)->Result<Option<(usize,usize)>,String>{
 let tokens=crate::province_create::spans(raw)?;
 let token=|i:usize|tokens.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut found=None;
 for(i,&(a,b))in tokens.iter().enumerate(){
  match &raw[a..b]{
   "{"=>depth+=1,
   "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced country script")?;},
   value if depth==0&&value==key&&i.checked_sub(1).and_then(token)!=Some("=")=>{
    if found.is_some()||token(i+1)!=Some("=")||matches!(token(i+2),None|Some("{")|Some("}")|Some("="))||token(i+3)==Some("{"){return Err("Ambiguous or unsupported direct country field".into());}
    found=Some(tokens[i+2]);
   },_=>{}
  }
 }
 if depth!=0{return Err("Unbalanced country script".into());}
 Ok(found)
}
fn valid_country_tag(tag:&str)->bool{tag.len()==3&&tag.bytes().all(|b|b.is_ascii_uppercase()||b.is_ascii_digit())}
// Conservative new-identity policy: ordinary tags may contain digits, but do not allocate the observed Dnn pool.
pub(crate) fn valid_new_country_tag(tag:&str)->bool{
 let b=tag.as_bytes();valid_country_tag(tag)&&b[0].is_ascii_uppercase()&&!(b[0]==b'D'&&b[1].is_ascii_digit()&&b[2].is_ascii_digit())
}
pub(crate) fn dynamic_country_registration(raw:&str)->Result<bool,String>{
 let Some((a,b))=country_scalar_span(raw,"dynamic_tags")? else{return Ok(false);};
 let spans=crate::province_create::spans(raw)?;
 if spans.first().map(|&(x,y)|&raw[x..y])!=Some("dynamic_tags")||&raw[a..b]!="yes"{return Err("Unsupported dynamic_tags marker".into());}
 Ok(true)
}
#[cfg(test)]
mod tag_policy_tests{
 use super::*;
 #[test] fn ordinary_numeric_policy(){for t in ["AAA","PD2","G01","AB9"]{assert!(valid_new_country_tag(t));}for t in ["D00","D99","1AB","123","ab1","A/B","A","ABCD",""]{assert!(!valid_new_country_tag(t));}}
 #[test] fn dynamic_marker_validation(){assert_eq!(dynamic_country_registration("# dynamic_tags=yes\nAAA=\"countries/A.txt\"").unwrap(),false);assert_eq!(dynamic_country_registration("\u{feff}# header\r\ndynamic_tags=yes\r\nD01=\"countries/A.txt\"").unwrap(),true);for raw in ["dynamic_tags=no","dynamic_tags=yes dynamic_tags=yes","AAA=\"countries/A.txt\" dynamic_tags=yes","dynamic_tags={yes}"]{assert!(dynamic_country_registration(raw).is_err());}}
}
pub(crate) fn country_history_tag(name:&str)->Option<String>{
 let stem=Path::new(name).file_stem()?.to_str()?;
 let tag=stem.get(..3)?.to_ascii_uppercase();
 let tail=stem.get(3..)?;
 if !valid_country_tag(&tag)||(!tail.is_empty()&&!tail.starts_with(' ')&&!tail.starts_with('-')){return None;}
 Some(tag)
}
pub(crate) fn flat_country_texts(source:&Path,relative:&str)->Result<BTreeMap<String,String>,String>{
 let requested=source.join(relative);
 let folder=fs::canonicalize(&requested).map_err(|e|e.to_string())?;
 if !folder.starts_with(source)||fs::symlink_metadata(&requested).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid country source folder".into());}
 let mut out=BTreeMap::new();let mut folded=HashSet::new();
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let entry=entry.map_err(|e|e.to_string())?;let p=entry.path();let kind=entry.file_type().map_err(|e|e.to_string())?;
  if kind.is_dir()||kind.is_symlink(){return Err("Nested or linked source folders are unsupported for capital editing".into());}
  if !p.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
  if !kind.is_file()||entry.metadata().map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid country source file".into());}
  let name=entry.file_name().into_string().map_err(|_|"Non-UTF8 source filename")?;
  if !folded.insert(name.to_lowercase()){return Err("Ambiguous source filename".into());}
  out.insert(name,fs::read_to_string(&p).map_err(|e|e.to_string())?);
 }
 Ok(out)
}
pub(crate) fn country_capital_files(source:&Path,state_changes:&[StateChange],changes:&[CountryCapitalChange])->Result<BTreeMap<String,String>,String>{
 let mut output=BTreeMap::new();if changes.is_empty(){return Ok(output);}
 if changes.len()>1000||state_changes.iter().any(|c|c.new_file||c.deleted){return Err("Capital editing requires original state identities".into());}
 let histories=flat_country_texts(source,"history/countries")?;
 let tags=flat_country_texts(source,"common/country_tags")?;
 let states=flat_country_texts(source,"history/states")?;
 let mut state_ids=HashSet::new();
 for raw in states.values(){let(id,_)=crate::vanilla_loader::export_state_membership(raw)?;if !state_ids.insert(id){return Err("Ambiguous state identity".into());}}
 let mut seen=HashSet::new();let mut bytes=0usize;
 for c in changes{
  bytes=bytes.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if bytes>40*1024*1024||!valid_country_tag(&c.tag)||!seen.insert(c.tag.clone())||c.state==0||!state_ids.contains(&c.state){return Err("Invalid capital edit request".into());}
  let name=c.path.strip_prefix("history/countries/").ok_or("Invalid history path")?;
  if name.contains(['/','\\',':','\0'])||country_history_tag(name).as_deref()!=Some(c.tag.as_str()){return Err("Invalid history path or tag".into());}
  if histories.keys().filter(|n|country_history_tag(n).as_deref()==Some(c.tag.as_str())).count()!=1{return Err("Missing or ambiguous country history".into());}
  let original=histories.get(name).ok_or("Missing history file")?;
  if original!=&c.original{return Err("Original country history differs; reload before export".into());}
  let mut definition=None;
  for raw in tags.values(){if let Some((a,b))=country_scalar_span(raw,&c.tag)?{if definition.is_some(){return Err("Duplicate country tag".into());}definition=Some(raw[a..b].to_owned());}}
  let def=definition.ok_or("Missing country tag")?;
  let relative=def.strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Unsupported country definition")?;
  if !relative.starts_with("countries/")||relative.contains(['\\',':','\0'])||relative.split('/').any(|s|s.is_empty()||s=="."||s==".."){return Err("Invalid country definition path".into());}
  let p=fs::canonicalize(source.join("common").join(relative)).map_err(|e|e.to_string())?;
  let defs=fs::canonicalize(source.join("common/countries")).map_err(|e|e.to_string())?;
  if !defs.starts_with(source)||!p.starts_with(&defs)||!p.is_file(){return Err("Invalid country definition source".into());}
  let (a,b)=country_scalar_span(original,"capital")?.ok_or("Existing direct capital required")?;
  let old=original[a..b].parse::<u32>().map_err(|_|"Invalid original capital")?;
  if old==c.state||!state_ids.contains(&old){return Err("Unchanged or unresolved original capital".into());}
  let expected=format!("{}{}{}",&original[..a],c.state,&original[b..]);
  if expected!=c.modified{return Err("Country edit may only replace the direct capital scalar".into());}
  output.insert(c.path.clone(),expected);
 }
 Ok(output)
}
#[derive(Deserialize)]
struct CountryColorEdit{tag:String,field:String,value:String}
#[derive(Deserialize)]
pub struct CountryColorDraft{original:String,modified:String,edits:Vec<CountryColorEdit>}
fn country_rgb_spans(raw:&str,tag:&str,field:&str)->Result<[(usize,usize);3],String>{
 if !valid_country_tag(tag)||!matches!(field,"color"|"color_ui"){return Err("Invalid color target".into());}
 let ts=crate::province_create::spans(raw)?;
 let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut active=false;let mut tag_count=0usize;let mut found=None;
 for(i,&(a,b))in ts.iter().enumerate(){
  match &raw[a..b]{
   "{"=>depth+=1,
   "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced color file")?;if depth==0{active=false;}},
   value if depth==0&&value==tag&&i.checked_sub(1).and_then(token)!=Some("=")=>{
    tag_count+=1;if tag_count>1||token(i+1)!=Some("=")||token(i+2)!=Some("{"){return Err("Ambiguous country color block".into());}
    active=true;
   },
   value if active&&depth==1&&value==field&&i.checked_sub(1).and_then(token)!=Some("=")=>{
    if found.is_some()||token(i+1)!=Some("=")||!token(i+2).is_some_and(|s|s.eq_ignore_ascii_case("rgb"))||token(i+3)!=Some("{")||token(i+7)!=Some("}"){return Err("Existing unique RGB field required".into());}
    let mut spans=[(0,0);3];
    for n in 0..3{let t=token(i+4+n).ok_or("Missing RGB channel")?;if t.is_empty()||t.len()>3||!t.bytes().all(|c|c.is_ascii_digit())||t.parse::<u8>().is_err(){return Err("Invalid RGB channel".into());}spans[n]=ts[i+4+n];}
    found=Some(spans);
   },_=>{}
  }
 }
 if depth!=0{return Err("Unbalanced color file".into());}
 found.ok_or_else(||"Missing RGB field".into())
}
fn patch_country_rgb(raw:&str,edit:&CountryColorEdit)->Result<String,String>{
 let value=edit.value.as_bytes();
 if value.len()!=7||value[0]!=b'#'||!value[1..].iter().all(|b|b.is_ascii_digit()||matches!(*b,b'a'..=b'f')){return Err("Invalid RGB hex".into());}
 let spans=country_rgb_spans(raw,&edit.tag,&edit.field)?;
 let mut next=raw.to_owned();
 for i in (0..3).rev(){let(a,b)=spans[i];let n=u8::from_str_radix(&edit.value[1+i*2..3+i*2],16).map_err(|_|"Invalid RGB hex")?;if raw[a..b].parse::<u8>().map_err(|_|"Invalid original channel")?!=n{next.replace_range(a..b,&n.to_string());}}
 Ok(next)
}
pub(crate) fn country_color_file(source:&Path,draft:&CountryColorDraft)->Result<String,String>{
 if draft.edits.is_empty()||draft.edits.len()>2000||draft.original.len()>16*1024*1024||draft.modified.len()>16*1024*1024{return Err("Invalid color draft size".into());}
 let defs=fs::canonicalize(source.join("common/countries")).map_err(|e|e.to_string())?;
 let path=source.join("common/countries/colors.txt");
 if !defs.starts_with(source)||fs::canonicalize(&path).map_err(|e|e.to_string())?.parent()!=Some(defs.as_path())||fs::symlink_metadata(&path).map_err(|e|e.to_string())?.file_type().is_symlink()||fs::metadata(&path).map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid color source".into());}
 let original=fs::read_to_string(path).map_err(|e|e.to_string())?;
 if original!=draft.original{return Err("Country colors changed since loading".into());}
 let tags=flat_country_texts(source,"common/country_tags")?;
 let mut seen=HashSet::new();let mut next=original;
 for e in &draft.edits{
  if !valid_country_tag(&e.tag)||!seen.insert((e.tag.clone(),e.field.clone())){return Err("Invalid or duplicate color edit".into());}
  let mut def=None;
  for raw in tags.values(){if let Some((a,b))=country_scalar_span(raw,&e.tag)?{if def.is_some(){return Err("Duplicate country tag".into());}def=Some(raw[a..b].to_owned());}}
  let value=def.ok_or("Missing country tag")?;
  let relative=value.strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Unsupported country definition")?;
  if !relative.starts_with("countries/")||relative.contains(['\\',':','\0'])||relative.split('/').any(|s|s.is_empty()||s=="."||s==".."){return Err("Invalid country definition".into());}
  let p=fs::canonicalize(source.join("common").join(relative)).map_err(|e|e.to_string())?;if !p.starts_with(&defs)||!p.is_file(){return Err("Invalid definition source".into());}
  let patched=patch_country_rgb(&next,e)?;if patched==next{return Err("Unchanged color edit".into());}next=patched;
 }
 if next!=draft.modified{return Err("Color edit contains unexpected changes".into());}
 Ok(next)
}
#[derive(Deserialize)]
pub struct CountryNameEdit{tag:String,language:String,path:String,key:String,original:String,value:String}
fn country_name_path(path:&str,lang:&str)->bool{
 if !LANGUAGES.contains(&lang)||path.contains(['\\',':','\0'])||path.split('/').any(|s|s.is_empty()||s=="."||s==".."){return false;}
 let prefix=format!("localisation/{lang}/");
 if !path.starts_with(&prefix){return false;}
 let name=path.rsplit('/').next().unwrap_or("");
 ["countries","country_names","parties","party_names"].iter().any(|stem|{let suffix=format!("{stem}_l_{lang}.yml");name==suffix||name.ends_with(&format!("_{suffix}"))})
}
fn country_loc_value<'a>(raw:&'a str,lang:&str,key:&str)->Result<Option<&'a str>,String>{
 let raw=raw.trim_start_matches('\u{feff}');
 let header=raw.lines().find(|s|!s.trim().is_empty()&&!s.trim_start().starts_with('#')).map(str::trim);
 if header!=Some(format!("l_{lang}:").as_str()){return Err("Unexpected country localisation header".into());}
 let mut found=None;
 for line in raw.lines(){
  let Some((k,rest))=line.trim_start().split_once(':')else{continue;};
  if k.trim_end()!=key{continue;}
  if found.is_some()||k!=key{return Err("Ambiguous country localisation key".into());}
  let rest=rest.trim_start_matches(|c:char|c.is_ascii_digit()).trim_start();
  let rest=rest.strip_prefix('"').ok_or("Unsupported country name value")?;
  let (value,tail)=rest.split_once('"').ok_or("Unclosed country name")?;
  if !valid_name(value)||!(tail.trim().is_empty()||tail.trim_start().starts_with('#')){return Err("Unsupported country localisation value".into());}
  found=Some(value);
 }
 Ok(found)
}
fn scan_named_loc_sources(root:&Path,folder:&Path,lang:&str,out:&mut BTreeMap<String,String>,depth:usize,allowed:fn(&str,&str)->bool)->Result<(),String>{
 if depth>16||out.len()>500{return Err("Country localisation scan limit exceeded".into());}
 for entry in fs::read_dir(folder).map_err(|e|e.to_string())?{
  let entry=entry.map_err(|e|e.to_string())?;let p=entry.path();let ty=entry.file_type().map_err(|e|e.to_string())?;
  if ty.is_symlink(){return Err("Linked localisation source unsupported".into());}
  if ty.is_dir(){scan_named_loc_sources(root,&p,lang,out,depth+1,allowed)?;continue;}
  let relative=p.strip_prefix(root).map_err(|_|"Invalid localisation path")?.to_str().ok_or("Invalid localisation filename")?.replace('\\',"/");
  if !allowed(&relative,lang){continue;}
  if !ty.is_file()||entry.metadata().map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid country localisation source".into());}
  out.insert(relative,fs::read_to_string(p).map_err(|e|e.to_string())?);
 }
 Ok(())
}
pub(crate) fn add_country_names(source:&Path,changes:&[CountryNameEdit],localisation:&mut BTreeMap<String,String>)->Result<(),String>{
 if changes.is_empty(){return Ok(());}
 if changes.len()>5000{return Err("Too many country names".into());}
 let tags=flat_country_texts(source,"common/country_tags")?;
 let mut seen=HashSet::new();let mut catalogs:BTreeMap<String,BTreeMap<String,String>>=BTreeMap::new();let mut verified=HashSet::new();
 for e in changes{
  if !valid_country_tag(&e.tag)||!country_name_path(&e.path,&e.language)||e.key.len()>256||!e.key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')||(e.key!=e.tag&&!e.key.starts_with(&format!("{}_",e.tag)))||!valid_name(&e.original)||!valid_name(&e.value)||e.original==e.value||!seen.insert((e.language.clone(),e.key.clone())){return Err("Invalid country name edit".into());}
  if verified.insert(e.tag.clone()){
   let mut count=0;for raw in tags.values(){if country_scalar_span(raw,&e.tag)?.is_some(){count+=1;}}
   if count!=1{return Err("Missing or ambiguous country tag".into());}
  }
  if !catalogs.contains_key(&e.language){
   let folder=source.join("localisation").join(&e.language);
   let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;
   if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid country localisation folder".into());}
   let mut files=BTreeMap::new();scan_named_loc_sources(source,&folder,&e.language,&mut files,0,country_name_path)?;catalogs.insert(e.language.clone(),files);
  }
  let mut resolved=None;
  for (path,raw) in &catalogs[&e.language]{if let Some(value)=country_loc_value(raw,&e.language,&e.key)?{if resolved.is_some(){return Err("Duplicate country localisation across files".into());}resolved=Some((path.as_str(),value));}}
  if resolved!=Some((e.path.as_str(),e.original.as_str())){return Err("Country localisation source changed or missing".into());}
  let body=localisation.entry(e.language.clone()).or_insert_with(||format!("\u{feff}l_{}:\n",e.language));
  // Reject a collision with the state/region/victory point outputs.
  if body.lines().any(|line|line.trim_start().split_once(':').is_some_and(|(key,_)|key==e.key.as_str())){return Err("Duplicate generated localisation key".into());}
  body.push_str(&format!(" {}:0 \"{}\"\n",e.key,e.value));
 }
 Ok(())
}
#[derive(Deserialize)]
struct CountryCultureChange{field:String,value:String}
#[derive(Deserialize)]
pub struct CountryCultureDraft{tag:String,path:String,original:String,modified:String,changes:Vec<CountryCultureChange>}
fn culture_identifier(value:&str)->bool{!value.is_empty()&&value.len()<=128&&value.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b'-'))}
pub(crate) fn country_culture_files(source:&Path,drafts:&[CountryCultureDraft])->Result<BTreeMap<String,String>,String>{
 let mut output=BTreeMap::new();if drafts.is_empty(){return Ok(output);}
 if drafts.len()>1000{return Err("Too many country culture drafts".into());}
 let tags=flat_country_texts(source,"common/country_tags")?;
 let defs=flat_country_texts(source,"common/countries")?;
 let fields=["graphical_culture","graphical_culture_2d"];
 let mut observed:BTreeMap<&str,HashSet<String>>=fields.iter().map(|&f|(f,HashSet::new())).collect();
 for (name,raw) in &defs{if name.eq_ignore_ascii_case("colors.txt"){continue;}for field in fields{if let Ok(Some((a,b)))=country_scalar_span(raw,field){let value=&raw[a..b];if culture_identifier(value){observed.get_mut(field).ok_or("Invalid culture field")?.insert(value.to_owned());}}}}
 let mut seen_tags=HashSet::new();let mut seen_paths=HashSet::new();let mut bytes=0usize;
 for d in drafts{
  bytes=bytes.saturating_add(d.original.len()).saturating_add(d.modified.len());
  if bytes>40*1024*1024||!valid_country_tag(&d.tag)||!seen_tags.insert(d.tag.clone())||!seen_paths.insert(d.path.to_lowercase())||d.changes.is_empty()||d.changes.len()>2{return Err("Invalid country culture draft".into());}
  let name=d.path.strip_prefix("common/countries/").ok_or("Invalid country definition path")?;
  if name.contains(['/','\\',':','\0'])||!name.ends_with(".txt")||name.eq_ignore_ascii_case("colors.txt"){return Err("Individual country definition required".into());}
  let original=defs.get(name).ok_or("Missing original country definition")?;
  if original!=&d.original{return Err("Country definition changed since loading".into());}
  let wanted=format!("countries/{name}");let mut definition=None;let mut references=0usize;
  let target=fs::canonicalize(source.join(&d.path)).map_err(|e|e.to_string())?;
  for raw in tags.values(){
   if let Some((a,b))=country_scalar_span(raw,&d.tag)?{if definition.is_some(){return Err("Duplicate country tag".into());}definition=Some(raw[a..b].to_owned());}
   for (a,b) in crate::province_create::spans(raw)?{
    let Some(relative)=raw[a..b].strip_prefix('"').and_then(|s|s.strip_suffix('"'))else{continue;};
    let normalized=relative.replace('\\',"/");
    if normalized.eq_ignore_ascii_case(&wanted)||(normalized.to_ascii_lowercase().starts_with("countries/")&&fs::canonicalize(source.join("common").join(&normalized)).is_ok_and(|p|p==target)){references+=1;}
   }
  }
  let def=definition.ok_or("Missing country tag")?;
  let relative=def.strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Unsupported country definition reference")?;
  if !relative.eq_ignore_ascii_case(&wanted)||references!=1{return Err("Shared or unresolved country definition".into());}
  let mut next=original.clone();let mut changed_fields=HashSet::new();
  for c in &d.changes{
   if !fields.contains(&c.field.as_str())||!changed_fields.insert(c.field.clone())||!culture_identifier(&c.value)||!observed.get(c.field.as_str()).is_some_and(|values|values.contains(&c.value)){return Err("Unknown or duplicate graphical culture".into());}
   let (a,b)=country_scalar_span(&next,&c.field)?.ok_or("Existing graphical culture required")?;
   if !culture_identifier(&next[a..b])||next[a..b]==c.value{return Err("Unsupported or unchanged culture".into());}
   next.replace_range(a..b,&c.value);
  }
  if next!=d.modified{return Err("Unexpected country definition changes".into());}
  output.insert(d.path.clone(),next);
 }
 Ok(output)
}
#[derive(Deserialize)]
struct CountryPoliticsChange{#[serde(default)] date:Option<String>,field:String,value:String}
#[derive(Deserialize)]
pub struct CountryPoliticsDraft{tag:String,path:String,original:String,modified:String,changes:Vec<CountryPoliticsChange>}
pub(crate) fn direct_plain_block(raw:&str,key:&str)->Result<Option<(usize,usize)>,String>{
 let ts=crate::province_create::spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut start=None;let mut found=None;
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
  "{"=>depth+=1,
  "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced script")?;if depth==0{if let Some(at)=start.take(){found=Some((at,a));}}},
  value if depth==0&&value==key&&i.checked_sub(1).and_then(token)!=Some("=")=>{
   if start.is_some()||found.is_some()||token(i+1)!=Some("=")||token(i+2)!=Some("{"){return Err("Ambiguous or unsupported block".into());}
   start=Some(ts[i+2].1);
  },_=>{}
 }}
 if depth!=0{return Err("Unbalanced script".into());}Ok(found)
}
fn political_identifier(s:&str)->bool{!s.is_empty()&&s.len()<=128&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')}
fn ideology_groups(source:&Path)->Result<HashSet<String>,String>{
 let files=flat_country_texts(source,"common/ideologies")?;let mut counts:BTreeMap<String,usize>=BTreeMap::new();
 for raw in files.values(){let Some((a,b))=direct_plain_block(raw,"ideologies")? else{continue;};let body=&raw[a..b];let ts=crate::province_create::spans(body)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&body[a..b]);let mut depth=0usize;
  for(i,&(a,b))in ts.iter().enumerate(){match &body[a..b]{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced ideology block")?,k if depth==0&&political_identifier(k)&&token(i+1)==Some("=")&&token(i+2)==Some("{")=>{*counts.entry(k.to_owned()).or_default()+=1;},_=>{}}}
  if depth!=0{return Err("Unbalanced ideology block".into());}
 }
 Ok(counts.into_iter().filter(|(_,n)|*n==1).map(|(k,_)|k).collect())
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
pub struct IdeologyTypeDraft{id:String,name:String,description:String}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
pub struct IdeologyDraft{id:String,name:String,description:String,color:String,types:Vec<IdeologyTypeDraft>,#[serde(default)] rules:Vec<IdeologyRule>,#[serde(default)] modifiers:Vec<IdeologyModifier>,#[serde(default)] attributes:Vec<IdeologyAttribute>}
#[derive(Deserialize)]
struct IdeologyRule{key:String,value:String}
fn valid_ideology_rule(key:&str,value:&str)->bool{matches!(key,"can_force_government"|"can_puppet"|"can_join_factions"|"can_create_factions"|"can_send_volunteers"|"can_guarantee_other_ideologies"|"can_access_market"|"can_create_collaboration_government"|"can_declare_war_on_same_ideology"|"can_lower_tension"|"can_only_justify_war_on_threat_country")&&matches!(value,"yes"|"no")}
fn ideology_rules_text(rules:&[IdeologyRule])->Result<String,String>{let mut seen=HashSet::new();let mut body=String::new();for r in rules{if !valid_ideology_rule(&r.key,&r.value)||!seen.insert(&r.key){return Err("Invalid or duplicate ideology rule".into());}body.push_str(&format!("   {} = {}\n",r.key,r.value));}Ok(if body.is_empty(){String::new()}else{format!("  rules = {{\n{body}  }}\n")})}
#[derive(Deserialize)]
struct IdeologyModifier{key:String,value:String}
fn valid_modifier_value(value:&str)->bool{
 let s=value.strip_prefix('-').unwrap_or(value);
 let (whole,fraction)=s.split_once('.').map_or((s,None),|(a,b)|(a,Some(b)));
 if whole.len()>5||!whole.bytes().all(|b|b.is_ascii_digit())||fraction.is_some_and(|f|f.is_empty()||f.len()>6||!f.bytes().all(|b|b.is_ascii_digit()))||(whole.is_empty()&&fraction.is_none()){return false;}
 value.parse::<f64>().is_ok_and(|v|v.is_finite()&&v.abs()<=10000.0)
}
fn valid_ideology_modifier(key:&str,value:&str)->bool{matches!(key,"generate_wargoal_tension"|"join_faction_tension"|"lend_lease_tension"|"send_volunteers_tension"|"guarantee_tension"|"civilian_intel_to_others"|"army_intel_to_others"|"navy_intel_to_others"|"airforce_intel_to_others"|"take_states_cost_factor"|"annex_cost_factor"|"puppet_cost_factor"|"embargo_cost_factor"|"embargo_threshold_factor")&&valid_modifier_value(value)}
fn ideology_modifiers_text(modifiers:&[IdeologyModifier])->Result<String,String>{let mut seen=HashSet::new();let mut body=String::new();for m in modifiers{if !valid_ideology_modifier(&m.key,&m.value)||!seen.insert(&m.key){return Err("Invalid or duplicate ideology modifier".into());}body.push_str(&format!("   {} = {}\n",m.key,m.value));}Ok(if body.is_empty(){String::new()}else{format!("  modifiers = {{\n{body}  }}\n")})}
#[derive(Deserialize)]
struct IdeologyAttribute{key:String,value:String}
fn valid_ideology_attribute(key:&str,value:&str)->bool{if matches!(key,"ai_communist"|"ai_democratic"|"ai_neutral"|"ai_fascist"|"can_be_boosted"|"can_collaborate"|"can_host_government_in_exile"){matches!(value,"yes"|"no")}else{matches!(key,"war_impact_on_world_tension"|"faction_impact_on_world_tension")&&valid_modifier_value(value)&&!value.starts_with('-')}}
fn ideology_attributes_text(fields:&[IdeologyAttribute])->Result<String,String>{let mut seen=HashSet::new();let mut body=String::new();for f in fields{if !valid_ideology_attribute(&f.key,&f.value)||!seen.insert(&f.key){return Err("Invalid or duplicate ideology attribute".into());}body.push_str(&format!("  {} = {}\n",f.key,f.value));}Ok(body)}
fn draft_ideology_id(s:&str)->bool{!s.is_empty()&&s.len()<=64&&s.as_bytes()[0].is_ascii_lowercase()&&s.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'_')}
fn prepare_ideology_drafts(source:&Path,drafts:&[IdeologyDraft])->Result<(HashSet<String>,BTreeMap<String,Vec<u8>>),String>{
 if drafts.len()>100{return Err("Too many ideology drafts".into());}
 let mut groups=ideology_groups(source)?;let originals=flat_country_texts(source,"common/ideologies")?;
 let mut ids=HashSet::new();for raw in originals.values(){for (a,b) in crate::province_create::spans(raw)?{let token=&raw[a..b];if political_identifier(token){ids.insert(token.to_ascii_lowercase());}}}
 let mut files=BTreeMap::new();let mut loc_keys=HashSet::new();let mut total_types=0usize;
 for d in drafts{
  if !draft_ideology_id(&d.id)||[&d.name,&d.description].iter().any(|s|!valid_name(s)||s.chars().count()>100)||!ids.insert(d.id.clone())||d.types.is_empty()||d.types.len()>256{return Err("Invalid or colliding ideology draft identity".into());}
   total_types+=d.types.len();if total_types>2000{return Err("Too many ideology types".into());}
   for ty in &d.types{if !draft_ideology_id(&ty.id)||[&ty.name,&ty.description].iter().any(|s|!valid_name(s)||s.chars().count()>100)||!ids.insert(ty.id.clone()){return Err("Invalid or colliding ideology type".into());}}
  if d.color.len()!=7||!d.color.starts_with('#')||!d.color.as_bytes()[1..].iter().all(|b|b.is_ascii_hexdigit()&&!b.is_ascii_uppercase()){return Err("Invalid ideology color".into());}
  let rgb=(1..7).step_by(2).map(|i|u8::from_str_radix(&d.color[i..i+2],16).map_err(|_|"Invalid ideology color")).collect::<Result<Vec<_>,_>>()?;
  let id=&d.id;let path=format!("common/ideologies/zz_editor_{id}.txt");let loc=format!("localisation/english/editor_ideology_{id}_l_english.yml");
  for key in [id.clone(),format!("{id}_noun"),format!("{id}_desc")]{if !loc_keys.insert(key){return Err("Duplicate generated ideology localisation key".into());}}
   let mut type_text=String::new();
   let mut loc_text=format!("\u{feff}l_english:\n {id}:0 \"{}\"\n {id}_noun:0 \"{}\"\n {id}_desc:0 \"{}\"\n",d.name,d.name,d.description);
   for ty in &d.types{
    let key=&ty.id;for loc_key in [key.clone(),format!("{key}_desc")]{if !loc_keys.insert(loc_key){return Err("Duplicate generated ideology localisation key".into());}}
    type_text.push_str(&format!("   {key} = {{}}\n"));
    loc_text.push_str(&format!(" {key}:0 \"{}\"\n {key}_desc:0 \"{}\"\n",ty.name,ty.description));
   }
  for p in [&path,&loc]{if fs::symlink_metadata(source.join(p)).is_ok(){return Err("Ideology output path already exists".into());}}
  let rules=ideology_rules_text(&d.rules)?;let modifiers=ideology_modifiers_text(&d.modifiers)?;let attributes=ideology_attributes_text(&d.attributes)?;
  files.insert(path,format!("ideologies = {{\n {id} = {{\n  types = {{\n{type_text}  }}\n  color = {{ {} {} {} }}\n{rules}{modifiers}{attributes} }}\n}}\n",rgb[0],rgb[1],rgb[2]).into_bytes());
  files.insert(loc,loc_text.into_bytes());groups.insert(id.clone());
 }
 Ok((groups,files))
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
pub struct IdeologyColorEdit{path:String,original:String,group:String,type_id:Option<String>,color:String}
fn patch_ideology_color(raw:&str,e:&IdeologyColorEdit)->Result<String,String>{
 if !political_identifier(&e.group)||e.type_id.as_ref().is_some_and(|id|!political_identifier(id)){return Err("Invalid ideology identity".into());}
 let bytes=e.color.as_bytes();if bytes.len()!=7||bytes[0]!=b'#'||!bytes[1..].iter().all(|b|b.is_ascii_digit()||matches!(*b,b'a'..=b'f')){return Err("Invalid RGB hex".into());}
 let(a,b)=direct_plain_block(raw,"ideologies")?.ok_or("Missing ideology root")?;
 let(c,d)=direct_plain_block(&raw[a..b],&e.group)?.ok_or("Missing ideology group")?;let(mut start,mut end)=(a+c,a+d);
 if let Some(id)=&e.type_id{let(c,d)=direct_plain_block(&raw[start..end],"types")?.ok_or("Missing ideology types")?;let base=start+c;let(c,d)=direct_plain_block(&raw[base..start+d],id)?.ok_or("Missing ideology type")?;start=base+c;end=base+d;}
 let(c,d)=direct_plain_block(&raw[start..end],"color")?.ok_or("Existing plain RGB color required")?;let base=start+c;let body=&raw[base..start+d];let spans=crate::province_create::spans(body)?;if spans.len()!=3{return Err("Expected three RGB channels".into());}
 let mut next=raw.to_owned();for i in (0..3).rev(){let(a,b)=spans[i];let old=&body[a..b];if old.is_empty()||old.len()>3||!old.bytes().all(|x|x.is_ascii_digit()){return Err("Invalid RGB channel".into());}let n=old.parse::<u8>().map_err(|_|"Invalid RGB channel")?;let value=u8::from_str_radix(&e.color[1+i*2..3+i*2],16).map_err(|_|"Invalid RGB hex")?;if n!=value{next.replace_range(base+a..base+b,&value.to_string());}}Ok(next)
}
fn prepare_ideology_colors(source:&Path,edits:&[IdeologyColorEdit])->Result<BTreeMap<String,Vec<u8>>,String>{
 let mut out:BTreeMap<String,String>=BTreeMap::new();if edits.is_empty(){return Ok(BTreeMap::new());}if edits.len()>2000{return Err("Too many ideology color edits".into());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut seen=HashSet::new();let mut total=0usize;
 for e in edits{total=total.saturating_add(e.original.len());if total>80*1024*1024||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1||!seen.insert((e.group.clone(),e.type_id.clone())){return Err("Invalid or ambiguous ideology color edit".into());}
  let name=e.path.strip_prefix("common/ideologies/").ok_or("Invalid ideology path")?;let original=originals.get(name).ok_or("Missing ideology source")?;if original!=&e.original{return Err("Ideology source changed since loading".into());}
  let current=out.get(&e.path).unwrap_or(original);let next=patch_ideology_color(current,e)?;if next==*current{return Err("Unchanged ideology color".into());}out.insert(e.path.clone(),next);
 }
 Ok(out.into_iter().map(|(p,s)|(p,s.into_bytes())).collect())
}
#[derive(Deserialize)]
pub struct IdeologyLocEdit{language:String,path:String,key:String,original:String,value:String}
fn ideology_loc_path(path:&str,lang:&str)->bool{
 if !LANGUAGES.contains(&lang)||path.contains(['\\',':','\0'])||path.split('/').any(|p|p.is_empty()||p=="."||p==".."){return false;}
 if !path.starts_with(&format!("localisation/{lang}/")){return false;}
 let name=path.rsplit('/').next().unwrap_or("");let suffix=format!("ideologies_l_{lang}.yml");name==suffix||name.ends_with(&format!("_{suffix}"))
}
fn direct_child_blocks(raw:&str)->Result<Vec<String>,String>{direct_child_blocks_matching(raw,political_identifier)}
fn trait_identifier(s:&str)->bool{!s.is_empty()&&s.len()<=128&&(s.as_bytes()[0].is_ascii_alphanumeric()||s.as_bytes()[0]==b'_')&&s.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'||b==b'-')}
fn trait_child_blocks(raw:&str)->Result<Vec<String>,String>{direct_child_blocks_matching(raw,trait_identifier)}
fn direct_child_blocks_matching(raw:&str,valid:fn(&str)->bool)->Result<Vec<String>,String>{
 let ts=crate::province_create::spans(raw)?;let tok=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0usize;let mut out=Vec::new();
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced ideology definition")?,key if depth==0&&valid(key)&&tok(i+1)==Some("=")&&tok(i+2)==Some("{")=>out.push(key.to_owned()),_=>{}}}if depth!=0{return Err("Unbalanced ideology definition".into());}Ok(out)
}
fn ideology_loc_keys(source:&Path)->Result<HashSet<String>,String>{
 let originals=flat_country_texts(source,"common/ideologies")?;let mut counts:BTreeMap<String,(String,usize)>=BTreeMap::new();
 let mut add=|key:String|{let entry=counts.entry(key.to_ascii_lowercase()).or_insert((key,0));entry.1+=1;};
 for raw in originals.values(){let Some((a,b))=direct_plain_block(raw,"ideologies")?else{continue;};let root=&raw[a..b];for group in direct_child_blocks(root)?{
  add(group.clone());add(format!("{group}_noun"));add(format!("{group}_desc"));
  let(a,b)=direct_plain_block(root,&group)?.ok_or("Missing ideology group")?;let body=&root[a..b];if let Some((a,b))=direct_plain_block(body,"types")?{for ty in direct_child_blocks(&body[a..b])?{add(ty.clone());add(format!("{ty}_desc"));}}
 }}
 Ok(counts.into_values().filter(|(_,n)|*n==1).map(|(k,_)|k).collect())
}
fn add_ideology_loc(source:&Path,edits:&[IdeologyLocEdit],localisation:&mut BTreeMap<String,String>)->Result<(),String>{
 if edits.is_empty(){return Ok(());}if edits.len()>5000{return Err("Too many ideology localisation edits".into());}
 let keys=ideology_loc_keys(source)?;let mut catalogs:BTreeMap<String,BTreeMap<String,String>>=BTreeMap::new();let mut seen=HashSet::new();
 for e in edits{
  if !keys.contains(&e.key)||!ideology_loc_path(&e.path,&e.language)||!valid_name(&e.original)||!valid_name(&e.value)||e.original==e.value||!seen.insert((e.language.clone(),e.key.clone())){return Err("Invalid ideology localisation edit".into());}
  if !catalogs.contains_key(&e.language){let folder=source.join("localisation").join(&e.language);let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid ideology localisation folder".into());}let mut files=BTreeMap::new();scan_named_loc_sources(source,&folder,&e.language,&mut files,0,ideology_loc_path)?;catalogs.insert(e.language.clone(),files);}
  let mut resolved=None;for(path,raw)in &catalogs[&e.language]{if let Some(value)=country_loc_value(raw,&e.language,&e.key)?{if resolved.is_some(){return Err("Duplicate ideology localisation across files".into());}resolved=Some((path.as_str(),value));}}
  if resolved!=Some((e.path.as_str(),e.original.as_str())){return Err("Ideology localisation source changed or missing".into());}
  let body=localisation.entry(e.language.clone()).or_insert_with(||format!("\u{feff}l_{}:\n",e.language));if body.lines().any(|line|line.trim_start().split_once(':').is_some_and(|(key,_)|key==e.key.as_str())){return Err("Duplicate generated localisation key".into());}body.push_str(&format!(" {}:0 \"{}\"\n",e.key,e.value));
 }
 Ok(())
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
pub struct IdeologyTypeExtension{path:String,original:String,group:String,#[serde(rename="type")] kind:IdeologyTypeDraft}
fn prepare_ideology_extensions(source:&Path,extensions:&[IdeologyTypeExtension],drafts:&[IdeologyDraft],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if extensions.is_empty(){return Ok(());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut ids=HashSet::new();let mut keys=HashSet::new();
 for raw in originals.values(){for(a,b)in crate::province_create::spans(raw)?{let token=&raw[a..b];if political_identifier(token){let id=token.to_ascii_lowercase();ids.insert(id.clone());keys.insert(id.clone());keys.insert(format!("{id}_desc"));keys.insert(format!("{id}_noun"));}}}
 let mut total=0usize;for d in drafts{total+=d.types.len();ids.insert(d.id.clone());for k in [&d.id,&format!("{}_noun",d.id),&format!("{}_desc",d.id)]{keys.insert(k.clone());}for t in &d.types{ids.insert(t.id.clone());keys.insert(t.id.clone());keys.insert(format!("{}_desc",t.id));}}
 let folder=source.join("localisation/english");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid ideology localisation folder".into());}
 let mut loc=BTreeMap::new();scan_named_loc_sources(source,&folder,"english",&mut loc,0,ideology_loc_path)?;
 for raw in loc.values(){for line in raw.lines(){if let Some((key,_))=line.trim_start().split_once(':'){keys.insert(key.trim_end().to_ascii_lowercase());}}}
 let mut counts:BTreeMap<String,usize>=BTreeMap::new();let mut bytes=0usize;
 for e in extensions{
  let t=&e.kind;total+=1;bytes=bytes.saturating_add(e.original.len());let n=counts.entry(e.group.clone()).or_default();*n+=1;
  if total>2000||*n>256||bytes>80*1024*1024||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1||!draft_ideology_id(&t.id)||[&t.name,&t.description].iter().any(|s|!valid_name(s)||s.chars().count()>100)||!ids.insert(t.id.clone())||!keys.insert(t.id.clone())||!keys.insert(format!("{}_desc",t.id)){return Err("Invalid or colliding ideology type extension".into());}
  let name=e.path.strip_prefix("common/ideologies/").ok_or("Invalid ideology path")?;let original=originals.get(name).ok_or("Missing ideology source")?;if original!=&e.original{return Err("Ideology source changed since loading".into());}
  let mut current=match files.get(&e.path){Some(b)=>String::from_utf8(b.clone()).map_err(|_|"Invalid ideology text")?,None=>original.clone()};
  let(a,b)=direct_plain_block(&current,"ideologies")?.ok_or("Missing ideology root")?;let(c,d)=direct_plain_block(&current[a..b],&e.group)?.ok_or("Missing ideology group")?;let(_,end)=direct_plain_block(&current[a+c..a+d],"types")?.ok_or("Existing plain types block required")?;
  let nl=if current.contains("\r\n"){"\r\n"}else{"\n"};current.insert_str(a+c+end,&format!("{nl}\t\t\t{} = {{}}{nl}",t.id));files.insert(e.path.clone(),current.into_bytes());
  let path=format!("localisation/english/editor_type_{}_l_english.yml",t.id);if fs::symlink_metadata(source.join(&path)).is_ok()||files.contains_key(&path){return Err("Ideology type output collision".into());}
  files.insert(path,format!("\u{feff}l_english:\n {}:0 \"{}\"\n {}_desc:0 \"{}\"\n",t.id,t.name,t.id,t.description).into_bytes());
 }
 Ok(())
}
#[derive(Deserialize)]
pub struct IdeologyRuleEdit{path:String,original:String,group:String,key:String,value:String}
fn patch_ideology_rule(raw:&str,e:&IdeologyRuleEdit)->Result<String,String>{
 if !political_identifier(&e.group)||!valid_ideology_rule(&e.key,&e.value){return Err("Invalid ideology rule".into());}
 let(a,b)=direct_plain_block(raw,"ideologies")?.ok_or("Missing ideology root")?;let(c,d)=direct_plain_block(&raw[a..b],&e.group)?.ok_or("Missing ideology group")?;let(g,h)=direct_plain_block(&raw[a+c..a+d],"rules")?.ok_or("Existing rules block required")?;let base=a+c+g;let body=&raw[base..a+c+h];let(x,y)=country_scalar_span(body,&e.key)?.ok_or("Existing direct rule required")?;
 if !matches!(&body[x..y],"yes"|"no"){return Err("Existing rule must be yes/no".into());}let mut next=raw.to_owned();next.replace_range(base+x..base+y,&e.value);Ok(next)
}
fn prepare_ideology_rule_edits(source:&Path,edits:&[IdeologyRuleEdit],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if edits.is_empty(){return Ok(());}if edits.len()>2000{return Err("Too many ideology rule edits".into());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut seen=HashSet::new();let mut bytes=0usize;
 for e in edits{bytes=bytes.saturating_add(e.original.len());if bytes>80*1024*1024||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1||!seen.insert((e.group.clone(),e.key.clone())){return Err("Invalid or duplicate ideology rule edit".into());}
  let name=e.path.strip_prefix("common/ideologies/").ok_or("Invalid ideology path")?;let original=originals.get(name).ok_or("Missing ideology source")?;if original!=&e.original{return Err("Ideology source changed since loading".into());}
  let current=match files.get(&e.path){Some(b)=>String::from_utf8(b.clone()).map_err(|_|"Invalid ideology text")?,None=>original.clone()};
  let next=patch_ideology_rule(&current,e)?;if next==current{return Err("Unchanged ideology rule".into());}files.insert(e.path.clone(),next.into_bytes());
 }Ok(())
}
#[derive(Deserialize)]
pub struct IdeologyModifierEdit{path:String,original:String,group:String,key:String,value:String}
fn patch_ideology_modifier(raw:&str,e:&IdeologyModifierEdit)->Result<String,String>{
 if !political_identifier(&e.group)||!valid_ideology_modifier(&e.key,&e.value){return Err("Invalid ideology modifier".into());}
 let(a,b)=direct_plain_block(raw,"ideologies")?.ok_or("Missing ideology root")?;let(c,d)=direct_plain_block(&raw[a..b],&e.group)?.ok_or("Missing ideology group")?;let(g,h)=direct_plain_block(&raw[a+c..a+d],"modifiers")?.ok_or("Existing modifiers block required")?;let base=a+c+g;let body=&raw[base..a+c+h];let(x,y)=country_scalar_span(body,&e.key)?.ok_or("Existing direct modifier required")?;
 if !valid_modifier_value(&body[x..y]){return Err("Existing modifier must be numeric".into());}let mut next=raw.to_owned();next.replace_range(base+x..base+y,&e.value);Ok(next)
}
fn prepare_ideology_modifier_edits(source:&Path,edits:&[IdeologyModifierEdit],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if edits.is_empty(){return Ok(());}if edits.len()>2000{return Err("Too many ideology modifier edits".into());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut seen=HashSet::new();let mut bytes=0usize;
 for e in edits{bytes=bytes.saturating_add(e.original.len());if bytes>80*1024*1024||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1||!seen.insert((e.group.clone(),e.key.clone())){return Err("Invalid or duplicate ideology modifier edit".into());}
  let name=e.path.strip_prefix("common/ideologies/").ok_or("Invalid ideology path")?;let original=originals.get(name).ok_or("Missing ideology source")?;if original!=&e.original{return Err("Ideology source changed since loading".into());}
  let current=match files.get(&e.path){Some(b)=>String::from_utf8(b.clone()).map_err(|_|"Invalid ideology text")?,None=>original.clone()};
  let next=patch_ideology_modifier(&current,e)?;if next==current{return Err("Unchanged ideology modifier".into());}files.insert(e.path.clone(),next.into_bytes());
 }Ok(())
}
#[derive(Deserialize)]
pub struct IdeologyAttributeEdit{path:String,original:String,group:String,key:String,value:String}
fn patch_ideology_attribute(raw:&str,e:&IdeologyAttributeEdit)->Result<String,String>{
 if !political_identifier(&e.group)||!valid_ideology_attribute(&e.key,&e.value){return Err("Invalid ideology attribute".into());}
 let(a,b)=direct_plain_block(raw,"ideologies")?.ok_or("Missing ideology root")?;let(c,d)=direct_plain_block(&raw[a..b],&e.group)?.ok_or("Missing ideology group")?;let base=a+c;let body=&raw[base..a+d];let(x,y)=country_scalar_span(body,&e.key)?.ok_or("Existing direct attribute required")?;
 if !valid_ideology_attribute(&e.key,&body[x..y]){return Err("Unsupported existing ideology attribute".into());}let mut next=raw.to_owned();next.replace_range(base+x..base+y,&e.value);Ok(next)
}
fn prepare_ideology_attribute_edits(source:&Path,edits:&[IdeologyAttributeEdit],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if edits.is_empty(){return Ok(());}if edits.len()>2000{return Err("Too many ideology attribute edits".into());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut seen=HashSet::new();let mut bytes=0usize;
 for e in edits{bytes=bytes.saturating_add(e.original.len());if bytes>80*1024*1024||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1||!seen.insert((e.group.clone(),e.key.clone())){return Err("Invalid or duplicate ideology attribute edit".into());}
  let name=e.path.strip_prefix("common/ideologies/").ok_or("Invalid ideology path")?;let original=originals.get(name).ok_or("Missing ideology source")?;if original!=&e.original{return Err("Ideology source changed since loading".into());}
  let current=match files.get(&e.path){Some(b)=>String::from_utf8(b.clone()).map_err(|_|"Invalid ideology text")?,None=>original.clone()};
  let next=patch_ideology_attribute(&current,e)?;if next==current{return Err("Unchanged ideology attribute".into());}files.insert(e.path.clone(),next.into_bytes());
 }Ok(())
}
#[derive(Deserialize)]
pub struct IdeologyIconDraft{domain:String,id:String,bytes:Vec<u8>,#[serde(default)] binding:Option<OriginalIconBinding>,#[serde(default)] tag:Option<String>}
fn ideology_icon_sprite(d:&IdeologyIconDraft)->Result<String,String>{
 if !draft_ideology_id(&d.id)||!matches!(d.domain.as_str(),"ideology"|"ideology_type"){return Err("Invalid ideology icon target".into());}
 if d.tag.as_ref().is_some_and(|t|!valid_new_country_tag(t)||d.binding.is_some()){return Err("Invalid national ideology icon".into());}
 Ok(format!("GFX_ideology_{}{}{}",d.tag.as_ref().map(|t|format!("{t}_")).unwrap_or_default(),d.id,if d.domain=="ideology"{"_group"}else{""}))
}
fn scan_icon_sprite_collisions(folder:&Path,source:&Path,names:&HashSet<String>,count:&mut usize,depth:usize)->Result<(),String>{
 if depth>16{return Err("Interface scan depth exceeded".into());}
 for entry in fs::read_dir(folder).map_err(|e|e.to_string())?{let entry=entry.map_err(|e|e.to_string())?;let path=entry.path();let ty=entry.file_type().map_err(|e|e.to_string())?;
  if ty.is_symlink(){return Err("Linked interface source unsupported".into());}
  if ty.is_dir(){scan_icon_sprite_collisions(&path,source,names,count,depth+1)?;continue;}
  if !path.extension().and_then(|x|x.to_str()).is_some_and(|x|x.eq_ignore_ascii_case("gfx")){continue;}
  *count+=1;if *count>10000||!ty.is_file()||entry.metadata().map_err(|e|e.to_string())?.len()>16*1024*1024||!fs::canonicalize(&path).map_err(|e|e.to_string())?.starts_with(source){return Err("Invalid or excessive interface sources".into());}
  let raw=fs::read_to_string(path).map_err(|_|"Unsupported interface text encoding")?;
  for token in raw.split(|c:char|!c.is_ascii_alphanumeric()&&c!='_'){if names.contains(&token.to_ascii_lowercase()){return Err("Existing ideology sprite collision".into());}}
 }Ok(())
}
#[derive(Clone,Deserialize,serde::Serialize,PartialEq,Eq)]
struct OriginalIconBinding{path:String,texture:String,digest:String}
#[derive(serde::Serialize)]
pub struct OriginalIconTarget{domain:String,id:String,binding:OriginalIconBinding}
struct OriginalIconSlot{target:OriginalIconTarget,start:usize,end:usize}
fn icon_digest(raw:&str)->String{use sha2::{Digest,Sha256};let digest=Sha256::digest(raw.as_bytes());digest.iter().map(|b|format!("{b:02x}")).collect()}
fn original_icon_names(source:&Path)->Result<BTreeMap<String,(String,String)>,String>{
 let raws=flat_country_texts(source,"common/ideologies")?;let mut counts:BTreeMap<String,Vec<(String,String)>>=BTreeMap::new();
 for raw in raws.values(){let Some((a,b))=direct_plain_block(raw,"ideologies")?else{continue};let root=&raw[a..b];for group in direct_child_blocks(root)?{
  if draft_ideology_id(&group){counts.entry(format!("gfx_ideology_{group}_group")).or_default().push(("ideology".into(),group.clone()));}
  let(a,b)=direct_plain_block(root,&group)?.ok_or("Missing ideology group")?;let body=&root[a..b];if let Some((a,b))=direct_plain_block(body,"types")?{for ty in direct_child_blocks(&body[a..b])?{if draft_ideology_id(&ty){counts.entry(format!("gfx_ideology_{ty}")).or_default().push(("ideology_type".into(),ty));}}}
 }}
 Ok(counts.into_iter().filter_map(|(k,mut v)|if v.len()==1{Some((k,v.pop().unwrap()))}else{None}).collect())
}
fn read_icon_gfx(source:&Path,folder:&Path,depth:usize,out:&mut BTreeMap<String,String>,bytes:&mut usize)->Result<(),String>{
 if depth>16{return Err("Interface scan depth exceeded".into());}
 for entry in fs::read_dir(folder).map_err(|e|e.to_string())?{let e=entry.map_err(|e|e.to_string())?;let p=e.path();let ty=e.file_type().map_err(|e|e.to_string())?;if ty.is_symlink(){return Err("Linked interface source unsupported".into());}
  if ty.is_dir(){read_icon_gfx(source,&p,depth+1,out,bytes)?;continue;}
  if !p.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("gfx")){continue;}
  let size=e.metadata().map_err(|e|e.to_string())?.len();*bytes=bytes.saturating_add(size as usize);if out.len()>=10000||*bytes>128*1024*1024||size>16*1024*1024||!ty.is_file()||!fs::canonicalize(&p).map_err(|e|e.to_string())?.starts_with(source){return Err("Invalid or excessive GFX sources".into());}
  let relative=p.strip_prefix(source).map_err(|_|"Invalid GFX path")?.to_str().ok_or("Invalid GFX filename")?.replace('\\',"/");out.insert(relative,fs::read_to_string(p).map_err(|_|"Unsupported GFX text encoding")?);
 }Ok(())
}
fn safe_original_icon_texture(source:&Path,path:&str)->bool{
 if !path.starts_with("gfx/")||path.split('/').any(|p|p.is_empty()||p=="."||p==".."||!p.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b' '|b'-')))||!path.rsplit('.').next().is_some_and(|e|matches!(e.to_ascii_lowercase().as_str(),"dds"|"png"|"tga")){return false;}
 let p=source.join(path);fs::symlink_metadata(&p).is_ok_and(|m|m.is_file()&&!m.file_type().is_symlink())&&fs::canonicalize(p).is_ok_and(|p|p.starts_with(source))
}
fn original_icon_slots(source:&Path)->Result<(BTreeMap<String,String>,BTreeMap<String,OriginalIconSlot>,Vec<String>),String>{
 let names=original_icon_names(source)?;let folder=source.join("interface");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid interface source".into());}
 let mut raws=BTreeMap::new();read_icon_gfx(source,&canonical,0,&mut raws,&mut 0)?;
 let mut occurrences:BTreeMap<String,usize>=BTreeMap::new();let mut slots=BTreeMap::new();let mut diagnostics=Vec::new();
 for (path,raw) in &raws{
  // Count candidate names even in brace-malformed files. A malformed duplicate
  // must never make a valid file appear to contain a uniquely editable sprite.
  // If tokenization itself fails, we cannot establish uniqueness: fail closed.
  let ts=crate::province_create::spans(raw).map_err(|e|format!("{path}: {e}"))?;
  let mut balance=0i64;let mut bad=false;
  for &(a,b) in &ts{let value=&raw[a..b];let key=value.trim_matches('"').to_ascii_lowercase();if names.contains_key(&key){*occurrences.entry(key).or_default()+=1;}
   match value{"{"=>balance+=1,"}"=>{balance-=1;if balance<0{bad=true;}},_=>{}}
  }
  if bad||balance!=0{diagnostics.push(format!("{path}: Unbalanced GFX script"));continue;}
  let tok=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0usize;let mut root=false;let mut digest=None;
  for(i,&(a,b))in ts.iter().enumerate(){let value=&raw[a..b];
   match value{"{"=>{if depth==0{root=i>=2&&tok(i-2).is_some_and(|t|t.eq_ignore_ascii_case("spriteTypes"))&&tok(i-1)==Some("=");}depth+=1;},"}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced GFX script")?;if depth==0{root=false;}},
    kind if kind.eq_ignore_ascii_case("spriteType")&&depth==1&&root&&tok(i+1)==Some("=")&&tok(i+2)==Some("{")&&tok(i+9)==Some("}")&&tok(i+4)==Some("=")&&tok(i+7)==Some("=")=>{
     let (name_index,texture_index)=match(tok(i+3),tok(i+6)){(Some("name"),Some(t)) if t.eq_ignore_ascii_case("texturefile")=>(i+5,i+8),(Some(t),Some("name")) if t.eq_ignore_ascii_case("texturefile")=>(i+8,i+5),_=>continue};
     let Some(name)=tok(name_index).and_then(|s|s.strip_prefix('"')).and_then(|s|s.strip_suffix('"'))else{continue};let key=name.to_ascii_lowercase();let Some((domain,id))=names.get(&key)else{continue};
     let expected=format!("GFX_ideology_{}{}",id,if domain=="ideology"{"_group"}else{""});if name!=expected{continue;}
     let Some(texture)=tok(texture_index).and_then(|s|s.strip_prefix('"')).and_then(|s|s.strip_suffix('"'))else{continue};if !safe_original_icon_texture(source,texture){continue;}
     let (start,end)=ts[texture_index];let hash=digest.get_or_insert_with(||icon_digest(raw)).clone();
     slots.insert(key,OriginalIconSlot{target:OriginalIconTarget{domain:domain.clone(),id:id.clone(),binding:OriginalIconBinding{path:path.clone(),texture:texture.into(),digest:hash}},start,end});
    },_=>{}
   }
  }if depth!=0{return Err("Unbalanced GFX script".into());}
 }
 slots.retain(|key,_|occurrences.get(key)==Some(&1));Ok((raws,slots,diagnostics))
}
#[derive(serde::Serialize)]
pub struct OriginalIconScan{targets:Vec<OriginalIconTarget>,diagnostics:Vec<String>}
#[tauri::command]
pub async fn list_original_ideology_icons()->Result<OriginalIconScan,String>{
 tauri::async_runtime::spawn_blocking(||{let source=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(|e|e.to_string())?;let (_,slots,diagnostics)=original_icon_slots(&source)?;Ok(OriginalIconScan{targets:slots.into_values().map(|s|s.target).collect(),diagnostics})}).await.map_err(|e|e.to_string())?
}
fn prepare_original_icon_edits(source:&Path,icons:&[IdeologyIconDraft],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if !icons.iter().any(|e|e.binding.is_some()){return Ok(());}
 let (raws,slots,_diagnostics)=original_icon_slots(source)?;let mut patches:BTreeMap<String,Vec<(usize,usize,String)>>=BTreeMap::new();let mut output=BTreeMap::new();let mut seen=HashSet::new();
 for e in icons.iter().filter(|e|e.binding.is_some()){
  let sprite=ideology_icon_sprite(e)?;if !seen.insert(sprite.to_ascii_lowercase())||!crate::country_flags::native_tga(&e.bytes,64,64){return Err("Invalid or duplicate original icon".into());}
  let slot=slots.get(&sprite.to_ascii_lowercase()).ok_or("Original ideology sprite missing or ambiguous")?;
  if slot.target.domain!=e.domain||slot.target.id!=e.id||e.binding.as_ref()!=Some(&slot.target.binding){return Err("Original ideology sprite changed since loading".into());}
  let relative=format!("gfx/interface/ideologies/editor_{}.tga",sprite.strip_prefix("GFX_ideology_").ok_or("Invalid sprite name")?);
  if fs::symlink_metadata(source.join(&relative)).is_ok()||files.contains_key(&relative)||output.contains_key(&relative){return Err("Ideology texture output collision".into());}
  output.insert(relative.clone(),e.bytes.clone());patches.entry(slot.target.binding.path.clone()).or_default().push((slot.start,slot.end,format!("\"{relative}\"")));
 }
 for (path,mut edits) in patches{if files.contains_key(&path){return Err("GFX output collision".into());}let mut raw=raws.get(&path).ok_or("Missing original GFX source")?.clone();edits.sort_by_key(|e|std::cmp::Reverse(e.0));for(a,b,value)in edits{raw.replace_range(a..b,&value);}output.insert(path,raw.into_bytes());}
 files.extend(output);Ok(())
}
fn prepare_ideology_icons(source:&Path,icons:&[IdeologyIconDraft],drafts:&[IdeologyDraft],extensions:&[IdeologyTypeExtension],countries:&[NewCountryPlan],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if icons.is_empty(){return Ok(());}if icons.len()>200{return Err("Too many ideology icons".into());}
 let mut names=HashSet::new();let mut output=BTreeMap::new();let mut gfx=String::from("spriteTypes = {\n");
 let national=icons.iter().any(|e|e.tag.is_some());let original_names=if national{original_icon_names(source)?}else{BTreeMap::new()};let tag_files=if national{flat_country_texts(source,"common/country_tags")?}else{BTreeMap::new()};
 for d in icons.iter().filter(|d|d.binding.is_none()){
  let valid_target=if d.domain=="ideology"{drafts.iter().any(|x|x.id==d.id)}else{drafts.iter().any(|x|x.types.iter().any(|t|t.id==d.id))||extensions.iter().any(|e|e.kind.id==d.id)};
  let sprite=ideology_icon_sprite(d)?;let valid_target=if let Some(tag)=&d.tag{let base=format!("gfx_ideology_{}{}",d.id,if d.domain=="ideology"{"_group"}else{""});let known=valid_target||original_names.get(&base).is_some_and(|(domain,id)|domain==&d.domain&&id==&d.id);let mut registered=0;for raw in tag_files.values(){if let Some((a,b))=country_scalar_span(raw,tag)?{let path=raw[a..b].strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Invalid country definition")?;if !path.starts_with("countries/")||path.contains(['\\',':','\0'])||path.split('/').any(|p|p.is_empty()||p=="."||p=="..")||!fs::canonicalize(source.join("common").join(path)).is_ok_and(|p|p.starts_with(source)&&p.is_file()){return Err("Invalid national icon country source".into());}registered+=1;}}known&&registered+countries.iter().filter(|c|c.request.tag==*tag).count()==1}else{valid_target};if !valid_target||!names.insert(sprite.to_ascii_lowercase())||!crate::country_flags::native_tga(&d.bytes,64,64){return Err("Invalid or colliding ideology icon".into());}
  let relative=format!("gfx/interface/ideologies/editor_{}.tga",sprite.strip_prefix("GFX_ideology_").ok_or("Invalid sprite name")?);
  if fs::symlink_metadata(source.join(&relative)).is_ok()||files.contains_key(&relative)||output.contains_key(&relative){return Err("Ideology texture path collision".into());}
  gfx.push_str(&format!(" spriteType = {{\n  name = \"{sprite}\"\n  texturefile = \"{relative}\"\n }}\n"));output.insert(relative,d.bytes.clone());
 }
 if names.is_empty(){return prepare_original_icon_edits(source,icons,files);}
 let interface=source.join("interface");let canonical=fs::canonicalize(&interface).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&interface).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid interface source".into());}
 scan_icon_sprite_collisions(&canonical,source,&names,&mut 0,0)?;
 gfx.push_str("}\n");let path="interface/zz_editor_ideology_icons.gfx".to_owned();if fs::symlink_metadata(source.join(&path)).is_ok()||files.contains_key(&path){return Err("Ideology sprite file collision".into());}
 output.insert(path,gfx.into_bytes());files.extend(output);prepare_original_icon_edits(source,icons,files)
}
// Read-only preparation uses the same authority as actual mod export. No game or mod files are written.
#[tauri::command]
pub async fn preflight_ideology_icons(icons:Vec<IdeologyIconDraft>,drafts:Vec<IdeologyDraft>,extensions:Vec<IdeologyTypeExtension>,countries:Vec<NewCountryPlan>)->Result<Vec<String>,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;
  let mut files=BTreeMap::new();
  prepare_ideology_icons(&source,&icons,&drafts,&extensions,&countries,&mut files)?;
  crate::vanilla_loader::verify_export_roots(&data,&source)?;
  Ok(files.into_keys().collect())
 }).await.map_err(|e|e.to_string())?
}
const GENERATED_GFX_PATH:&str="interface/hoi4_editor_generated.gfx";
// Standalone new sprite package: rederive output in Rust, never accept arbitrary script bytes.
fn prepare_generic_gfx(source:&Path,name:&str,texture:&str)->Result<(String,String),String>{
 let suffix=name.strip_prefix("GFX_").ok_or("Invalid GFX name")?;
 if suffix.is_empty()||suffix.len()>120||!suffix.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Invalid GFX name".into());}
 if !safe_original_icon_texture(source,texture)||texture.split('/').any(|p|p.ends_with(['.',' '])){return Err("Invalid texture path".into());}
 let bytes=crate::asset_sources::exact_gfx_texture(source,texture)?;
 let folder=source.join("interface");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;
 if canonical!=folder{return Err("Redirected interface source".into());}
 let mut raws=BTreeMap::new();read_icon_gfx(source,&canonical,0,&mut raws,&mut 0)?;
 if raws.keys().any(|p|p.eq_ignore_ascii_case(GENERATED_GFX_PATH)){return Err("Generated GFX path collision".into());}
 let mut paths=HashSet::new();
 for (path,raw) in &raws{
  if !paths.insert(path.to_ascii_lowercase()){return Err("Ambiguous GFX file path".into());}
  // Conservative collision check also catches names in unsupported sprite types and malformed scripts.
  if raw.split(|c:char|!c.is_ascii_alphanumeric()&&c!='_').any(|t|t.eq_ignore_ascii_case(name)){return Err("Existing GFX name collision".into());}
 }
 let text=format!("spriteTypes = {{\n\tspriteType = {{\n\t\tname = \"{name}\"\n\t\ttexturefile = \"{texture}\"\n\t}}\n}}\n");
 use sha2::{Digest,Sha256};let digest=Sha256::digest(&bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();
 Ok((text,digest))
}
#[tauri::command]
pub async fn export_generic_gfx(name:String,texture:String,expected:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;
  let source=fs::canonicalize(source).map_err(|e|e.to_string())?;let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
  let (text,digest)=prepare_generic_gfx(&source,&name,&texture)?;
  if expected!=text{return Err("GFX preview changed".into());}
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
  let slug=format!("hoi4_gfx_{}_{stamp}",std::process::id());
  let output=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
  let descriptor=format!("name=\"HOI4 Sprite {stamp}\"\ntags={{\n \"Graphics\"\n}}\n");
  crate::export_package::publish(&output,&slug,&descriptor,vec![(GENERATED_GFX_PATH.into(),text.clone().into_bytes())],||{
   crate::vanilla_loader::verify_export_roots(&root,&source)?;
   if prepare_generic_gfx(&source,&name,&texture)?!=(text,digest){return Err("GFX source changed during export".into());}Ok(())
  })
 }).await.map_err(|e|e.to_string())?
}
// Only a unique literal single-frame sprite with known fields can be replaced.
// Token spans preserve comments, whitespace, BOM and unrelated sprite declarations.
fn generic_replacement_span(raw:&str,name:&str)->Result<Option<(usize,usize)>,String>{
 let ts=crate::province_create::spans(raw)?;let tok=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut root=false;let mut result=None;
 for(i,&(a,b))in ts.iter().enumerate(){
  match &raw[a..b]{
   "{"=>{if depth==0{root=i>=2&&tok(i-2).is_some_and(|t|t.eq_ignore_ascii_case("spriteTypes"))&&tok(i-1)==Some("=");}depth+=1;},
   "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced GFX source")?;if depth==0{root=false;}},
   kind if kind.eq_ignore_ascii_case("spriteType")&&depth==1&&root&&tok(i+1)==Some("=")&&tok(i+2)==Some("{")=>{
    let mut j=i+3;let mut fields=BTreeMap::new();let mut plain=true;
    while let Some(t)=tok(j){if t=="}"{break;}if !matches!(t,"name"|"texturefile"|"noOfFrames")||tok(j+1)!=Some("=")||matches!(tok(j+2),None|Some("{"|"}"|"=")){plain=false;break;}if fields.insert(t,j+2).is_some(){plain=false;break;}j+=3;}
    if !plain||tok(j)!=Some("}")||fields.get("noOfFrames").is_some_and(|k|tok(*k)!=Some("1")){continue;}
    let Some(n)=fields.get("name").and_then(|k|tok(*k))else{continue};if n.trim_matches('"')!=name{continue;}
    let Some(k)=fields.get("texturefile")else{continue};let Some(t)=tok(*k)else{continue};
    if !t.starts_with('"')||!t.ends_with('"')||result.is_some(){return Err("Unsupported or ambiguous GFX replacement".into());}result=Some(ts[*k]);
   },_=>{}
  }
 }
 if depth!=0{return Err("Unbalanced GFX source".into());}Ok(result)
}
// Content edits may reference only an existing exact, unique, simple single-frame sprite.
pub(crate) fn verify_content_sprites(source:&Path,names:&HashSet<String>)->Result<(),String>{
 if names.is_empty(){return Ok(());}if names.len()>32{return Err("Too many content sprite references".into());}
 let dir=source.join("interface");let canonical=fs::canonicalize(&dir).map_err(|e|e.to_string())?;if canonical!=dir{return Err("Redirected interface source".into());}
 let mut raws=BTreeMap::new();read_icon_gfx(source,&canonical,0,&mut raws,&mut 0)?;
 let mut paths=HashSet::new();for path in raws.keys(){if !paths.insert(path.to_ascii_lowercase()){return Err("Ambiguous GFX path".into());}}
 for name in names{
  let folded=name.to_ascii_lowercase();let mut count=0usize;let mut texture=None;
  for raw in raws.values(){
   if !raw.to_ascii_lowercase().contains(&folded){continue;}
   for(a,b)in crate::province_create::spans(raw)?{if raw[a..b].trim_matches('"').eq_ignore_ascii_case(name){count+=1;}}
   if let Some((a,b))=generic_replacement_span(raw,name)?{if texture.is_some(){return Err("Ambiguous content sprite".into());}texture=Some(raw[a..b].trim_matches('"').to_owned());}
  }
  if count!=1{return Err(format!("Missing or ambiguous content sprite: {name}"));}
  let path=texture.ok_or("Unsupported content sprite definition")?;if !safe_original_icon_texture(source,&path){return Err("Invalid content sprite texture".into());}
  crate::asset_sources::exact_gfx_texture(source,&path)?;
 }
 Ok(())
}
fn prepare_generic_replacement(source:&Path,name:&str,texture:&str,path:&str,original:&str)->Result<(String,String),String>{
 let suffix=name.strip_prefix("GFX_").ok_or("Invalid GFX name")?;
 if suffix.is_empty()||suffix.len()>120||!suffix.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Invalid GFX name".into());}
 if !safe_original_icon_texture(source,texture)||texture.split('/').any(|p|p.ends_with(['.',' '])){return Err("Invalid texture path".into());}
 let bytes=crate::asset_sources::exact_gfx_texture(source,texture)?;
 let folder=source.join("interface");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if canonical!=folder{return Err("Redirected interface source".into());}
 let mut raws=BTreeMap::new();read_icon_gfx(source,&canonical,0,&mut raws,&mut 0)?;
 let mut paths=HashSet::new();let mut occurrences=0usize;
 for (p,raw) in &raws{if !paths.insert(p.to_ascii_lowercase()){return Err("Ambiguous GFX file path".into());}
  // An unrelated malformed file cannot prove a collision or be edited. Skip it
  // only when the requested name is absent even as a raw case-folded substring.
  if !raw.to_ascii_lowercase().contains(&name.to_ascii_lowercase()){continue;}
  for(a,b) in crate::province_create::spans(raw)?{if raw[a..b].trim_matches('"').eq_ignore_ascii_case(name){occurrences+=1;}}
 }
 if occurrences!=1{return Err("Missing or ambiguous GFX name".into());}
 let raw=raws.get(path).ok_or("Missing exact GFX source")?;if raw!=original{return Err("Stale GFX source".into());}
 let(a,b)=generic_replacement_span(raw,name)?.ok_or("Unsupported GFX replacement")?;
 let old=raw[a..b].trim_matches('"');if old==texture{return Err("Unchanged GFX reference".into());}if !safe_original_icon_texture(source,old){return Err("Invalid original GFX texture".into());}
 let mut text=raw.clone();text.replace_range(a..b,&format!("\"{texture}\""));
 use sha2::{Digest,Sha256};let digest=Sha256::digest(&bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();Ok((text,digest))
}
#[tauri::command]
pub async fn export_generic_gfx_replacement(name:String,texture:String,path:String,original:String,expected:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;let source=fs::canonicalize(source).map_err(|e|e.to_string())?;let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
  let(text,digest)=prepare_generic_replacement(&source,&name,&texture,&path,&original)?;if expected!=text{return Err("GFX preview changed".into());}
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();let slug=format!("hoi4_gfx_{}_{stamp}",std::process::id());let output=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
  let descriptor=format!("name=\"HOI4 Sprite Replacement {stamp}\"\ntags={{\n \"Graphics\"\n}}\n");
  crate::export_package::publish(&output,&slug,&descriptor,vec![(path.clone(),text.clone().into_bytes())],||{crate::vanilla_loader::verify_export_roots(&root,&source)?;if prepare_generic_replacement(&source,&name,&texture,&path,&original)?!=(text,digest){return Err("GFX source changed during export".into());}Ok(())})
 }).await.map_err(|e|e.to_string())?
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GenericGfxReplacement{path:String,original:String}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GenericGfxRequest{name:String,texture:String,expected:String,#[serde(default)] replacement:Option<GenericGfxReplacement>,#[serde(default)] imported:Option<Vec<u8>>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct GenericGfxDraft{name:String,texture:String,expected:String,#[serde(default)] replacement:Option<GenericGfxReplacement>,digest:String,#[serde(default)] imported:Option<Vec<u8>>}
fn imported_gfx_plan(source:&Path,name:&str,texture:&str,expected:&str,replacement:Option<&GenericGfxReplacement>,bytes:&[u8])->Result<(String,String,String),String>{
 let(id,idea)=if let Some(id)=name.strip_prefix("GFX_idea_editor_import_"){(id,true)}else{(name.strip_prefix("GFX_editor_import_").ok_or("Imported sprite namespace required")?,false)};
 if replacement.is_some()||id.is_empty()||id.len()>64||!id.as_bytes()[0].is_ascii_lowercase()||!id.bytes().all(|b|b.is_ascii_lowercase()||b.is_ascii_digit()||b==b'_'){return Err("Invalid imported sprite identity".into());}
 let filename=if idea{format!("hoi4_editor_idea_import_{id}.tga")}else{format!("hoi4_editor_import_{id}.tga")};if texture!=format!("gfx/{filename}"){return Err("Invalid imported texture path".into());}
 if bytes.len()<22||bytes.len()>18+256*256*4{return Err("Invalid imported texture size".into());}
 let w=u16::from_le_bytes([bytes[12],bytes[13]]) as usize;let h=u16::from_le_bytes([bytes[14],bytes[15]]) as usize;
 if w==0||h==0||w>256||h>256||bytes.len()!=18+w*h*4||bytes[..18].iter().enumerate().any(|(i,&b)|!matches!(i,12..=15)&&b!=match i{2=>2,16=>32,17=>8,_=>0}){return Err("Invalid imported TGA header".into());}
 let dir=source.join("gfx");if fs::canonicalize(&dir).map_err(|e|e.to_string())?!=dir{return Err("Redirected GFX texture folder".into());}
 for (i,entry) in fs::read_dir(&dir).map_err(|e|e.to_string())?.enumerate(){if i>=100000{return Err("GFX texture inventory limit".into());}let entry=entry.map_err(|e|e.to_string())?;if entry.file_name().to_string_lossy().eq_ignore_ascii_case(&filename){return Err("Imported texture path collision".into());}}
 let interface=source.join("interface");if fs::canonicalize(&interface).map_err(|e|e.to_string())?!=interface{return Err("Redirected interface source".into());}
 let mut raws=BTreeMap::new();read_icon_gfx(source,&interface,0,&mut raws,&mut 0)?;let mut paths=HashSet::new();
 for(path,raw)in &raws{if !paths.insert(path.to_ascii_lowercase())||path.eq_ignore_ascii_case(GENERATED_GFX_PATH){return Err("GFX output path collision".into());}if raw.split(|c:char|!c.is_ascii_alphanumeric()&&c!='_').any(|t|t.eq_ignore_ascii_case(name)){return Err("Existing GFX name collision".into());}}
 let text=format!("spriteTypes = {{\n\tspriteType = {{\n\t\tname = \"{name}\"\n\t\ttexturefile = \"{texture}\"\n\t}}\n}}\n");if text!=expected{return Err("Imported GFX preview mismatch".into());}
 use sha2::{Digest,Sha256};let digest=Sha256::digest(bytes).iter().map(|b|format!("{b:02x}")).collect::<String>();Ok((GENERATED_GFX_PATH.into(),text,digest))
}

fn integrated_gfx_plan(source:&Path,name:&str,texture:&str,expected:&str,replacement:Option<&GenericGfxReplacement>,imported:Option<&[u8]>)->Result<(String,String,String),String>{
 if let Some(bytes)=imported{return imported_gfx_plan(source,name,texture,expected,replacement,bytes);}
 let lower=name.to_ascii_lowercase();if lower.starts_with("gfx_ideology_")||lower.starts_with("gfx_trait_"){return Err("Reserved domain sprite namespace".into());}
 if expected.len()>8*1024*1024||replacement.is_some_and(|r|r.original.len()>8*1024*1024){return Err("GFX draft too large".into());}
 let(path,(text,digest))=if let Some(r)=replacement{(r.path.clone(),prepare_generic_replacement(source,name,texture,&r.path,&r.original)?)}else{(GENERATED_GFX_PATH.into(),prepare_generic_gfx(source,name,texture)?)};
 if text!=expected{return Err("GFX preview changed".into());}Ok((path,text,digest))
}
fn integrated_gfx_files(source:&Path,drafts:&[GenericGfxDraft])->Result<Vec<(String,Vec<u8>)>,String>{
 if drafts.len()>16{return Err("Too many generic GFX edits".into());}
 let mut seen=HashSet::new();let mut size=0usize;
 let mut replacements:BTreeMap<String,(String,Vec<(usize,usize,String)>)>=BTreeMap::new();
 let mut generated:BTreeMap<String,String>=BTreeMap::new();let mut paths=HashSet::new();let mut imported_files=Vec::new();
 for d in drafts{
  if !seen.insert(d.name.to_ascii_lowercase()){return Err("Duplicate GFX name".into());}
  size=size.checked_add(d.expected.len()).and_then(|s|s.checked_add(d.replacement.as_ref().map_or(0,|r|r.original.len()))).and_then(|s|s.checked_add(d.imported.as_ref().map_or(0,Vec::len))).ok_or("GFX draft byte limit exceeded")?;
  if size>24*1024*1024{return Err("GFX draft byte limit exceeded".into());}
  let(path,_text,digest)=integrated_gfx_plan(source,&d.name,&d.texture,&d.expected,d.replacement.as_ref(),d.imported.as_deref())?;
  if let Some(bytes)=&d.imported{if !paths.insert(d.texture.to_ascii_lowercase()){return Err("Imported texture collision".into());}imported_files.push((d.texture.clone(),bytes.clone()));}
  if digest!=d.digest{return Err("GFX texture changed since staging".into());}
  if let Some(r)=&d.replacement{
   if path.eq_ignore_ascii_case(GENERATED_GFX_PATH){return Err("Generated GFX path collision".into());}
   let(a,b)=generic_replacement_span(&r.original,&d.name)?.ok_or("Missing GFX source span")?;
   let entry=replacements.entry(path).or_insert_with(||(r.original.clone(),Vec::new()));
   if entry.0!=r.original{return Err("Conflicting GFX baseline".into());}
   entry.1.push((a,b,format!("\"{}\"",d.texture)));
  }else{generated.insert(d.name.clone(),d.texture.clone());}
 }
 let mut files=Vec::new();
 for(path,(mut raw,mut spans))in replacements{
  if !paths.insert(path.to_ascii_lowercase()){return Err("Ambiguous GFX output path".into());}
  spans.sort_by_key(|(a,_,_)|std::cmp::Reverse(*a));let mut limit=raw.len();
  for(a,b,text)in spans{if a>=b||b>limit{return Err("Overlapping GFX edits".into());}raw.replace_range(a..b,&text);limit=a;}
  files.push((path,raw.into_bytes()));
 }
 if !generated.is_empty(){
  let mut raw=String::from("spriteTypes = {\n");
  for(name,texture)in generated{raw.push_str(&format!("\tspriteType = {{\n\t\tname = \"{name}\"\n\t\ttexturefile = \"{texture}\"\n\t}}\n"));}
  raw.push_str("}\n");files.push((GENERATED_GFX_PATH.into(),raw.into_bytes()));
 }
 files.extend(imported_files);Ok(files)
}
pub(crate) fn validated_generated_sprites(source:&Path,drafts:&[GenericGfxDraft])->Result<HashSet<String>,String>{integrated_gfx_files(source,drafts)?;Ok(generated_sprite_names(drafts))}
fn generated_sprite_names(drafts:&[GenericGfxDraft])->HashSet<String>{drafts.iter().filter(|d|d.replacement.is_none()).map(|d|d.name.clone()).collect()}
#[tauri::command]
pub async fn preflight_generic_gfx_batch(drafts:Vec<GenericGfxDraft>)->Result<(),String>{
 tauri::async_runtime::spawn_blocking(move||{let(data,source)=crate::vanilla_loader::export_roots()?;let source=fs::canonicalize(source).map_err(|e|e.to_string())?;integrated_gfx_files(&source,&drafts)?;crate::vanilla_loader::verify_export_roots(&data,&source)}).await.map_err(|e|e.to_string())?
}
#[tauri::command]
pub async fn preflight_generic_gfx(request:GenericGfxRequest)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{let(data,source)=crate::vanilla_loader::export_roots()?;let source=fs::canonicalize(source).map_err(|e|e.to_string())?;let(_,_,digest)=integrated_gfx_plan(&source,&request.name,&request.texture,&request.expected,request.replacement.as_ref(),request.imported.as_deref())?;crate::vanilla_loader::verify_export_roots(&data,&source)?;Ok(digest)}).await.map_err(|e|e.to_string())?
}
#[derive(Deserialize)]
pub struct FactionNameDraft{group:String,path:Option<String>,original:Option<String>,names:Vec<String>}
fn faction_key(group:&str,index:usize)->String{format!("EDITOR_DYNAMIC_FACTION_{group}_{}",index+1)}
fn faction_name_span(raw:&str,group:&str)->Result<(usize,Option<usize>),String>{
 let(a,b)=direct_plain_block(raw,"ideologies")?.ok_or("Missing ideology root")?;let(c,d)=direct_plain_block(&raw[a..b],group)?.ok_or("Missing ideology group")?;let base=a+c;let body=&raw[base..a+d];
 if let Some((x,y))=direct_plain_block(body,"dynamic_faction_names")?{let list=&body[x..y];for(s,t)in crate::province_create::spans(list)?{let key=list[s..t].strip_prefix('"').and_then(|v|v.strip_suffix('"')).ok_or("Existing faction pool must be quoted keys")?;if key.is_empty()||key.len()>256||!key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Unsupported existing faction key".into());}}return Ok((base+y,Some(base+x)));}
 Ok((a+d,None))
}
fn patch_faction_names(raw:&str,group:&str,names:&[String],existing:bool)->Result<String,String>{
 let(at,start)=faction_name_span(raw,group)?;if existing!=start.is_some(){return Err("Expected original faction pool or new group".into());}
 let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};let mut text=String::new();if !existing{text.push_str(&format!("{nl}\t\tdynamic_faction_names = {{"));}
 for i in 0..names.len(){text.push_str(&format!("{nl}\t\t\t\"{}\"",faction_key(group,i)));}if !existing{text.push_str(&format!("{nl}\t\t}}"));}text.push_str(nl);let mut next=raw.to_owned();next.insert_str(at,&text);Ok(next)
}
fn faction_loc_collision_scan(source:&Path,folder:&Path,keys:&HashSet<String>,count:&mut usize,bytes:&mut u64,depth:usize)->Result<(),String>{
 if depth>16{return Err("Faction localisation scan depth exceeded".into());}
 for entry in fs::read_dir(folder).map_err(|e|e.to_string())?{let e=entry.map_err(|e|e.to_string())?;let p=e.path();let ty=e.file_type().map_err(|e|e.to_string())?;if ty.is_symlink(){return Err("Linked localisation unsupported".into());}
  if ty.is_dir(){faction_loc_collision_scan(source,&p,keys,count,bytes,depth+1)?;continue;}if !p.file_name().and_then(|n|n.to_str()).is_some_and(|n|n.to_ascii_lowercase().ends_with("_l_english.yml")){continue;}
  *count+=1;let len=e.metadata().map_err(|e|e.to_string())?.len();*bytes=bytes.saturating_add(len);if *count>10000||*bytes>512*1024*1024||len>32*1024*1024||!ty.is_file()||!fs::canonicalize(&p).map_err(|e|e.to_string())?.starts_with(source){return Err("Excessive or invalid faction localisation source".into());}
  let raw=fs::read_to_string(p).map_err(|_|"Unsupported localisation encoding")?;for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated faction name key already exists".into());}}}
 }Ok(())
}
fn prepare_faction_names(source:&Path,edits:&[FactionNameDraft],drafts:&[IdeologyDraft],files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if edits.is_empty(){return Ok(());}if edits.len()>100{return Err("Too many faction name pools".into());}
 let originals=flat_country_texts(source,"common/ideologies")?;let groups=ideology_groups(source)?;let mut seen=HashSet::new();let mut keys=HashSet::new();let mut total=0usize;let mut bytes=0usize;let mut output=BTreeMap::new();
 for e in edits{total+=e.names.len();bytes=bytes.saturating_add(e.original.as_ref().map_or(0,String::len));if total>1000||bytes>80*1024*1024||!draft_ideology_id(&e.group)||!seen.insert(e.group.clone())||e.names.is_empty()||e.names.len()>32||e.names.iter().any(|n|!valid_name(n)||n.chars().count()>100)||e.names.iter().collect::<HashSet<_>>().len()!=e.names.len(){return Err("Invalid faction name pool".into());}
  let (path,baseline,existing)=match (&e.path,&e.original){(Some(p),Some(raw))=>{let name=p.strip_prefix("common/ideologies/").ok_or("Invalid faction source path")?;if originals.get(name)!=Some(raw)||!groups.contains(&e.group)||groups.iter().filter(|g|g.eq_ignore_ascii_case(&e.group)).count()!=1{return Err("Original faction group changed or ambiguous".into());}(p.clone(),raw.clone(),true)},(None,None)=>{if !drafts.iter().any(|d|d.id==e.group){return Err("Missing draft faction group".into());}let p=format!("common/ideologies/zz_editor_{}.txt",e.group);let raw=String::from_utf8(files.get(&p).ok_or("Missing generated ideology")?.clone()).map_err(|_|"Invalid generated ideology text")?;(p,raw,false)},_=>return Err("Invalid faction source binding".into())};
  let current=match output.get(&path).or_else(||files.get(&path)){Some(b)=>String::from_utf8(b.clone()).map_err(|_|"Invalid ideology text")?,None=>baseline};
  let next=patch_faction_names(&current,&e.group,&e.names,existing)?;output.insert(path,next.into_bytes());
  let loc_path=format!("localisation/english/editor_dynamic_faction_{}_l_english.yml",e.group);if files.contains_key(&loc_path)||output.contains_key(&loc_path)||fs::symlink_metadata(source.join(&loc_path)).is_ok(){return Err("Faction localisation output collision".into());}
  let mut loc=String::from("\u{feff}l_english:\n");for(i,name)in e.names.iter().enumerate(){let key=faction_key(&e.group,i);if !keys.insert(key.to_ascii_lowercase()){return Err("Duplicate faction key".into());}loc.push_str(&format!(" {key}:0 \"{name}\"\n"));}output.insert(loc_path,loc.into_bytes());
 }
 for raw in originals.values(){for (a,b)in crate::province_create::spans(raw)?{if keys.contains(&raw[a..b].trim_matches('"').to_ascii_lowercase()){return Err("Faction key already referenced in original ideology".into());}}}
 for (path,b)in files.iter().filter(|(p,_)|p.ends_with(".yml")){let _=path;let raw=std::str::from_utf8(b).map_err(|_|"Invalid generated localisation")?;for line in raw.lines(){if let Some((key,_))=line.trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated faction localisation collision".into());}}}}
 let folder=source.join("localisation");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid localisation root".into());}
 faction_loc_collision_scan(source,&canonical,&keys,&mut 0,&mut 0,0)?;files.extend(output);Ok(())
}
#[derive(Deserialize)]
pub struct CharacterDraft{id:String,name:String,#[serde(default)] leaders:Vec<CountryLeaderDraft>,#[serde(default)] military:Option<MilitaryDraft>,#[serde(default)] advisors:Vec<AdvisorDraft>,#[serde(default)] runtime:Option<CharacterRuntime>,#[serde(default)] portraits:Vec<CharacterPortrait>,#[serde(default)] scientist:Option<ScientistDraft>}
#[derive(Deserialize)]
struct CharacterPortrait{category:String,size:String,bytes:Vec<u8>}
#[derive(Deserialize)]
struct CharacterRuntime{kind:String,from:String,target:String,#[serde(default)] size:Option<u8>}
#[derive(Deserialize)]
struct CountryLeaderDraft{ideology:String,#[serde(default)] expire:Option<String>,#[serde(default)] traits:Vec<String>}
fn leader_type_catalog(source:&Path,drafts:&[IdeologyDraft],extensions:&[IdeologyTypeExtension])->Result<BTreeMap<String,String>,String>{
 let raws=flat_country_texts(source,"common/ideologies")?;let mut groups:BTreeMap<String,usize>=BTreeMap::new();let mut rows=Vec::new();
 for raw in raws.values(){let Some((a,b))=direct_plain_block(raw,"ideologies")?else{continue};let root=&raw[a..b];for group in direct_child_blocks(root)?{*groups.entry(group.to_ascii_lowercase()).or_default()+=1;let(a,b)=direct_plain_block(root,&group)?.ok_or("Missing ideology group")?;let body=&root[a..b];if let Some((a,b))=direct_plain_block(body,"types")?{for ty in direct_child_blocks(&body[a..b])?{rows.push((ty,group.clone()));}}}}
 for d in drafts{*groups.entry(d.id.to_ascii_lowercase()).or_default()+=1;for t in &d.types{rows.push((t.id.clone(),d.id.clone()));}}
 for e in extensions{rows.push((e.kind.id.clone(),e.group.clone()));}
 let mut counts:BTreeMap<String,usize>=BTreeMap::new();for(id,_)in &rows{*counts.entry(id.to_ascii_lowercase()).or_default()+=1;}
 Ok(rows.into_iter().filter(|(id,group)|counts.get(&id.to_ascii_lowercase())==Some(&1)&&groups.get(&group.to_ascii_lowercase())==Some(&1)).collect())
}
fn valid_leader_expiry(value:&str)->bool{
 let p:Vec<_>=value.split('.').collect();if !matches!(p.len(),3|4){return false;}if !election_date_valid(&p[..3].join(".")){return false;}p.len()==3||p[3].len()<=2&&p[3].bytes().all(|b|b.is_ascii_digit())&&p[3].parse::<u32>().is_ok_and(|h|(1..=24).contains(&h))
}
fn country_leader_text(roles:&[CountryLeaderDraft],types:&BTreeMap<String,String>)->Result<String,String>{
 if roles.len()>16{return Err("Too many country leader roles".into());}let mut groups=HashSet::new();let mut out=String::new();
 for r in roles{let group=types.get(&r.ideology).ok_or("Unknown leader ideology subtype")?;if !political_identifier(&r.ideology)||!groups.insert(group.to_ascii_lowercase())||r.expire.as_ref().is_some_and(|s|!valid_leader_expiry(s)){return Err("Invalid or duplicate country leader role".into());}out.push_str(&format!("  country_leader = {{\n   ideology = {}\n",r.ideology));if let Some(expire)=&r.expire{out.push_str(&format!("   expire = \"{expire}\"\n"));}if !r.traits.is_empty(){out.push_str(&format!("   traits = {{ {} }}\n",r.traits.join(" ")));}out.push_str("  }\n");}Ok(out)
}
#[derive(Deserialize)]
#[serde(tag="role",deny_unknown_fields)]
enum MilitaryDraft{
 #[serde(rename="corps_commander")] Corps{skill:u8,attack_skill:u8,defense_skill:u8,planning_skill:u8,logistics_skill:u8,#[serde(default)] traits:Vec<String>,#[serde(default)] visible:Option<Vec<String>>},
 #[serde(rename="field_marshal")] Marshal{skill:u8,attack_skill:u8,defense_skill:u8,planning_skill:u8,logistics_skill:u8,#[serde(default)] traits:Vec<String>,#[serde(default)] visible:Option<Vec<String>>},
 #[serde(rename="navy_leader")] Navy{skill:u8,attack_skill:u8,defense_skill:u8,maneuvering_skill:u8,coordination_skill:u8,#[serde(default)] traits:Vec<String>,#[serde(default)] visible:Option<Vec<String>>},
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ScientistSkill{specialization:String,level:u32}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ScientistDraft{skills:Vec<ScientistSkill>,traits:Vec<String>,#[serde(default)] visible:Option<Vec<String>>}
fn scientist_id(s:&str)->bool{political_identifier(s)&&s.as_bytes()[0].is_ascii_alphabetic()}
fn scientist_catalog(source:&Path,root:&str)->Result<HashSet<String>,String>{
 let raws=flat_country_texts(source,root)?;if raws.is_empty()||raws.len()>500||raws.values().map(String::len).sum::<usize>()>40*1024*1024{return Err("Invalid scientist catalog".into());}
 let mut counts:BTreeMap<String,(String,usize)>=BTreeMap::new();
 for raw in raws.values(){for id in direct_child_blocks(raw)?{if !scientist_id(&id){return Err("Invalid scientist definition identity".into());}direct_plain_block(raw,&id)?;let row=counts.entry(id.to_ascii_lowercase()).or_insert((id,0));row.1+=1;}}
 Ok(counts.into_values().filter(|(_,count)|*count==1).map(|(id,_)|id).collect())
}
fn scientist_role_text(d:Option<&ScientistDraft>,specs:&HashSet<String>,traits:&HashSet<String>)->Result<String,String>{
 let Some(d)=d else{return Ok(String::new());};if d.skills.len()>32||d.traits.len()>16{return Err("Too many scientist fields".into());}
 let mut seen=HashSet::new();for s in &d.skills{if !scientist_id(&s.specialization)||!specs.contains(&s.specialization)||!seen.insert(s.specialization.to_ascii_lowercase())||!(1..=10).contains(&s.level){return Err("Invalid scientist specialization".into());}}
 seen.clear();for t in &d.traits{if !scientist_id(t)||!traits.contains(t)||!seen.insert(t.to_ascii_lowercase()){return Err("Invalid scientist trait".into());}}
 let mut out=String::from("  scientist = {\n");if !d.traits.is_empty(){out.push_str(&format!("   traits = {{ {} }}\n",d.traits.join(" ")));}if !d.skills.is_empty(){out.push_str("   skills = {\n");for s in &d.skills{out.push_str(&format!("    {} = {}\n",s.specialization,s.level));}out.push_str("   }\n");}out.push_str(&character_visibility_text(d.visible.as_deref(),true)?);out.push_str("  }\n");Ok(out)
}

fn military_role_text(d:Option<&MilitaryDraft>)->Result<String,String>{
 let Some(d)=d else{return Ok(String::new());};
 let (role,fields,traits,visible)=match d{
  MilitaryDraft::Corps{skill,attack_skill,defense_skill,planning_skill,logistics_skill,traits,visible}=>("corps_commander",[("skill",*skill),("attack_skill",*attack_skill),("defense_skill",*defense_skill),("planning_skill",*planning_skill),("logistics_skill",*logistics_skill)],traits,visible),
  MilitaryDraft::Marshal{skill,attack_skill,defense_skill,planning_skill,logistics_skill,traits,visible}=>("field_marshal",[("skill",*skill),("attack_skill",*attack_skill),("defense_skill",*defense_skill),("planning_skill",*planning_skill),("logistics_skill",*logistics_skill)],traits,visible),
  MilitaryDraft::Navy{skill,attack_skill,defense_skill,maneuvering_skill,coordination_skill,traits,visible}=>("navy_leader",[("skill",*skill),("attack_skill",*attack_skill),("defense_skill",*defense_skill),("maneuvering_skill",*maneuvering_skill),("coordination_skill",*coordination_skill)],traits,visible),
 };
 if fields.iter().any(|(_,v)|!(1..=10).contains(v)){return Err("Military skill must be an integer from 1 to 10".into());}
 if traits.len()>16||traits.iter().any(|t|!political_identifier(t))||traits.iter().map(|t|t.to_ascii_lowercase()).collect::<HashSet<_>>().len()!=traits.len(){return Err("Invalid unit trait references".into());}
 let mut out=format!("  {role} = {{\n");for (key,value) in fields{out.push_str(&format!("   {key} = {value}\n"));}if !traits.is_empty(){out.push_str(&format!("   traits = {{ {} }}\n",traits.join(" ")));}out.push_str(&character_visibility_text(visible.as_deref(),false)?);out.push_str("  }\n");Ok(out)
}
fn military_trait_refs(d:&MilitaryDraft)->(&'static str,&[String]){
 match d{MilitaryDraft::Corps{traits,..}=>("corps_commander",traits),MilitaryDraft::Marshal{traits,..}=>("field_marshal",traits),MilitaryDraft::Navy{traits,..}=>("navy_leader",traits)}
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct AdvisorDraft{slot:String,ledger:Option<String>,cost:Option<u32>,can_be_fired:Option<bool>,traits:Vec<String>,#[serde(default)] rules:Option<AdvisorRules>}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct AdvisorRules{allowed:Option<bool>,visible:Vec<String>,available:Vec<String>,ai_factor:Option<String>,#[serde(default)] on_add:Option<Vec<String>>,#[serde(default)] on_remove:Option<Vec<String>>}
fn advisor_rule_line(raw:&str)->Result<String,String>{
 let(key,value)=raw.split_once(' ').ok_or("Invalid advisor condition")?;
 if key=="always"&&matches!(value,"yes"|"no"){return Ok(format!("always = {value}"));}
 if !scientist_id(value){return Err("Invalid advisor flag symbol".into());}
 match key{
  "has_country_flag"|"has_global_flag"|"has_completed_focus"=>Ok(format!("{key} = {value}")),
  "not_country_flag"=>Ok(format!("NOT = {{ has_country_flag = {value} }}")),
  "not_global_flag"=>Ok(format!("NOT = {{ has_global_flag = {value} }}")),
  "not_completed_focus"=>Ok(format!("NOT = {{ has_completed_focus = {value} }}")),
  _=>Err("Unsupported advisor condition".into())
 }
}
fn advisor_rule_group(row:&str)->Result<String,String>{
 if row.len()>4096{return Err("Advisor condition exceeds limit".into());}
 if let Some(raw)=row.strip_prefix("any: "){let items:Vec<_>=raw.split(" | ").collect();let mut seen=HashSet::new();if items.len()<2||items.len()>8||items.iter().any(|s|!seen.insert(*s)){return Err("Invalid or duplicate OR condition".into());}let values=items.into_iter().map(advisor_rule_line).collect::<Result<Vec<_>,_>>()?;return Ok(format!("OR = {{ {} }}",values.join(" ")));}
 advisor_rule_line(row)
}
fn character_visibility_text(rows:Option<&[String]>,owner:bool)->Result<String,String>{
 let rows=rows.unwrap_or(&[]);if rows.is_empty(){return Ok(String::new());}
 let mut seen=HashSet::new();if rows.len()>24||rows.iter().any(|r|!seen.insert(r)){return Err("Invalid visibility conditions".into());}
 let mut out=String::from("   visible = {\n");if owner{out.push_str("    owner = {\n");}
 for row in rows{out.push_str(&format!("{}{}\n",if owner{"     "}else{"    "},advisor_rule_group(row)?));}
 if owner{out.push_str("    }\n");}out.push_str("   }\n");Ok(out)
}
fn focus_definition_ids(source:&Path)->Result<HashSet<String>,String>{
 let raws=flat_country_texts(source,"common/national_focus")?;if raws.is_empty()||raws.len()>2000||raws.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Invalid national focus catalog".into());}
 let mut counts:BTreeMap<String,(String,usize)>=BTreeMap::new();
 fn add(body:&str,counts:&mut BTreeMap<String,(String,usize)>)->Result<(),String>{let(a,b)=country_scalar_span(body,"id")?.ok_or("Missing focus ID")?;let id=&body[a..b];if !scientist_id(id){return Err("Invalid focus ID".into());}let row=counts.entry(id.to_ascii_lowercase()).or_insert((id.to_owned(),0));row.1+=1;Ok(())}
 for raw in raws.values(){for(_,a,b,_)in original_role_spans(raw,"focus_tree")?{let body=&raw[a..b];for(_,a,b,_)in original_role_spans(body,"focus")?{add(&body[a..b],&mut counts)?;}}for role in ["shared_focus","joint_focus"]{for(_,a,b,_)in original_role_spans(raw,role)?{add(&raw[a..b],&mut counts)?;}}}
 Ok(counts.into_values().filter(|(_,count)|*count==1).map(|(id,_)|id).collect())
}
fn military_visibility(d:&MilitaryDraft)->Option<&[String]>{match d{MilitaryDraft::Corps{visible,..}|MilitaryDraft::Marshal{visible,..}|MilitaryDraft::Navy{visible,..}=>visible.as_deref()}}
fn check_character_focus_refs(source:&Path,drafts:&[CharacterDraft])->Result<(),String>{
 let mut ids=HashSet::new();
 fn collect<'a>(rows:&'a [String],ids:&mut HashSet<&'a str>)->Result<(),String>{for row in rows{advisor_rule_group(row)?;let leaves:Vec<_>=if let Some(rest)=row.strip_prefix("any: "){rest.split(" | ").collect()}else{vec![row.as_str()]};for leaf in leaves{if let Some((key,id))=leaf.split_once(' '){if matches!(key,"has_completed_focus"|"not_completed_focus"){ids.insert(id);}}}}Ok(())}
 for d in drafts{if let Some(m)=&d.military{collect(military_visibility(m).unwrap_or(&[]),&mut ids)?;}if let Some(s)=&d.scientist{collect(s.visible.as_deref().unwrap_or(&[]),&mut ids)?;}for a in &d.advisors{if let Some(r)=&a.rules{collect(&r.visible,&mut ids)?;collect(&r.available,&mut ids)?;}}}
 if !ids.is_empty(){let known=focus_definition_ids(source)?;if ids.iter().any(|id|!known.contains(*id)){return Err("Unknown or ambiguous national focus reference".into());}}
 Ok(())
}

fn advisor_effect_line(row:&str)->Result<String,String>{
 let(key,value)=row.split_once(' ').ok_or("Invalid advisor effect")?;
 if !scientist_id(value){return Err("Invalid advisor flag symbol".into());}
 match key{
  "set_character_flag"|"clr_character_flag"|"set_global_flag"|"clr_global_flag"=>Ok(format!("{key} = {value}")),
  "set_country_flag"|"clr_country_flag"=>Ok(format!("owner = {{ {key} = {value} }}")),
  _=>Err("Unsupported advisor effect".into())
 }
}
fn valid_advisor_ai_factor(s:&str)->bool{
 let mut parts=s.split('.');let whole=parts.next().unwrap_or("");if whole.is_empty()||whole.len()>4||!whole.bytes().all(|b|b.is_ascii_digit())||whole.len()>1&&whole.starts_with('0'){return false;}
 if let Some(frac)=parts.next(){if frac.is_empty()||frac.len()>3||!frac.bytes().all(|b|b.is_ascii_digit()){return false;}}parts.next().is_none()
}
fn advisor_rules_text(d:Option<&AdvisorRules>)->Result<String,String>{
 let Some(d)=d else{return Ok(String::new())};let mut out=String::new();
 if let Some(allowed)=d.allowed{out.push_str(&format!("   allowed = {{ always = {} }}\n",if allowed{"yes"}else{"no"}));}
 for(key,rows)in [("visible",&d.visible),("available",&d.available)]{
  if rows.is_empty(){continue;}let mut seen=HashSet::new();if rows.len()>24||rows.iter().any(|row|!seen.insert(row)){return Err("Invalid or duplicate advisor conditions".into());}
  out.push_str(&format!("   {key} = {{\n"));for row in rows{out.push_str(&format!("    {}\n",advisor_rule_group(row)?));}out.push_str("   }\n");
 }
 if let Some(factor)=&d.ai_factor{if !valid_advisor_ai_factor(factor){return Err("Invalid advisor AI factor".into());}out.push_str(&format!("   ai_will_do = {{ factor = {factor} }}\n"));}
 for(key,rows)in [("on_add",d.on_add.as_deref().unwrap_or(&[])),("on_remove",d.on_remove.as_deref().unwrap_or(&[]))]{if rows.len()>24{return Err("Too many advisor effects".into());}if rows.is_empty(){continue;}out.push_str(&format!("   {key} = {{\n"));for row in rows{out.push_str(&format!("    {}\n",advisor_effect_line(row)?));}out.push_str("   }\n");}
 Ok(out)
}


fn valid_advisor_slot_id(s:&str)->bool{!s.is_empty()&&s.len()<=64&&s.as_bytes()[0].is_ascii_alphabetic()&&political_identifier(s)}
fn advisor_slots_in_body(raw:&str)->Result<Vec<(&str,&str)>,String>{
 let ts=crate::province_create::spans(raw)?;let tok=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0usize;let mut out=Vec::new();
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced idea category")?,k if depth==0&&matches!(k,"character_slot"|"slot")&&i.checked_sub(1).and_then(tok)!=Some("=")=>{let v=tok(i+2).ok_or("Missing idea slot")?;if tok(i+1)!=Some("=")||!valid_advisor_slot_id(v)||tok(i+3)==Some("{"){return Err("Invalid idea slot".into());}out.push((k,v));},_=>{}}}
 if depth!=0{return Err("Unbalanced idea category".into());}Ok(out)
}
fn advisor_slot_catalog(source:&Path)->Result<BTreeMap<String,bool>,String>{advisor_slot_catalog_raw(&flat_country_texts(source,"common/idea_tags")?)}
fn advisor_slot_catalog_raw(raws:&BTreeMap<String,String>)->Result<BTreeMap<String,bool>,String>{
 if raws.is_empty()||raws.len()>500||raws.values().map(String::len).sum::<usize>()>40*1024*1024{return Err("Invalid idea tag catalog".into());}
 let mut groups=HashSet::new();let mut ordinary=HashSet::new();let mut rows:BTreeMap<String,Vec<(String,bool)>>=BTreeMap::new();let mut ledgers=BTreeMap::new();
 for raw in raws.values(){
  if let Some((a,b))=direct_plain_block(raw,"slot_ledgers")?{let body=&raw[a..b];let ts=crate::province_create::spans(body)?;if ts.len()%3!=0{return Err("Unsupported slot ledger".into());}for t in ts.chunks_exact(3){let key=&body[t[0].0..t[0].1];let op=&body[t[1].0..t[1].1];let v=&body[t[2].0..t[2].1];if !valid_advisor_slot_id(key)||op!="="||matches!(v,"{"|"}"|"=")||ledgers.insert(key.to_ascii_lowercase(),v=="invalid").is_some(){return Err("Ambiguous slot ledger".into());}}}
  if let Some((a,b))=direct_plain_block(raw,"idea_categories")?{let body=&raw[a..b];for group in direct_child_blocks(body)?{if !valid_advisor_slot_id(&group)||!groups.insert(group.to_ascii_lowercase()){return Err("Ambiguous idea category".into());}let(x,y)=direct_plain_block(body,&group)?.ok_or("Missing idea category")?;let body=&body[x..y];
   let invalid=country_scalar_span(body,"ledger").ok().flatten().is_some_and(|(x,y)|&body[x..y]=="invalid");let mut local=BTreeMap::new();
   for(k,id)in advisor_slots_in_body(body)?{let folded=id.to_ascii_lowercase();if k=="slot"{ordinary.insert(folded);continue;}if let Some(old)=local.insert(folded,id){if old!=id{return Err("Ambiguous character slot spelling".into());}}}
   for(key,id)in local{rows.entry(key).or_default().push((id.to_owned(),invalid));}
  }}
 }
 Ok(rows.into_iter().filter_map(|(key,mut rows)|{if rows.len()!=1||ordinary.contains(&key){return None;}let(id,inherited)=rows.pop().unwrap();let required=ledgers.get(&key).copied().unwrap_or(inherited)||matches!(id.as_str(),"theorist"|"high_command");Some((id,required))}).collect())
}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct AdvisorSlotDraft{id:String,capacity:usize}
#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct AdvisorCategoryDraft{path:String,category:String,mode:String,ledger:Option<String>,slots:Vec<AdvisorSlotDraft>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct AdvisorCategoryEdit{draft:AdvisorCategoryDraft,original:String}
fn prepare_advisor_category(source:&Path,edit:&AdvisorCategoryEdit)->Result<(String,Vec<u8>),String>{
 let d=&edit.draft;let filename=d.path.strip_prefix("common/idea_tags/").ok_or("Invalid advisor category path")?;
 if !filename.ends_with(".txt")||!filename.bytes().all(|c|c.is_ascii_alphanumeric()||matches!(c,b'_'|b'-'|b'.'))||!valid_advisor_slot_id(&d.category)||d.slots.is_empty()||d.slots.len()>32{return Err("Invalid advisor category identity".into());}
 let raws=flat_country_texts(source,"common/idea_tags")?;advisor_slot_catalog_raw(&raws)?;
 let raw=raws.get(filename).ok_or("Missing advisor category source")?;if raw!=&edit.original{return Err("Stale advisor category source".into());}
 let mut occupied:HashSet<String>=["political_advisor","theorist","army_chief","navy_chief","air_chief","high_command"].into_iter().map(str::to_owned).collect();
 let mut categories=HashSet::new();
 for text in raws.values(){
  if let Some((a,b))=direct_plain_block(text,"slot_ledgers")?{let body=&text[a..b];for t in crate::province_create::spans(body)?.chunks_exact(3){occupied.insert(body[t[0].0..t[0].1].to_ascii_lowercase());}}
  if let Some((a,b))=direct_plain_block(text,"idea_categories")?{let body=&text[a..b];for g in direct_child_blocks(body)?{categories.insert(g.to_ascii_lowercase());let(x,y)=direct_plain_block(body,&g)?.ok_or("Missing category")?;for(_,id)in advisor_slots_in_body(&body[x..y])?{occupied.insert(id.to_ascii_lowercase());}}}
 }
 let cat=d.category.to_ascii_lowercase();let mut seen=HashSet::new();let mut count=0usize;let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};let mut lines=String::new();
 for s in &d.slots{let k=s.id.to_ascii_lowercase();if !valid_advisor_slot_id(&s.id)||k==cat||occupied.contains(&k)||categories.contains(&k)||!seen.insert(k)||!(1..=6).contains(&s.capacity){return Err("Conflicting or invalid advisor slot".into());}count+=s.capacity;for _ in 0..s.capacity{lines.push_str(&format!("\t\tcharacter_slot = {}{nl}",s.id));}}
 if count>32{return Err("Advisor capacity exceeds editor limit".into());}
 let(a,b)=direct_plain_block(raw,"idea_categories")?.ok_or("Missing idea_categories block")?;
 let(at,insertion)=match d.mode.as_str(){
  "new"=>{let ledger=d.ledger.as_deref().filter(|s|matches!(*s,"civilian"|"invalid")).ok_or("Invalid category ledger")?;if occupied.contains(&cat)||categories.contains(&cat){return Err("Conflicting idea category".into());}(b,format!("{nl}\t{} = {{{nl}{lines}\t\tledger = {ledger}{nl}\t}}{nl}",d.category))},
  "extend"=>{if d.ledger.is_some(){return Err("Existing category ledger is read-only".into());}let body=&raw[a..b];let(x,y)=direct_plain_block(body,&d.category)?.ok_or("Missing target category")?;let group=&body[x..y];let(u,w)=country_scalar_span(group,"ledger")?.ok_or("Missing inherited ledger")?;if !matches!(&group[u..w],"civilian"|"invalid")||!advisor_slots_in_body(group)?.iter().any(|(k,_)|*k=="character_slot"){return Err("Unsupported target category".into());}(a+y,format!("{nl}{lines}\t"))},
  _=>return Err("Unsupported advisor category mode".into())
 };
 let mut modified=raw.clone();modified.insert_str(at,&insertion);
 let mut effective=raws;effective.insert(filename.to_owned(),modified.clone());let catalog=advisor_slot_catalog_raw(&effective)?;for s in &d.slots{if !catalog.contains_key(&s.id){return Err("Advisor category projection failed".into());}}
 Ok((d.path.clone(),modified.into_bytes()))
}

fn advisor_slot(s:&str)->bool{matches!(s,"political_advisor"|"theorist"|"army_chief"|"navy_chief"|"air_chief"|"high_command")}
fn advisor_token(id:&str,slot:&str)->String{format!("EDITOR_ADV_{id}_{slot}")}
fn advisor_trait_catalog(source:&Path)->Result<HashSet<String>,String>{
 let raws=flat_country_texts(source,"common/country_leader")?;if raws.is_empty()||raws.len()>500||raws.values().map(String::len).sum::<usize>()>80*1024*1024{return Err("Invalid country leader trait sources".into());}
 let mut counts:BTreeMap<String,(String,usize)>=BTreeMap::new();for raw in raws.values(){if let Some((a,b))=direct_plain_block(raw,"leader_traits")?{for id in trait_child_blocks(&raw[a..b])?{let entry=counts.entry(id.to_ascii_lowercase()).or_insert((id,0));entry.1+=1;}}}
 Ok(counts.into_values().filter(|(_,n)|*n==1).map(|(id,_)|id).collect())
}
fn advisor_role_text(id:&str,roles:&[AdvisorDraft],traits:&HashSet<String>)->Result<String,String>{
 if roles.len()>32{return Err("Too many advisor roles".into());}let mut slots=HashSet::new();let mut out=String::new();
 for a in roles{let needs=matches!(a.slot.as_str(),"theorist"|"high_command");if !valid_advisor_slot_id(&a.slot)||advisor_token(id,&a.slot).len()>128||!slots.insert(a.slot.to_ascii_lowercase())||if needs{!a.ledger.as_deref().is_some_and(|l|matches!(l,"army"|"navy"|"air"))}else{a.ledger.as_deref().is_some_and(|l|advisor_slot(&a.slot)||!matches!(l,"army"|"navy"|"air"))}{return Err("Invalid advisor slot or ledger".into());}
  if a.cost.is_some_and(|v|v>10000)||a.traits.len()>16||a.traits.iter().any(|t|!trait_identifier(t)||!traits.contains(t))||a.traits.iter().map(|t|t.to_ascii_lowercase()).collect::<HashSet<_>>().len()!=a.traits.len(){return Err("Invalid advisor cost or trait".into());}
  out.push_str(&format!("  advisor = {{\n   slot = {}\n   idea_token = {}\n",a.slot,advisor_token(id,&a.slot)));if let Some(l)=&a.ledger{out.push_str(&format!("   ledger = {l}\n"));}if let Some(v)=a.cost{out.push_str(&format!("   cost = {v}\n"));}if let Some(v)=a.can_be_fired{out.push_str(&format!("   can_be_fired = {}\n",if v{"yes"}else{"no"}));}out.push_str(&format!("   traits = {{ {} }}\n",a.traits.join(" ")));out.push_str(&advisor_rules_text(a.rules.as_ref())?);out.push_str("  }\n");
 }Ok(out)
}
fn valid_character_draft_id(id:&str)->bool{!id.is_empty()&&id.len()<=96&&id.as_bytes()[0].is_ascii_alphabetic()&&id.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_')}
fn character_name_key(id:&str)->String{format!("EDITOR_CHARACTER_{id}")}

fn character_portrait_text(source:&Path,d:&CharacterDraft,output:&mut BTreeMap<String,Vec<u8>>,country_files:&BTreeMap<String,Vec<u8>>,other_files:&BTreeMap<String,Vec<u8>>,total:&mut usize)->Result<String,String>{
 if d.portraits.is_empty(){return Ok(String::new());}
 if !valid_character_draft_id(&d.id)||d.portraits.len()>6{return Err("Invalid portrait identity or count".into());}
 let mut slots=BTreeMap::new();
 for p in &d.portraits{
  let(w,h)=match p.size.as_str(){"large"=>(156,210),"small"=>(65,67),_=>return Err("Invalid portrait size".into())};
  if !matches!(p.category.as_str(),"civilian"|"army"|"navy")||!crate::country_flags::native_tga(&p.bytes,w,h)||slots.insert((p.category.as_str(),p.size.as_str()),p).is_some(){return Err("Invalid or duplicate portrait".into());}
  *total=total.saturating_add(p.bytes.len());if *total>16*1024*1024{return Err("Portrait payload exceeds 16 MiB".into());}
 }
 let mut text=String::from("  portraits = {\n");
 for category in ["civilian","army","navy"]{
  if !slots.keys().any(|(c,_)|*c==category){continue;}
  text.push_str(&format!("   {category} = {{\n"));
  for size in ["large","small"]{let Some(p)=slots.get(&(category,size))else{continue;};let path=format!("gfx/leaders/editor_characters/{}_{category}_{size}.tga",d.id.to_ascii_lowercase());
   if fs::symlink_metadata(source.join(&path)).is_ok()||country_files.keys().chain(other_files.keys()).any(|k|k.eq_ignore_ascii_case(&path))||output.contains_key(&path){return Err("Portrait output path collision".into());}
   text.push_str(&format!("    {size} = \"{path}\"\n"));output.insert(path,p.bytes.clone());
  }text.push_str("   }\n");
 }text.push_str("  }\n");Ok(text)
}

#[derive(Deserialize)]
pub struct OriginalCharacterDraft{path:String,original:String,modified:String,changes:Vec<OriginalCharacterChange>}
#[derive(Deserialize)]
struct OriginalCharacterChange{id:String,field:String,value:String,#[serde(default)] bytes:Option<Vec<u8>>}
fn original_portrait_slot(field:&str)->Option<(&str,&str)>{
 let rest=field.strip_prefix("portraits.")?;let(category,size)=rest.split_once('.')?;
 if matches!(category,"civilian"|"army"|"navy")&&matches!(size,"large"|"small"){Some((category,size))}else{None}
}
fn original_portrait_path(c:&OriginalCharacterChange)->Result<String,String>{
 let(category,size)=original_portrait_slot(&c.field).ok_or("Invalid portrait slot")?;
 let(w,h)=if size=="large"{(156,210)}else{(65,67)};
 if !valid_character_draft_id(&c.id)||!c.value.is_empty()||!c.bytes.as_ref().is_some_and(|b|crate::country_flags::native_tga(b,w,h)){return Err("Invalid portrait payload".into());}
 Ok(format!("gfx/leaders/editor_characters/{}_{category}_{size}.tga",c.id.to_ascii_lowercase()))
}
fn valid_original_portrait(value:&str)->bool{
 let quoted=value.len()>=2&&value.starts_with('"')&&value.ends_with('"');let v=if quoted{&value[1..value.len()-1]}else{value};
 if let Some(g)=v.strip_prefix("GFX_"){return !g.is_empty()&&g.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b'-'));}
 quoted&&v.starts_with("gfx/")&&v.len()>4&&v[4..].bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b'/'|b' '|b'-'))
}
fn original_role_spans(raw:&str,role:&str)->Result<Vec<(usize,usize,usize,usize)>,String>{
 let spans=crate::province_create::spans(raw)?;let tok=|i:usize|spans.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0usize;let mut pending=None;let mut out=Vec::new();
 for(i,&(a,b))in spans.iter().enumerate(){match &raw[a..b]{
  "{"=>depth+=1,
  "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced role")?;if depth==0{if let Some((start,inner))=pending.take(){out.push((start,inner,a,b));}}},
  k if depth==0&&k==role&&i.checked_sub(1).and_then(tok)!=Some("=")=>{if tok(i+1)!=Some("=")||tok(i+2)!=Some("{")||pending.is_some(){return Err("Unsupported original role".into());}pending=Some((a,spans[i+2].1));},_=>{}
 }}
 if depth!=0||pending.is_some(){return Err("Unbalanced role".into());}Ok(out)
}
fn original_role_selector(field:&str)->Option<(&str,Option<&str>)>{
 let (base,key)=field.split_once('.')?;if key!="traits"{return None;}
 if let Some((role,id))=base.split_once('@'){if matches!(role,"country_leader"|"advisor")&&political_identifier(id){return Some((role,Some(id)));}return None;}
 if matches!(base,"country_leader"|"advisor"|"corps_commander"|"field_marshal"|"navy_leader"|"scientist"){Some((base,None))}else{None}
}
fn original_trait_role(field:&str)->Option<&str>{original_role_selector(field).map(|(r,_)|r)}
fn original_trait_role_body(raw:&str,field:&str)->Result<(usize,usize),String>{
 let(role,id)=original_role_selector(field).ok_or("Invalid role selector")?;let spans=original_role_spans(raw,role)?;
 if let Some(id)=id{if spans.len()<2{return Err("Expected repeated role".into());}let key=if role=="advisor"{"idea_token"}else{"ideology"};let mut selected=None;let mut count=0;
  for &(_,a,b,_) in &spans{if let Ok(Some((x,y)))=country_scalar_span(&raw[a..b],key){let value=&raw[a+x..a+y];if value.eq_ignore_ascii_case(id){count+=1;if value==id{selected=Some((a,b));}}}}
  if count==1{return selected.ok_or("Unknown repeated role identity".into());}return Err("Ambiguous repeated role identity".into());
 }
 if spans.len()!=1{return Err("Missing or ambiguous original role".into());}Ok((spans[0].1,spans[0].2))
}
fn original_political_role(field:&str)->Option<&str>{let role=field.strip_prefix("role.")?;if matches!(role,"country_leader"|"advisor"){Some(role)}else{None}}
fn original_political_add<'a>(id:&str,role:&str,value:&'a str)->Result<(&'a str,Option<&'a str>,Option<&'a str>,Option<String>),String>{
 let rest=value.strip_prefix("add ").ok_or("Expected add")?;
 if role=="country_leader"{if !political_identifier(rest){return Err("Invalid ideology subtype".into());}return Ok((rest,None,None,None));}
 let mut words=rest.splitn(3,' ');let slot=words.next().ok_or("Missing slot")?;let ledger=words.next().ok_or("Missing ledger")?;let name=words.next().ok_or("Missing advisor name")?;
 if !valid_advisor_slot_id(slot)||!matches!(ledger,"none"|"army"|"navy"|"air")||!valid_name(name)||name.chars().count()>100{return Err("Invalid original advisor fields".into());}
 let token=format!("EDITOR_ORIGINAL_ADV_{id}_{slot}");if token.len()>128{return Err("Advisor token too long".into());}Ok((slot,(ledger!="none").then_some(ledger),Some(name),Some(token)))
}
fn simple_original_political_role(body:&str,role:&str)->Result<(),String>{
 if body.contains('#'){return Err("Commented political role".into());}
 let spans=crate::province_create::spans(body)?;let ts:Vec<_>=spans.iter().map(|&(a,b)|&body[a..b]).collect();let mut seen=HashSet::new();let mut i=0;
 while i<ts.len(){let key=ts[i];if !seen.insert(key)||ts.get(i+1)!=Some(&"="){return Err("Unsupported political role fields".into());}let val=*ts.get(i+2).ok_or("Missing role value")?;
 if key=="traits"{if val!="{"{return Err("Unsupported traits".into());}let end=ts[i+3..].iter().position(|t|*t=="}").ok_or("Missing traits end")?+i+3;original_trait_ids(&ts[i+3..end].join(" "))?;i=end+1;continue;}
 let valid=if role=="country_leader"{key=="ideology"&&political_identifier(val)}else{match key{"idea_token"|"slot"=>political_identifier(val),"ledger"=>matches!(val,"army"|"navy"|"air"),"cost"=>val.len()<=5&&val.bytes().all(|b|b.is_ascii_digit())&&val.parse::<u32>().is_ok_and(|n|n<=10000),"can_be_fired"=>matches!(val,"yes"|"no"),_=>false}};
 if !valid{return Err("Unsupported political role field".into());}i+=3;
 }
 if role=="country_leader"&&!seen.contains("ideology")||role=="advisor"&&(!seen.contains("slot")||!seen.contains("idea_token")){return Err("Missing political role identity".into());}Ok(())
}
fn original_political_patch(raw:&str,id:&str,role:&str,value:&str,nl:&str)->Result<(usize,usize,String),String>{
 let nodes=original_role_spans(raw,role)?;
 if nodes.len()==1{let(a,b,c,d)=nodes[0];if value!="remove"{return Err("Expected remove".into());}simple_original_political_role(&raw[b..c],role)?;return Ok((a,d,String::new()));}
 if !nodes.is_empty(){return Err("Repeated political role lifecycle unsupported".into());}
 let(identity,ledger,_,token)=original_political_add(id,role,value)?;
 let block=if role=="country_leader"{format!("{{ ideology = {identity} }}")}else{let ledger=ledger.map(|l|format!(" ledger = {l}")).unwrap_or_default();format!("{{ slot = {identity} idea_token = {}{ledger} traits = {{ }} }}",token.unwrap())};
 Ok((raw.len(),raw.len(),format!("{nl}\t\t{role} = {block}{nl}\t")))
}
fn original_removed_advisor_token(raw:&str,id:&str)->Result<String,String>{
 let(a,b)=direct_plain_block(raw,"characters")?.ok_or("Missing character root")?;let(x,y)=direct_plain_block(&raw[a..b],id)?.ok_or("Missing character")?;
 let body=&raw[a+x..a+y];let nodes=original_role_spans(body,"advisor")?;if nodes.len()!=1{return Err("Ambiguous advisor".into());}
 let inner=&body[nodes[0].1..nodes[0].2];let(x,y)=country_scalar_span(inner,"idea_token")?.ok_or("Missing advisor token")?;Ok(inner[x..y].to_owned())
}
fn check_original_advisor_token(source:&Path,token:&str,remove_path:Option<&str>,generated:&[&BTreeMap<String,Vec<u8>>])->Result<(),String>{
 let report=crate::country_dependencies::scan_identifier(source,token)?;
 if report.limited||report.truncated||report.issue_count>0{return Err("Incomplete advisor token dependency scan".into());}
 let hits:Vec<_>=report.hits.iter().filter(|h|!h.path.starts_with("localisation/")).collect();
 if let Some(path)=remove_path{if hits.len()!=1||hits[0].path!=path||hits[0].kind!="bare_token"{return Err("Advisor token is externally referenced or ambiguous".into());}}
 else if !hits.is_empty(){return Err("Original advisor token collides with existing reference".into());}
 for files in generated{for(path,bytes)in *files{if path.starts_with("localisation/")||!path.ends_with(".txt"){continue;}let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated script")?;if crate::country_dependencies::exact_reference_count(raw,token)>0{return Err("Advisor token is referenced by generated content".into());}}}
 Ok(())
}

fn original_lifecycle_role(field:&str)->Option<&str>{let r=field.strip_prefix("role.")?;if matches!(r,"corps_commander"|"field_marshal"|"navy_leader"|"scientist"){Some(r)}else{None}}
fn original_military_keys(role:&str)->[&'static str;5]{if role=="navy_leader"{["skill","attack_skill","defense_skill","maneuvering_skill","coordination_skill"]}else{["skill","attack_skill","defense_skill","planning_skill","logistics_skill"]}}
fn original_skill(s:&str)->bool{s.parse::<u8>().is_ok_and(|n|(1..=10).contains(&n)&&n.to_string()==s)}
fn simple_original_role(body:&str,role:&str)->Result<(),String>{
 if body.contains('#'){return Err("Commented role is not removable".into());}let spans=crate::province_create::spans(body)?;let ts:Vec<_>=spans.iter().map(|&(a,b)|&body[a..b]).collect();let mut seen=HashSet::new();let mut i=0;
 while i<ts.len(){let key=ts[i];if !seen.insert(key)||ts.get(i+1)!=Some(&"="){return Err("Unsupported role fields".into());}let value=*ts.get(i+2).ok_or("Missing role field")?;
  if key=="traits"||role=="scientist"&&key=="skills"{if value!="{"{return Err("Unsupported role list".into());}let end=ts[i+3..].iter().position(|t|*t=="}").ok_or("Missing role list end")?+i+3;let inner=&ts[i+3..end];
   if key=="traits"{original_trait_ids(&inner.join(" "))?;}else{let mut keys=HashSet::new();if inner.len()%3!=0||inner.chunks_exact(3).any(|t|!scientist_id(t[0])||!keys.insert(t[0].to_ascii_lowercase())||t[1]!="="||!original_skill(t[2])){return Err("Unsupported scientist skills".into());}}
   i=end+1;
  }else{if role=="scientist"||!original_military_keys(role).contains(&key)||!original_skill(value){return Err("Unsupported role field".into());}i+=3;}
 }Ok(())
}
fn original_lifecycle_patch(raw:&str,role:&str,value:&str,nl:&str)->Result<(usize,usize,String),String>{
 let nodes=original_role_spans(raw,role)?;
 if nodes.len()==1{let(a,b,c,d)=nodes[0];if value!="remove"{return Err("Expected remove".into());}simple_original_role(&raw[b..c],role)?;return Ok((a,d,String::new()));}
 if !nodes.is_empty(){return Err("Repeated role lifecycle is unsupported".into());}
 if role!="scientist"{for r in ["corps_commander","field_marshal","navy_leader"]{if !original_role_spans(raw,r)?.is_empty(){return Err("Existing military role".into());}}}
 let words:Vec<_>=value.split_whitespace().collect();if words.first()!=Some(&"add")||(if role=="scientist"{words.len()!=1}else{words.len()!=6||words[1..].iter().any(|w|!original_skill(w))}){return Err("Invalid role creation values".into());}
 let block=if role=="scientist"{"{ }".into()}else{format!("{{ {} }}",original_military_keys(role).iter().zip(&words[1..]).map(|(k,v)|format!("{k} = {v}")).collect::<Vec<_>>().join(" "))};
 Ok((raw.len(),raw.len(),format!("{nl}\t\t{role} = {block}{nl}\t")))
}

fn original_trait_ids(value:&str)->Result<Vec<&str>,String>{
 let ids:Vec<_>=value.split_whitespace().collect();let mut seen=HashSet::new();if ids.len()>64||ids.iter().any(|id|!trait_identifier(id)||!id.as_bytes()[0].is_ascii_alphabetic()||!seen.insert(id.to_ascii_lowercase())){return Err("Invalid or duplicate original trait ID".into());}Ok(ids)
}
fn check_original_trait_refs(source:&Path,changes:&[OriginalCharacterChange])->Result<(),String>{
 for c in changes{let Some(role)=original_trait_role(&c.field)else{continue};let ids=original_trait_ids(&c.value)?;if ids.is_empty(){continue;}
  match role{
   "country_leader"|"advisor"=>{let known=advisor_trait_catalog(source)?;if ids.iter().any(|id|!known.contains(*id)){return Err("Unknown original country trait".into());}},
   "scientist"=>{let known=scientist_catalog(source,"common/scientist_traits")?;if ids.iter().any(|id|!known.contains(*id)){return Err("Unknown original scientist trait".into());}},
   _=>{let known=unit_trait_catalog(source,None)?;if ids.iter().any(|id|!known.get(*id).is_some_and(|types|unit_fits(types,role))){return Err("Unknown or incompatible original military trait".into());}}
  }
 }Ok(())
}

fn patch_original_character(raw:&str,changes:&[OriginalCharacterChange])->Result<String,String>{
 let mut next=raw.to_owned();let mut seen=HashSet::new();
 for c in changes{if let Some(role)=original_political_role(&c.field){if changes.iter().any(|x|x.id.eq_ignore_ascii_case(&c.id)&&original_trait_role(&x.field)==Some(role)){return Err("Restore other political role edits first".into());}}}
 for c in changes{if let Some(role)=original_lifecycle_role(&c.field){if changes.iter().any(|x|x.id.eq_ignore_ascii_case(&c.id)&&x.field!=c.field&&(x.field.starts_with(&format!("{role}."))||role!="scientist"&&original_lifecycle_role(&x.field).is_some_and(|r|r!="scientist"))){return Err("Restore other role edits before changing its lifecycle".into());}}}
 for c in changes{
  if !valid_character_draft_id(&c.id)||!seen.insert((c.id.to_ascii_lowercase(),c.field.clone())){return Err("Invalid or duplicate original character change".into());}
  let(a,b)=direct_plain_block(&next,"characters")?.ok_or("Missing character root")?;let (x,y)=direct_plain_block(&next[a..b],&c.id)?.ok_or("Missing character")?;let mut offset=a+x;let mut end=a+y;
  let field=c.field.as_str();
  let slot=original_portrait_slot(field);if slot.is_none()&&c.bytes.is_some(){return Err("Unexpected portrait payload".into());}
  if let Some(role)=original_political_role(field){let nl=if next.contains("\r\n"){"\r\n"}else{"\n"};let(x,y,value)=original_political_patch(&next[offset..end],&c.id,role,&c.value,nl)?;next.replace_range(offset+x..offset+y,&value);continue;}
  if let Some(role)=original_lifecycle_role(field){let nl=if next.contains("\r\n"){"\r\n"}else{"\n"};let(x,y,value)=original_lifecycle_patch(&next[offset..end],role,&c.value,nl)?;next.replace_range(offset+x..offset+y,&value);continue;}
  if original_trait_role(field).is_some(){
   let(x,y)=original_trait_role_body(&next[offset..end],field)?;let start=offset+x;let end=offset+y;
   let(x,y)=direct_plain_block(&next[start..end],"traits")?.ok_or("Missing or ambiguous trait list")?;let body=&next[start+x..start+y];
   if body.contains('#'){return Err("Commented trait list is not editable".into());}original_trait_ids(body)?;
   let ids=original_trait_ids(&c.value)?;let value=if ids.is_empty(){" ".to_owned()}else{format!(" {} ",ids.join(" "))};
   next.replace_range(start+x..start+y,&value);continue;
  }
  let (key,value)=if let Some((category,size))=slot{
   let(x,y)=direct_plain_block(&next[offset..end],"portraits")?.ok_or("Missing portrait block")?;end=offset+y;offset+=x;
   let(x,y)=direct_plain_block(&next[offset..end],category)?.ok_or("Missing portrait category")?;end=offset+y;offset+=x;
   (size,format!("\"{}\"",original_portrait_path(c)?))
  }else if field=="name"{
   if !valid_name(&c.value)||c.value.chars().count()>100{return Err("Invalid original character name".into());}
   ("name",format!("EDITOR_EXISTING_CHARACTER_{}",c.id))
  }else if field=="gender"{
   if !matches!(c.value.as_str(),"male"|"female"|"undefined"){return Err("Invalid character gender".into());}("gender",c.value.clone())
  }else{
   let(role,key)=field.split_once('.').ok_or("Unsupported character field")?;
   let common=matches!(key,"skill"|"attack_skill"|"defense_skill");
   if !(match role{"corps_commander"|"field_marshal"=>common||matches!(key,"planning_skill"|"logistics_skill"),"navy_leader"=>common||matches!(key,"maneuvering_skill"|"coordination_skill"),_=>false})||!c.value.parse::<u8>().is_ok_and(|n|(1..=10).contains(&n)&&n.to_string()==c.value){return Err("Invalid military skill".into());}
   let(x,y)=direct_plain_block(&next[offset..end],role)?.ok_or("Missing role")?;end=offset+y;offset+=x;(key,c.value.clone())
  };
  let(x,y)=country_scalar_span(&next[offset..end],key)?.ok_or("Missing direct character field")?;let old=&next[offset+x..offset+y];
  if slot.is_some(){if !valid_original_portrait(old){return Err("Unsupported portrait reference".into());}}else if (key=="name"&&!((!old.is_empty()&&old.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b':'|b'-')))||old.starts_with('"')&&old.ends_with('"')&&!old.contains(['\r','\n'])))||(key=="gender"&&!matches!(old,"male"|"female"|"undefined"))||(key!="name"&&key!="gender"&&!(old.len()<=2&&old.bytes().all(|b|b.is_ascii_digit())&&old.parse::<u8>().is_ok_and(|n|(1..=10).contains(&n)))){return Err("Unsupported original character value".into());}
  next.replace_range(offset+x..offset+y,&value);
 }
 Ok(next)
}
fn prepare_original_character_edits(source:&Path,drafts:&[OriginalCharacterDraft],country_files:&BTreeMap<String,Vec<u8>>,other_files:&BTreeMap<String,Vec<u8>>,output:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if drafts.is_empty(){return Ok(());}
 let originals=flat_country_texts(source,"common/characters")?;
 if originals.len()>4000||originals.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Character source scan limit exceeded".into());}
 let mut counts=BTreeMap::new();
 for raw in originals.values(){if let Some((a,b))=direct_plain_block(raw,"characters")?{for (id,_) in reference_children_matching(&raw[a..b],character_source_symbol)?{*counts.entry(id.to_lowercase()).or_insert(0usize)+=1;}}}
 let mut paths=HashSet::new();let mut total=0usize;let mut portrait_total=0usize;let mut keys=HashSet::new();let mut loc=String::from("\u{feff}l_english:\n");let mut pending=BTreeMap::new();
 for d in drafts{
  let name=d.path.strip_prefix("common/characters/").ok_or("Invalid original character path")?;
  total=total.saturating_add(d.original.len()).saturating_add(d.modified.len());
  if name.contains(['/','\\',':','\0'])||!name.to_ascii_lowercase().ends_with(".txt")||total>40*1024*1024||!paths.insert(d.path.to_ascii_lowercase())||d.changes.is_empty()||d.changes.len()>2000||originals.get(name)!=Some(&d.original)||d.original==d.modified{return Err("Invalid or stale original character draft".into());}
  if d.changes.iter().any(|c|counts.get(&c.id.to_ascii_lowercase())!=Some(&1)){return Err("Ambiguous original character ID".into());}
  for c in &d.changes{if let Some(role)=original_political_role(&c.field){
   if c.value=="remove"{if role=="advisor"{let token=original_removed_advisor_token(&d.original,&c.id)?;check_original_advisor_token(source,&token,Some(&d.path),&[country_files,other_files,output])?;}}
   else{let(identity,ledger,name,token)=original_political_add(&c.id,role,&c.value)?;
    if role=="country_leader"{if !leader_type_catalog(source,&[],&[])?.contains_key(identity){return Err("Unknown original ideology subtype".into());}}
    else{let slots=advisor_slot_catalog(source)?;if slots.get(identity)!=Some(&ledger.is_some()){return Err("Unknown original advisor slot or invalid ledger".into());}
     let token=token.unwrap();check_original_advisor_token(source,&token,None,&[country_files,other_files,output])?;
     if !keys.insert(token.to_ascii_lowercase()){return Err("Duplicate original advisor token".into());}loc.push_str(&format!(" {token}:0 \"{}\"\n",name.unwrap()));}
   }
  }}
  check_original_trait_refs(source,&d.changes)?;let expected=patch_original_character(&d.original,&d.changes)?;if expected!=d.modified{return Err("Unexpected original character edit".into());}
  for c in &d.changes{if original_portrait_slot(&c.field).is_some(){let path=original_portrait_path(c)?;let bytes=c.bytes.as_ref().ok_or("Missing portrait bytes")?;portrait_total=portrait_total.saturating_add(bytes.len());if portrait_total>16*1024*1024||fs::symlink_metadata(source.join(&path)).is_ok()||country_files.keys().chain(other_files.keys()).chain(output.keys()).chain(pending.keys()).any(|p|p.eq_ignore_ascii_case(&path)){return Err("Portrait output collision or size limit".into());}pending.insert(path,bytes.clone());}else if c.field=="name"{let key=format!("EDITOR_EXISTING_CHARACTER_{}",c.id);if !keys.insert(key.to_ascii_lowercase()){return Err("Duplicate character name key".into());}loc.push_str(&format!(" {key}:0 \"{}\"\n",c.value));}}
  if country_files.keys().chain(other_files.keys()).chain(output.keys()).any(|p|p.eq_ignore_ascii_case(&d.path)){return Err("Character file output collision".into());}
  pending.insert(d.path.clone(),expected.into_bytes());
 }
 if !keys.is_empty(){
  let path="localisation/english/editor_existing_characters_l_english.yml";
  if fs::symlink_metadata(source.join(path)).is_ok()||country_files.keys().chain(other_files.keys()).chain(output.keys()).any(|p|p.eq_ignore_ascii_case(path)){return Err("Original character localisation path collision".into());}
  let folder=source.join("localisation");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid localisation root".into());}faction_loc_collision_scan(source,&canonical,&keys,&mut 0,&mut 0,0)?;
  for(p,bytes)in country_files.iter().chain(other_files.iter()).chain(output.iter()){if p.ends_with(".yml"){let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated localisation")?;for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated character localisation collision".into());}}}}}
  pending.insert(path.into(),loc.into_bytes());
 }
 output.extend(pending);Ok(())
}
fn prepare_character_drafts(source:&Path,drafts:&[CharacterDraft],country_files:&BTreeMap<String,Vec<u8>>,other_files:&BTreeMap<String,Vec<u8>>,ideologies:&[IdeologyDraft],extensions:&[IdeologyTypeExtension])->Result<BTreeMap<String,Vec<u8>>,String>{
 let mut output=BTreeMap::new();let mut portrait_bytes=0usize;if drafts.is_empty(){return Ok(output);}if drafts.len()>500{return Err("Too many character drafts".into());}check_character_focus_refs(source,drafts)?;
 let (scientist_specs,scientist_traits)=if drafts.iter().any(|d|d.scientist.is_some()){(scientist_catalog(source,"common/special_projects/specialization")?,scientist_catalog(source,"common/scientist_traits")?)}else{(HashSet::new(),HashSet::new())};
 let types=if drafts.iter().any(|d|!d.leaders.is_empty()){leader_type_catalog(source,ideologies,extensions)?}else{BTreeMap::new()};let has_advisors=drafts.iter().any(|d|!d.advisors.is_empty());let slots=if has_advisors{let mut raws=flat_country_texts(source,"common/idea_tags")?;for (path,bytes) in other_files{if let Some(name)=path.strip_prefix("common/idea_tags/"){if !raws.contains_key(name){return Err("Unknown generated idea tag source".into());}raws.insert(name.to_owned(),String::from_utf8(bytes.clone()).map_err(|_|"Invalid generated idea tag source")?);}}advisor_slot_catalog_raw(&raws)?}else{BTreeMap::new()};let has_leader_traits=drafts.iter().any(|d|d.leaders.iter().any(|l|!l.traits.is_empty()));let mut traits=if has_advisors||has_leader_traits{advisor_trait_catalog(source)?}else{HashSet::new()};if let Some(raw)=other_files.get("common/country_leader/zz_editor_country_traits.txt"){let raw=std::str::from_utf8(raw).map_err(|_|"Invalid generated traits")?;let(a,b)=direct_plain_block(raw,"leader_traits")?.ok_or("Missing generated traits root")?;for id in direct_child_blocks(&raw[a..b])?{if !traits.insert(id){return Err("Generated trait collision".into());}}}let unit_catalog=if drafts.iter().any(|d|d.military.as_ref().is_some_and(|m|!military_trait_refs(m).1.is_empty())){unit_trait_catalog(source,other_files.get("common/unit_leader/zz_editor_unit_traits.txt"))?}else{BTreeMap::new()};let unit_exclusions=generated_unit_exclusions(other_files.get("common/unit_leader/zz_editor_unit_traits.txt"))?;let mut advisor_tokens=HashSet::new();let mut ids=HashSet::new();let mut keys=HashSet::new();let mut script=String::from("characters = {\n");let mut loc=String::from("\u{feff}l_english:\n");
 for d in drafts{if !valid_character_draft_id(&d.id)||!valid_name(&d.name)||d.name.chars().count()>100||!ids.insert(d.id.to_ascii_lowercase()){return Err("Invalid or duplicate character draft".into());}let key=character_name_key(&d.id);keys.insert(key.to_ascii_lowercase());for l in &d.leaders{if l.traits.len()>16||l.traits.iter().any(|t|!trait_identifier(t)||!traits.contains(t))||l.traits.iter().map(|t|t.to_ascii_lowercase()).collect::<HashSet<_>>().len()!=l.traits.len(){return Err("Invalid country leader trait".into());}}let leaders=country_leader_text(&d.leaders,&types)?;if let Some(m)=&d.military{let(role,refs)=military_trait_refs(m);for t in refs{if !unit_catalog.get(t).is_some_and(|types|unit_fits(types,role))||unit_exclusions.get(t).is_some_and(|xs|xs.iter().any(|x|refs.contains(x))){return Err("Unknown or incompatible unit trait".into());}}}let military=military_role_text(d.military.as_ref())?;let scientist=scientist_role_text(d.scientist.as_ref(),&scientist_specs,&scientist_traits)?;for a in &d.advisors{let required=slots.get(&a.slot).ok_or("Unknown or ambiguous character slot")?;if *required!=a.ledger.is_some(){return Err("Invalid ledger for registered character slot".into());}}let advisors=advisor_role_text(&d.id,&d.advisors,&traits)?;let portraits=character_portrait_text(source,d,&mut output,country_files,other_files,&mut portrait_bytes)?;script.push_str(&format!(" {} = {{\n  name = {key}\n{portraits}{leaders}{military}{advisors}{scientist} }}\n",d.id));loc.push_str(&format!(" {key}:0 \"{}\"\n",d.name));for a in &d.advisors{let token=advisor_token(&d.id,&a.slot);if !advisor_tokens.insert(token.to_ascii_lowercase())||!keys.insert(token.to_ascii_lowercase()){return Err("Duplicate advisor token".into());}loc.push_str(&format!(" {token}:0 \"{}\"\n",d.name));}}script.push_str("}\n");
 if advisor_tokens.iter().any(|t|ids.contains(t)){return Err("Advisor token collides with character identity".into());}
 let scan=|raw:&str|->Result<(),String>{for(a,b)in crate::province_create::spans(raw)?{let token=raw[a..b].trim_matches('"').to_ascii_lowercase();if ids.contains(&token)||advisor_tokens.contains(&token){return Err("Character or advisor identity already defined or referenced".into());}}Ok(())};
 for folder in ["common/characters","history/countries","common/ideas"]{if folder=="common/ideas"&&!has_advisors{continue;}let originals=flat_country_texts(source,folder)?;if originals.len()>4000||originals.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Character source scan limit exceeded".into());}for raw in originals.values(){scan(raw)?;}}
 for(path,bytes)in country_files.iter().chain(other_files.iter()){if path.starts_with("common/characters/")||path.starts_with("history/countries/")||has_advisors&&path.starts_with("common/ideas/"){scan(std::str::from_utf8(bytes).map_err(|_|"Invalid generated character/history text")?)?;}if path.ends_with(".yml"){let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated localisation")?;for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated character localisation collision".into());}}}}}
 let folder=source.join("localisation");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid localisation root".into());}faction_loc_collision_scan(source,&canonical,&keys,&mut 0,&mut 0,0)?;
 for(path,bytes)in [("common/characters/zz_editor_independent_characters.txt",script.into_bytes()),("localisation/english/editor_independent_characters_l_english.yml",loc.into_bytes())]{if fs::symlink_metadata(source.join(path)).is_ok()||country_files.keys().chain(other_files.keys()).any(|p|p.eq_ignore_ascii_case(path)){return Err("Character output path collision".into());}output.insert(path.into(),bytes);}
 Ok(output)
}

fn runtime_country_tag(tag:&str)->bool{valid_new_country_tag(tag)}
fn character_runtime_event(id:&str,r:&CharacterRuntime)->Result<(String,String),String>{
 if !valid_character_draft_id(id)||id.len()>64||!runtime_country_tag(&r.from){return Err("Invalid runtime character or origin country".into());}
 let namespace=format!("editor_char_{}",id.to_ascii_lowercase());
 let (condition,body)=match r.kind.as_str(){
  "transfer" if runtime_country_tag(&r.target)&&r.target!=r.from&&r.size.is_none()=>(format!("has_character = {id} {} = {{ exists = yes }}",r.target),format!("set_nationality = {{ target_country = {} character = {id} }}",r.target)),
  "recipient" if r.target.is_empty()&&r.size.is_none()=>(format!("has_character = {id} ROOT = {{ exists = yes }}"),format!("set_nationality = {{ target_country = ROOT character = {id} }}")),
  "civil_war" if political_identifier(&r.target)&&r.size.is_some_and(|v|(1..=99).contains(&v))=>(format!("has_character = {id} has_civil_war = no"),format!("start_civil_war = {{ ideology = {} size = 0.{:02} keep_all_characters = yes PREV = {{ {id} = {{ set_nationality = PREV.PREV }} }} }}",r.target,r.size.unwrap())),
  _=>return Err("Invalid character runtime event".into())
 };
 let script=format!("add_namespace = {namespace}\ncountry_event = {{\n id = {namespace}.1\n hidden = yes\n is_triggered_only = yes\n immediate = {{\n  {} = {{\n   if = {{ limit = {{ {condition} }}\n    {body}\n   }}\n  }}\n }}\n}}\n",r.from);
 Ok((namespace,script))
}
fn prepare_character_runtime_events(source:&Path,drafts:&[CharacterDraft],refs:&[CountryReferenceDraft],generated:&BTreeMap<String,Vec<u8>>,ideologies:&[IdeologyDraft],output:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if !drafts.iter().any(|d|d.runtime.is_some()){return Ok(());}
 let tags=flat_country_texts(source,"common/country_tags")?;
 let mut known=BTreeMap::<String,usize>::new();
 let requested:HashSet<&str>=drafts.iter().filter_map(|d|d.runtime.as_ref()).flat_map(|r|std::iter::once(r.from.as_str()).chain((r.kind=="transfer").then_some(r.target.as_str()))).collect();
 for raw in tags.values(){let dynamic=dynamic_country_registration(raw)?;for tag in &requested{if country_scalar_span(raw,tag)?.is_some(){*known.entry((*tag).to_owned()).or_default()+=if dynamic{2}else{1};}}}
 for(path,bytes)in generated{if !path.starts_with("common/country_tags/"){continue;}let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated tag text")?;for tag in &requested{if country_scalar_span(raw,tag)?.is_some(){*known.entry((*tag).to_owned()).or_default()+=1;}}}
 let mut groups=if drafts.iter().any(|d|d.runtime.as_ref().is_some_and(|r|r.kind=="civil_war")){ideology_groups(source)?}else{HashSet::new()};
 for d in ideologies{groups.insert(d.id.clone());}
 let originals=flat_country_texts(source,"events")?;if originals.len()>4000||originals.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Event source scan limit exceeded".into());}
 let mut pending=BTreeMap::new();let mut namespaces=HashSet::new();
 for d in drafts{let Some(r)=&d.runtime else{continue;};let(namespace,script)=character_runtime_event(&d.id,r)?;
  if known.get(&r.from)!=Some(&1)||r.kind=="transfer"&&known.get(&r.target)!=Some(&1)||r.kind=="civil_war"&&!groups.contains(&r.target){return Err("Unknown or ambiguous runtime country/ideology".into());}
  let assigned:Vec<_>=refs.iter().flat_map(|row|row.changes.iter().filter(|c|c.kind=="recruit_character"&&c.enabled&&c.key==d.id).map(move |_|row.tag.as_str())).collect();
  if assigned.len()!=1||assigned[0]!=r.from.as_str(){return Err("Runtime event requires initial recruitment by its origin country".into());}
  let name=format!("zz_{namespace}.txt");let path=format!("events/{name}");
  if !namespaces.insert(namespace)||originals.keys().any(|n|n.eq_ignore_ascii_case(&name))||fs::symlink_metadata(source.join(&path)).is_ok()||generated.contains_key(&path)||output.contains_key(&path){return Err("Runtime event path collision".into());}
  pending.insert(path,script.into_bytes());
 }
 for raw in originals.values(){for(a,b)in crate::province_create::spans(raw)?{let value=raw[a..b].trim_matches('"').to_ascii_lowercase();let prefix=value.split('.').next().unwrap_or("");if namespaces.contains(prefix){return Err("Runtime event namespace collision".into());}}}
 output.extend(pending);Ok(())
}
#[derive(Deserialize)]
pub struct CountryTraitDraft{id:String,name:String,description:String,modifiers:Vec<IdeologyModifier>,#[serde(default)] sprite:Option<u8>}
fn prepare_country_traits(source:&Path,drafts:&[CountryTraitDraft],country_files:&BTreeMap<String,Vec<u8>>,files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if drafts.is_empty(){return Ok(());}if drafts.len()>200{return Err("Too many country traits".into());}
 let mut ids=HashSet::new();let mut keys=HashSet::new();let mut script=String::from("leader_traits = {\n");let mut loc=String::from("\u{feff}l_english:\n");
 for d in drafts{if !draft_ideology_id(&d.id)||!valid_name(&d.name)||!valid_name(&d.description)||d.name.chars().count()>100||d.description.chars().count()>100||!ids.insert(d.id.to_ascii_lowercase())||!keys.insert(d.id.to_ascii_lowercase())||!keys.insert(format!("{}_desc",d.id))||d.modifiers.is_empty()||d.modifiers.len()>12{return Err("Invalid country trait".into());}let mut seen=HashSet::new();script.push_str(&format!(" {} = {{\n  random = no\n",d.id));if let Some(frame)=d.sprite{if !(1..=18).contains(&frame){return Err("Invalid country trait sprite frame".into());}script.push_str(&format!("  sprite = {frame}\n"));}for m in &d.modifiers{if !matches!(m.key.as_str(),"political_power_factor"|"political_power_gain"|"stability_factor"|"war_support_factor"|"research_speed_factor"|"consumer_goods_factor"|"conscription_factor"|"industrial_capacity_factory"|"production_speed_buildings_factor"|"political_advisor_cost_factor"|"drift_defence_factor"|"justify_war_goal_time")||!valid_modifier_value(&m.value)||!seen.insert(&m.key){return Err("Invalid trait modifier".into());}script.push_str(&format!("  {} = {}\n",m.key,m.value));}script.push_str(" }\n");loc.push_str(&format!(" {}:0 \"{}\"\n {}_desc:0 \"{}\"\n",d.id,d.name,d.id,d.description));}script.push_str("}\n");
 let originals=flat_country_texts(source,"common/country_leader")?;if originals.is_empty()||originals.len()>500||originals.values().map(String::len).sum::<usize>()>80*1024*1024{return Err("Invalid trait sources".into());}
 for raw in originals.values(){if let Some((a,b))=direct_plain_block(raw,"leader_traits")?{for id in trait_child_blocks(&raw[a..b])?{let id=id.to_ascii_lowercase();if keys.contains(&id)||keys.contains(&format!("{id}_desc")){return Err("Original country trait ID collision".into());}}}}
 for(path,bytes)in country_files.iter().chain(files.iter()){if path.ends_with(".yml"){let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated localisation")?;for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated trait localisation collision".into());}}}}}
 let folder=source.join("localisation");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid localisation root".into());}faction_loc_collision_scan(source,&canonical,&keys,&mut 0,&mut 0,0)?;
 for(path,bytes)in [("common/country_leader/zz_editor_country_traits.txt",script.into_bytes()),("localisation/english/editor_country_traits_l_english.yml",loc.into_bytes())]{if fs::symlink_metadata(source.join(path)).is_ok()||country_files.keys().chain(files.keys()).any(|p|p.eq_ignore_ascii_case(path)){return Err("Trait output collision".into());}files.insert(path.into(),bytes);}
 Ok(())
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
pub struct UnitTraitDraft{id:String,name:String,description:String,types:Vec<String>,skills:Vec<UnitTraitSkill>,factors:Vec<IdeologyModifier>,#[serde(default)] modifiers:Vec<UnitModifier>,#[serde(default)] unlock:Option<UnitUnlock>,#[serde(default)] growth:Option<UnitGrowth>,#[serde(default)] icon:Option<Vec<u8>>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnitTraitSkill{key:String,value:i32}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnitModifier{block:String,key:String,value:String}
fn unit_modifier_rule(block:&str,key:&str)->Option<(&'static str,bool)>{
 Some(match (block,key){
  ("modifier","planning_speed"|"wounded_chance_factor"|"out_of_supply_factor"|"equipment_capture"|"max_dig_in"|"recon_factor"|"army_morale_factor"|"terrain_penalty_reduction"|"winter_attrition_factor"|"army_artillery_attack_factor"|"army_armor_attack_factor"|"army_armor_speed_factor"|"army_infantry_defence_factor"|"acclimatization_cold_climate_gain_factor"|"acclimatization_hot_climate_gain_factor")=>("land",false),
  ("modifier","naval_retreat_chance"|"naval_damage_factor"|"navy_submarine_attack_factor"|"spotting_chance"|"sortie_efficiency"|"navy_capital_ship_attack_factor"|"critical_receive_chance"|"navy_anti_air_attack_factor")=>("navy",false),
  ("modifier","shore_bombardment_bonus")=>("both",false),
  ("modifier","experience_gain_factor")=>("navy",false),
  ("non_shared_modifier","promote_cost_factor"|"reassignment_duration_factor")=>("both",false),
  ("non_shared_modifier","experience_gain_factor"|"army_morale_factor")=>("land",false),
  ("field_marshal_modifier","supply_consumption_factor"|"org_loss_when_moving"|"max_dig_in_factor"|"planning_speed"|"max_planning"|"defence"|"breakthrough_factor"|"land_reinforce_rate"|"army_morale_factor")=>("marshal",false),
  ("field_marshal_modifier","max_army_group_size")=>("marshal",true),
  ("corps_commander_modifier","max_commander_army_size")=>("corps",true),
  _=>return None,
 })
}
fn unit_modifier_text(types:&[String],modifiers:&[UnitModifier])->Result<String,String>{
 if modifiers.len()>40{return Err("Too many unit modifiers".into());}
 let mut seen=HashSet::new();
 for m in modifiers{
  let(scope,integer)=unit_modifier_rule(&m.block,&m.key).ok_or("Unknown unit modifier")?;
  let fits=!types.is_empty()&&match scope{
   "land"=>types.iter().all(|t|matches!(t.as_str(),"land"|"corps_commander"|"field_marshal")),
   "navy"=>types.iter().all(|t|t=="navy"),
   "both"=>types.iter().all(|t|matches!(t.as_str(),"land"|"corps_commander"|"field_marshal"|"navy")),
   "marshal"=>types.iter().all(|t|t=="field_marshal"),
   "corps"=>types.iter().all(|t|t=="corps_commander"),
   _=>false,
  };
  if !fits||!seen.insert((&m.block,&m.key))||!valid_modifier_value(&m.value)||integer&&m.value.contains('.') {return Err("Invalid, duplicate or incompatible unit modifier".into());}
 }
 let mut out=String::new();
 for block in ["modifier","non_shared_modifier","field_marshal_modifier","corps_commander_modifier"]{
  let mut rows=modifiers.iter().filter(|m|m.block==block).peekable();
  if rows.peek().is_none(){continue;}
  out.push_str(&format!("  {block} = {{\n"));
  for m in rows{out.push_str(&format!("   {} = {}\n",m.key,m.value));}
  out.push_str("  }\n");
 }
 Ok(out)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnitParentGroup{traits:Vec<String>,needed:usize}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnitUnlock{cost:u32,row:u32,column:Option<u32>,parents:Vec<UnitParentGroup>,exclusive:Vec<String>}
fn unit_exclusions(d:&UnitTraitDraft,drafts:&[UnitTraitDraft])->BTreeSet<String>{
 let mut out=BTreeSet::new();if let Some(u)=&d.unlock{out.extend(u.exclusive.iter().cloned());}
 for t in drafts{if t.unlock.as_ref().is_some_and(|u|u.exclusive.contains(&d.id)){out.insert(t.id.clone());}}
 out
}
fn validate_unit_unlocks(originals:&BTreeMap<String,Vec<String>>,drafts:&[UnitTraitDraft])->Result<(),String>{
 let by_id:BTreeMap<_,_>=drafts.iter().map(|d|(d.id.as_str(),d)).collect();
 let roles=["corps_commander","field_marshal","navy_leader"];
 let mut edges:BTreeMap<&str,Vec<&str>>=BTreeMap::new();
 for d in drafts{
  let Some(u)=&d.unlock else{continue};
  if u.cost>10000||u.row>99||u.column.is_some_and(|c|c>99)||u.parents.len()>16||u.exclusive.len()>16{return Err("Invalid unit trait unlock settings".into());}
  let mut all_parents=HashSet::new();let mut links=Vec::new();
  for p in &u.parents{
   if p.traits.len()>16||p.needed==0||p.needed>p.traits.len(){return Err("Invalid unit trait parent threshold".into());}
   for id in &p.traits{
    let target=by_id.get(id.as_str()).map(|t|&t.types).or_else(||originals.get(id));
    if !political_identifier(id)||id==&d.id||!all_parents.insert(id.to_ascii_lowercase())||!target.is_some_and(|types|roles.iter().all(|r|!unit_fits(&d.types,r)||unit_fits(types,r))){return Err("Invalid or incompatible unit trait parent".into());}
    if by_id.contains_key(id.as_str()){links.push(id.as_str());}
   }
  }
  let mut seen=HashSet::new();
  for id in &u.exclusive{if !political_identifier(id)||id==&d.id||!seen.insert(id)||!by_id.get(id.as_str()).is_some_and(|t|t.unlock.is_some()&&roles.iter().any(|r|unit_fits(&d.types,r)&&unit_fits(&t.types,r))){return Err("Invalid mutually exclusive unit trait draft".into());}}
  let ex=unit_exclusions(d,drafts);if ex.len()>16||ex.iter().any(|id|all_parents.contains(&id.to_ascii_lowercase())){return Err("Excluded parent or too many exclusions".into());}
  if let Some(g)=&d.growth{for id in &g.prerequisite_traits{if by_id.contains_key(id.as_str()){links.push(id.as_str());}}}
  edges.insert(&d.id,links);
 }
 fn visit<'a>(id:&'a str,edges:&BTreeMap<&'a str,Vec<&'a str>>,active:&mut HashSet<&'a str>,done:&mut HashSet<&'a str>)->Result<(),String>{
  if done.contains(id){return Ok(());}if !active.insert(id){return Err("Cyclic unit trait parent graph".into());}
  if let Some(links)=edges.get(id){for &p in links{visit(p,edges,active,done)?;}}active.remove(id);done.insert(id);Ok(())
 }
 let mut active=HashSet::new();let mut done=HashSet::new();for &id in edges.keys(){visit(id,&edges,&mut active,&mut done)?;}Ok(())
}
fn unit_unlock_text(d:&UnitTraitDraft,drafts:&[UnitTraitDraft])->String{
 let Some(u)=&d.unlock else{return format!("  trait_type = personality_trait\n  new_commander_weight = {{ factor = {} }}\n",d.growth.as_ref().and_then(|g|g.commander_weight.as_deref()).unwrap_or("0"));};
 let mut out=format!("  trait_type = assignable_trait\n  cost = {}\n  gui_row = {}\n",u.cost,u.row);
 if let Some(c)=u.column{out.push_str(&format!("  gui_column = {c}\n"));}
 for p in &u.parents{if p.needed==1{out.push_str(&format!("  any_parent = {{ {} }}\n",p.traits.join(" ")));}else{out.push_str(&format!("  parent = {{\n   traits = {{ {} }}\n   num_parents_needed = {}\n  }}\n",p.traits.join(" "),p.needed));}}
 for id in unit_exclusions(d,drafts){out.push_str(&format!("  mutually_exclusive = {id}\n"));}out
}

#[derive(Deserialize)]
#[serde(rename_all="camelCase",deny_unknown_fields)]
struct UnitGrowth{allowed_traits:Vec<String>,prerequisite_traits:Vec<String>,combat_xp:Option<String>,min_units_exclusive:Option<u32>,xp_factors:Vec<UnitXpFactor>,commander_weight:Option<String>}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct UnitXpFactor{id:String,value:String}
fn validate_unit_growth(originals:&BTreeMap<String,Vec<String>>,drafts:&[UnitTraitDraft])->Result<(),String>{
 let by_id:BTreeMap<_,_>=drafts.iter().map(|d|(d.id.as_str(),d)).collect();
 let roles=["corps_commander","field_marshal","navy_leader"];
 for d in drafts{
  let Some(g)=&d.growth else{continue};
  let land=d.types.iter().all(|t|matches!(t.as_str(),"land"|"corps_commander"|"field_marshal"));
  if g.allowed_traits.len()>16||g.prerequisite_traits.len()>16||g.xp_factors.len()>16||d.unlock.is_none()&&!g.prerequisite_traits.is_empty()||d.unlock.is_some()&&g.commander_weight.is_some()||g.min_units_exclusive.is_some_and(|v|!land||v>10000)||g.combat_xp.as_deref().is_some_and(|v|!matches!(v,"never"|"desert"|"marsh"|"mountain"|"hills"|"jungle"|"forest"|"urban"|"amphibious")||v!="never"&&!land)||g.commander_weight.as_deref().is_some_and(|v|!valid_modifier_value(v)||v.parse::<f64>().is_ok_and(|n|n<0.0)){return Err("Invalid unit trait growth settings".into());}
  let xp_ids:Vec<String>=g.xp_factors.iter().map(|f|f.id.clone()).collect();
  for ids in [&g.allowed_traits,&g.prerequisite_traits,&xp_ids]{
   let mut seen=HashSet::new();
   for id in ids{let target=by_id.get(id.as_str()).map(|t|&t.types).or_else(||originals.get(id));
    if !political_identifier(id)||id==&d.id||!seen.insert(id.to_ascii_lowercase())||!target.is_some_and(|types|roles.iter().all(|r|!unit_fits(&d.types,r)||unit_fits(types,r))){return Err("Unknown or incompatible growth trait".into());}
   }
  }
  if g.xp_factors.iter().any(|f|!valid_modifier_value(&f.value))||g.prerequisite_traits.iter().any(|id|unit_exclusions(d,drafts).contains(id)){return Err("Invalid XP factor or excluded prerequisite".into());}
 }
 Ok(())
}
fn unit_growth_text(d:&UnitTraitDraft)->String{
 let mut out=String::new();
 if let Some(g)=&d.growth{
  for (key,ids) in [("allowed",&g.allowed_traits),("prerequisites",&g.prerequisite_traits)]{if !ids.is_empty(){out.push_str(&format!("  {key} = {{\n"));for id in ids{out.push_str(&format!("   has_trait = {id}\n"));}out.push_str("  }\n");}}
 }
 let mode=d.growth.as_ref().and_then(|g|g.combat_xp.as_deref()).or(if d.unlock.is_some()&&d.growth.as_ref().and_then(|g|g.min_units_exclusive).is_none(){Some("never")}else{None});
 if let Some(mode)=mode{let trigger=match mode{"never"=>"always = no".into(),"amphibious"=>"is_amphibious_invasion = yes".into(),_=>format!("is_fighting_in_terrain = {mode}")};out.push_str(&format!("  gain_xp = {{ {trigger} }}\n"));}
 if let Some(g)=&d.growth{if let Some(n)=g.min_units_exclusive{out.push_str(&format!("  gain_xp_leader = {{ check_variable = {{ num_units > {n} }} }}\n"));}
 if !g.xp_factors.is_empty(){out.push_str("  trait_xp_factor = {\n");for f in &g.xp_factors{out.push_str(&format!("   {} = {}\n",f.id,f.value));}out.push_str("  }\n");}}
 out
}

fn unit_type_valid(t:&str)->bool{matches!(t,"all"|"land"|"navy"|"corps_commander"|"field_marshal"|"operative")}
fn unit_fits(types:&[String],role:&str)->bool{types.iter().any(|t|t=="all"||if role=="navy_leader"{t=="navy"}else{t=="land"||t==role})}
fn unit_skill_fits(types:&[String],key:&str)->bool{
 match key{"attack_skill"|"defense_skill"=>true,"planning_skill"|"logistics_skill"=>unit_fits(types,"corps_commander")||unit_fits(types,"field_marshal"),"maneuvering_skill"|"coordination_skill"=>unit_fits(types,"navy_leader"),_=>false}
}
fn unit_types(body:&str)->Result<Option<Vec<String>>,String>{
 let spans=crate::province_create::spans(body)?;let tokens:Vec<_>=spans.iter().map(|&(a,b)|&body[a..b]).collect();let mut depth=0usize;let mut found=None;
 for(i,t)in tokens.iter().enumerate(){match *t{
  "{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced unit trait")?,
  "type" if depth==0&&i.checked_sub(1).and_then(|j|tokens.get(j)).copied()!=Some("=")=>{
   if found.is_some()||tokens.get(i+1).copied()!=Some("="){return Ok(None);}
   let Some(first)=tokens.get(i+2).copied()else{return Ok(None)};
   let values=if first=="{"{let Some(end)=tokens[i+3..].iter().position(|t|*t=="}")else{return Ok(None)};tokens[i+3..i+3+end].to_vec()}else{vec![first]};
   if values.is_empty()||values.iter().any(|t|!unit_type_valid(t))||values.iter().copied().collect::<HashSet<_>>().len()!=values.len()||values.len()>1&&values.contains(&"all"){return Ok(None);}
   found=Some(values.into_iter().map(str::to_owned).collect());
  },_=>{}
 }}
 Ok(found)
}
fn unit_ability_file(name:&str)->bool{matches!(name.to_ascii_lowercase().as_str(),"00_attack_skills.txt"|"00_coordination_skills.txt"|"00_defense_skills.txt"|"00_logistics_skills.txt"|"00_maneuvering_skills.txt"|"00_planning_skills.txt"|"00_skills.txt")}
fn unit_trait_sources(source:&Path)->Result<BTreeMap<String,String>,String>{
 let raws=flat_country_texts(source,"common/unit_leader")?;
 if raws.is_empty()||raws.len()>500||raws.values().map(String::len).sum::<usize>()>80*1024*1024{return Err("Invalid unit trait sources".into());}Ok(raws)
}
fn generated_unit_exclusions(generated:Option<&Vec<u8>>)->Result<BTreeMap<String,Vec<String>>,String>{
 let mut out=BTreeMap::new();let Some(bytes)=generated else{return Ok(out)};let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated unit traits")?;let(a,b)=direct_plain_block(raw,"leader_traits")?.ok_or("Missing unit trait root")?;let root=&raw[a..b];
 for id in direct_child_blocks(root)?{let(a,b)=direct_plain_block(root,&id)?.ok_or("Missing unit trait")?;let body=&root[a..b];let spans=crate::province_create::spans(body)?;let tokens:Vec<_>=spans.iter().map(|&(a,b)|&body[a..b]).collect();let mut depth=0usize;let mut refs=Vec::new();for(i,t)in tokens.iter().enumerate(){match *t{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Invalid trait block")?,"mutually_exclusive" if depth==0&&tokens.get(i+1).copied()==Some("=")=>{let target=tokens.get(i+2).ok_or("Missing exclusive trait")?;refs.push((*target).to_owned());},_=>{}}}out.insert(id,refs);}Ok(out)
}
fn unit_trait_catalog(source:&Path,generated:Option<&Vec<u8>>)->Result<BTreeMap<String,Vec<String>>,String>{
 let raws=unit_trait_sources(source)?;let generated=generated.map(|b|std::str::from_utf8(b).map_err(|_|"Invalid generated unit traits")).transpose()?;
 let mut counts:BTreeMap<String,usize>=BTreeMap::new();let mut rows=BTreeMap::new();
 for (name,raw) in raws.iter().map(|(name,raw)|(name.as_str(),raw.as_str())).chain(generated.into_iter().map(|raw|("<generated>",raw))){
  let Some((a,b))=direct_plain_block(raw,"leader_traits")? else {if unit_ability_file(name){continue;}return Err("Missing unit traits root".into());};let root=&raw[a..b];
  let ids=direct_child_blocks(root)?;let mut local=HashSet::new();let mut duplicate=HashSet::new();
  for id in &ids{*counts.entry(id.to_ascii_lowercase()).or_default()+=1;if !local.insert(id){duplicate.insert(id);}}
  for id in &ids{if duplicate.contains(id){continue;}let(a,b)=direct_plain_block(root,id)?.ok_or("Missing unit trait")?;if let Some(types)=unit_types(&root[a..b])?{rows.insert(id.clone(),types);}}
 }
 rows.retain(|id,_|counts.get(&id.to_ascii_lowercase())==Some(&1));Ok(rows)
}
fn prepare_unit_trait_icons(source:&Path,drafts:&[UnitTraitDraft],country_files:&BTreeMap<String,Vec<u8>>,files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 let mut names=HashSet::new();let mut output=BTreeMap::new();let mut gfx=String::from("spriteTypes = {\n");
 for d in drafts{
  let Some(bytes)=&d.icon else{continue};
  if !draft_ideology_id(&d.id)||!crate::country_flags::native_tga(bytes,64,64){return Err("Invalid unit trait icon".into());}
  let name=format!("GFX_trait_{}",d.id);let path=format!("gfx/interface/traits/editor_{}.tga",d.id);
  if !names.insert(name.to_ascii_lowercase())||fs::symlink_metadata(source.join(&path)).is_ok()||files.keys().chain(country_files.keys()).any(|p|p.eq_ignore_ascii_case(&path))||output.contains_key(&path){return Err("Unit trait texture or sprite collision".into());}
  gfx.push_str(&format!(" spriteType = {{\n  name = \"{name}\"\n  texturefile = \"{path}\"\n  legacy_lazy_load = no\n }}\n"));output.insert(path,bytes.clone());
 }
 if names.is_empty(){return Ok(());}
 let interface=source.join("interface");let canonical=fs::canonicalize(&interface).map_err(|e|e.to_string())?;
 if !canonical.starts_with(source)||fs::symlink_metadata(&interface).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid interface source".into());}
 scan_icon_sprite_collisions(&canonical,source,&names,&mut 0,0)?;
 for (path,bytes) in files.iter().chain(country_files.iter()){if path.to_ascii_lowercase().ends_with(".gfx"){let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated GFX")?;if raw.split(|c:char|!c.is_ascii_alphanumeric()&&c!='_').any(|token|names.contains(&token.to_ascii_lowercase())){return Err("Generated unit trait sprite collision".into());}}}
 gfx.push_str("}\n");let path="interface/zz_editor_unit_trait_icons.gfx";
 if fs::symlink_metadata(source.join(path)).is_ok()||files.keys().chain(country_files.keys()).any(|p|p.eq_ignore_ascii_case(path)){return Err("Unit trait GFX output collision".into());}
 output.insert(path.into(),gfx.into_bytes());files.extend(output);Ok(())
}

fn prepare_unit_traits(source:&Path,drafts:&[UnitTraitDraft],country_files:&BTreeMap<String,Vec<u8>>,files:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if drafts.is_empty(){return Ok(());}if drafts.len()>200{return Err("Too many unit traits".into());}
 if drafts.iter().any(|d|d.unlock.is_some()||d.growth.is_some()){let catalog=unit_trait_catalog(source,None)?;validate_unit_growth(&catalog,drafts)?;validate_unit_unlocks(&catalog,drafts)?;}
 let mut keys=HashSet::new();let mut script=String::from("leader_traits = {\n");let mut loc=String::from("\u{feff}l_english:\n");
 for d in drafts{
  if !draft_ideology_id(&d.id)||!valid_name(&d.name)||!valid_name(&d.description)||d.name.chars().count()>100||d.description.chars().count()>100||!keys.insert(d.id.clone())||!keys.insert(format!("{}_desc",d.id))||d.types.is_empty()||d.types.len()>4||d.types.iter().any(|t|!matches!(t.as_str(),"land"|"navy"|"corps_commander"|"field_marshal"))||d.types.iter().collect::<HashSet<_>>().len()!=d.types.len()||d.skills.len()+d.factors.len()+d.modifiers.len()+d.growth.as_ref().map_or(0,|g|g.xp_factors.len())==0||d.skills.len()>6||d.factors.len()>6{return Err("Invalid unit trait".into());}
  let scope=if d.types.len()==1{d.types[0].clone()}else{format!("{{ {} }}",d.types.join(" "))};
  script.push_str(&format!(" {} = {{\n  type = {scope}\n",d.id));script.push_str(&unit_unlock_text(d,drafts));script.push_str(&unit_growth_text(d));
  let mut seen=HashSet::new();for s in &d.skills{if !unit_skill_fits(&d.types,&s.key)||!(-100..=100).contains(&s.value)||!seen.insert(&s.key){return Err("Invalid unit trait skill".into());}script.push_str(&format!("  {} = {}\n",s.key,s.value));}
  seen.clear();for s in &d.factors{if !unit_skill_fits(&d.types,&s.key)||!valid_modifier_value(&s.value)||!seen.insert(&s.key){return Err("Invalid unit trait factor".into());}script.push_str(&format!("  {}_factor = {}\n",s.key,s.value));}
  script.push_str(&unit_modifier_text(&d.types,&d.modifiers)?);
  script.push_str(" }\n");loc.push_str(&format!(" {}:0 \"{}\"\n {}_desc:0 \"{}\"\n",d.id,d.name,d.id,d.description));
 }script.push_str("}\n");
 let originals=unit_trait_sources(source)?;let country=flat_country_texts(source,"common/country_leader")?;
 for raw in originals.values().chain(country.values()){if let Some((a,b))=direct_plain_block(raw,"leader_traits")?{for id in trait_child_blocks(&raw[a..b])?{let id=id.to_ascii_lowercase();if keys.contains(&id)||keys.contains(&format!("{id}_desc")){return Err("Original trait identity/localisation collision".into());}}}}
 for(path,bytes)in country_files.iter().chain(files.iter()){if path.ends_with(".yml"){let raw=std::str::from_utf8(bytes).map_err(|_|"Invalid generated localisation")?;for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){if keys.contains(&key.trim_end().to_ascii_lowercase()){return Err("Generated unit trait localisation collision".into());}}}}}
 let folder=source.join("localisation");let canonical=fs::canonicalize(&folder).map_err(|e|e.to_string())?;if !canonical.starts_with(source)||fs::symlink_metadata(&folder).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid localisation root".into());}faction_loc_collision_scan(source,&canonical,&keys,&mut 0,&mut 0,0)?;
 for(path,bytes)in [("common/unit_leader/zz_editor_unit_traits.txt",script.into_bytes()),("localisation/english/editor_unit_traits_l_english.yml",loc.into_bytes())]{if fs::symlink_metadata(source.join(path)).is_ok()||country_files.keys().chain(files.keys()).any(|p|p.eq_ignore_ascii_case(path)){return Err("Unit trait output collision".into());}files.insert(path.into(),bytes);}
 prepare_unit_trait_icons(source,drafts,country_files,files)?;
 Ok(())
}

fn election_date_valid(value:&str)->bool{
 let s=if value.starts_with('"'){match value.strip_prefix('"').and_then(|s|s.strip_suffix('"')){Some(s)=>s,None=>return false}}else{value};
 let fields:Vec<&str>=s.split('.').collect();
 if fields.len()!=3||fields[0].len()>4||fields[1].len()>2||fields[2].len()>2||fields.iter().any(|s|s.is_empty()||!s.bytes().all(|b|b.is_ascii_digit())){return false;}
 let (Ok(y),Ok(m),Ok(d))=(fields[0].parse::<u32>(),fields[1].parse::<usize>(),fields[2].parse::<u32>())else{return false;};
 let leap=y%4==0&&(y%100!=0||y%400==0);
 let days=[31,if leap{29}else{28},31,30,31,30,31,31,30,31,30,31];
 y>0&&(1..=12).contains(&m)&&d>=1&&d<=days[m-1]
}
fn popularity_units(v:&str)->Option<u32>{
 let (whole,fraction)=v.split_once('.').unwrap_or((v,""));
 if whole.len()>3||fraction.len()>4||(!v.contains('.')&&whole.is_empty())||(v.contains('.')&&fraction.is_empty())||!whole.bytes().all(|b|b.is_ascii_digit())||!fraction.bytes().all(|b|b.is_ascii_digit()){return None;}
 let w=if whole.is_empty(){0}else{whole.parse::<u32>().ok()?};
 let f=if fraction.is_empty(){0}else{fraction.parse::<u32>().ok()?*10u32.pow((4-fraction.len()) as u32)};
 let n=w*10000+f;(n<=1000000).then_some(n)
}
fn popularity_values<'a>(value:&'a str,ideologies:&HashSet<String>)->Result<Vec<(&'a str,&'a str)>,String>{
 if value.is_empty()||value.len()>32000{return Err("Invalid popularity allocation".into());}
 let mut entries=Vec::new();let mut seen=HashSet::new();let mut total=0u32;
 for pair in value.split(','){
  let(k,v)=pair.split_once('=').ok_or("Invalid popularity entry")?;
  if !political_identifier(k)||!ideologies.contains(k)||!seen.insert(k)||entries.len()>=200{return Err("Unknown or duplicate popularity key".into());}
  total=total.checked_add(popularity_units(v).ok_or("Invalid popularity value")?).ok_or("Popularity overflow")?;
  entries.push((k,v));
 }
 if total!=1000000{return Err("Popularity must total exactly 100 percent".into());}
 Ok(entries)
}
fn patch_country_popularity(raw:&str,value:&str,ideologies:&HashSet<String>)->Result<String,String>{
 let desired=popularity_values(value,ideologies)?;
 let(start,end)=direct_plain_block(raw,"set_popularities")?.ok_or("Existing popularity block required")?;
 let body=&raw[start..end];let ts=crate::province_create::spans(body)?;
 if ts.is_empty()||ts.len()%3!=0||ts.len()/3>desired.len(){return Err("Original popularity keys must remain unchanged".into());}
 let old_count=ts.len()/3;let mut old_total=0u32;let mut patches=Vec::new();
 for (i,(key,value)) in desired.iter().take(old_count).enumerate(){
  let(ka,kb)=ts[i*3];let(oa,ob)=ts[i*3+1];let(va,vb)=ts[i*3+2];
  if &body[ka..kb]!=*key||&body[oa..ob]!="="{return Err("Popularity keys or order changed".into());}
  let old=&body[va..vb];old_total=old_total.checked_add(popularity_units(old).ok_or("Unsupported original popularity")?).ok_or("Popularity overflow")?;
  if old!=*value{patches.push((start+va,start+vb,*value));}
 }
 if old_total!=1000000||(patches.is_empty()&&old_count==desired.len()){return Err("Original popularity must total 100; changes must be nonempty".into());}
 let mut next=raw.to_owned();
 if old_count<desired.len(){let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};let mut added=String::from(nl);for (key,value) in desired.iter().skip(old_count){added.push_str(&format!("\t{key} = {value}{nl}"));}next.insert_str(end,&added);}
 for(a,b,v)in patches.into_iter().rev(){next.replace_range(a..b,v);}Ok(next)
}
fn initial_history_field(field:&str)->bool{
 matches!(field,"set_research_slots"|"set_convoys"|"set_political_power"|"add_political_power"|"add_manpower"|"army_experience"|"navy_experience"|"air_experience")
}
fn valid_initial_history(field:&str,v:&str)->bool{
 if !initial_history_field(field)||v.len()>20{return false;}
 let integer=matches!(field,"set_research_slots"|"set_convoys"|"add_manpower");
 let additive=field.starts_with("add_")||field.ends_with("_experience");
 let body=v.strip_prefix('-').unwrap_or(v);
 let syntax=if integer{!body.is_empty()&&body.bytes().all(|b|b.is_ascii_digit())}else{match body.split_once('.'){
  Some((a,b))=>!b.is_empty()&&a.bytes().all(|b|b.is_ascii_digit())&&b.bytes().all(|b|b.is_ascii_digit()),
  None=>!body.is_empty()&&body.bytes().all(|b|b.is_ascii_digit()),
 }};
 let max=match field{"set_research_slots"=>100.0,"set_convoys"|"add_manpower"=>2147483647.0,_=>1000000.0};
 syntax&&v.parse::<f64>().is_ok_and(|n|n.is_finite()&&n>=(if additive{-max}else{0.0})&&n<=max)
}
fn valid_politics(field:&str,v:&str,ideologies:&HashSet<String>)->bool{
 match field{
  field if initial_history_field(field)=>valid_initial_history(field,v),
  "last_election"=>election_date_valid(v),
  "set_popularities"=>popularity_values(v,ideologies).is_ok(),
  "ruling_party"=>political_identifier(v)&&ideologies.contains(v),
  "elections_allowed"=>matches!(v,"yes"|"no"),
  "election_frequency"=>!v.is_empty()&&v.len()<=4&&v.bytes().all(|b|b.is_ascii_digit())&&v.parse::<u32>().is_ok_and(|n|(1..=1200).contains(&n)),
  "set_stability"|"set_war_support"=>{
   let decimal=v.split_once('.');let syntax=match decimal{Some((a,b))=>!b.is_empty()&&a.bytes().all(|c|c.is_ascii_digit())&&b.bytes().all(|c|c.is_ascii_digit()),None=>!v.is_empty()&&v.bytes().all(|c|c.is_ascii_digit())};
   syntax&&v.len()<=20&&v.parse::<f64>().is_ok_and(|n|(0.0..=1.0).contains(&n))
  },_=>false
 }
}
fn canonical_country_date(value:&str)->Option<String>{
 if value.starts_with('"')||!election_date_valid(value){return None;}
 let nums=value.split('.').map(str::parse::<u32>).collect::<Result<Vec<_>,_>>().ok()?;
 Some(format!("{}.{}.{}",nums[0],nums[1],nums[2]))
}
fn country_date_scope(raw:&str,date:&str)->Result<(usize,usize),String>{
 if canonical_country_date(date).as_deref()!=Some(date){return Err("Invalid canonical history date".into());}
 let ts=crate::province_create::spans(raw)?;let mut depth=0usize;let mut key=None;
 for(i,&(a,b))in ts.iter().enumerate(){
  let token=&raw[a..b];match token{
   "{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced country history")?,
   _ if depth==0&&canonical_country_date(token).as_deref()==Some(date)&&i.checked_sub(1).and_then(|j|ts.get(j)).map_or(true,|&(s,e)|&raw[s..e]!="=")=>{
    if key.replace(token).is_some(){return Err("Duplicate equivalent history date".into());}
   },_=>{}
  }
 }
 if depth!=0{return Err("Unbalanced country history".into());}
 direct_plain_block(raw,key.ok_or("Missing history date")?)?.ok_or("Missing plain history date block".into())
}
fn patch_country_politics(raw:&str,changes:&[CountryPoliticsChange],ideologies:&HashSet<String>)->Result<String,String>{
 let mut next=raw.to_owned();let mut seen=HashSet::new();
 if changes.is_empty()||changes.len()>2000{return Err("Invalid politics change count".into());}
 for c in changes{
  if !seen.insert((c.date.clone(),c.field.clone()))||!valid_politics(&c.field,&c.value,ideologies){return Err("Invalid politics change".into());}
  let(scope_start,scope_end)=match &c.date{Some(date)=>country_date_scope(&next,date)?,None=>(0,next.len())};
  let body=&next[scope_start..scope_end];
  if c.field=="set_popularities"{let patched=patch_country_popularity(body,&c.value,ideologies)?;next.replace_range(scope_start..scope_end,&patched);continue;}
  let(a,b)=if initial_history_field(&c.field)||matches!(c.field.as_str(),"set_stability"|"set_war_support"){country_scalar_span(body,&c.field)?.ok_or("Existing direct political field required")?}else{
   let(start,end)=direct_plain_block(body,"set_politics")?.ok_or("Existing politics block required")?;
   let(a,b)=country_scalar_span(&body[start..end],&c.field)?.ok_or("Existing direct political field required")?;(start+a,start+b)
  };
  if !valid_politics(&c.field,&body[a..b],ideologies)||body[a..b]==c.value{return Err("Unsupported or unchanged political field".into());}
  next.replace_range(scope_start+a..scope_start+b,&c.value);
 }
 Ok(next)
}
pub(crate) fn merge_country_politics(source:&Path,drafts:&[CountryPoliticsDraft],ideology_drafts:&[IdeologyDraft],countries:&mut BTreeMap<String,String>)->Result<(),String>{
 if drafts.is_empty(){return Ok(());}
 if drafts.len()>1000{return Err("Too many politics drafts".into());}
 let histories=flat_country_texts(source,"history/countries")?;
 let tags=flat_country_texts(source,"common/country_tags")?;
 let ideologies=if ideology_drafts.is_empty(){ideology_groups(source)?}else{prepare_ideology_drafts(source,ideology_drafts)?.0};let mut seen=HashSet::new();let mut bytes=0usize;
 for d in drafts{
  bytes=bytes.saturating_add(d.original.len()).saturating_add(d.modified.len());
  if bytes>40*1024*1024||!valid_country_tag(&d.tag)||!seen.insert(d.tag.clone()){return Err("Invalid politics draft".into());}
  let name=d.path.strip_prefix("history/countries/").ok_or("Invalid history path")?;
  if name.contains(['/','\\',':','\0'])||country_history_tag(name).as_deref()!=Some(d.tag.as_str())||histories.keys().filter(|n|country_history_tag(n).as_deref()==Some(d.tag.as_str())).count()!=1{return Err("Ambiguous country history".into());}
  let original=histories.get(name).ok_or("Missing history file")?;
  if original!=&d.original{return Err("Country history changed since loading".into());}
  let mut tag_count=0;for raw in tags.values(){if country_scalar_span(raw,&d.tag)?.is_some(){tag_count+=1;}}if tag_count!=1{return Err("Missing or ambiguous country tag".into());}
  let expected=patch_country_politics(original,&d.changes,&ideologies)?;
  if expected!=d.modified{return Err("Unexpected political history changes".into());}
  let current=countries.get(&d.path).unwrap_or(original);
  let merged=patch_country_politics(current,&d.changes,&ideologies)?;
  countries.insert(d.path.clone(),merged);
 }
 Ok(())
}
#[derive(Deserialize)]
struct CountryReferenceChange{kind:String,key:String,enabled:bool}
#[derive(Deserialize)]
pub struct CountryReferenceDraft{tag:String,path:String,original:String,modified:String,changes:Vec<CountryReferenceChange>}
pub(crate) fn reference_id(s:&str)->bool{!s.is_empty()&&s.len()<=128&&s.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b'-'))}
// Preserve opaque non-ASCII source identities in collision/recruitment scans.
// The authoring target remains the narrower ASCII reference policy.
fn character_source_symbol(s:&str)->bool{
 !s.is_empty()&&s.chars().count()<=128&&s.chars().next().is_some_and(|c|c=='_'||c.is_alphanumeric())&&s.chars().all(|c|c.is_ascii_alphanumeric()||matches!(c,'_'|'.'|':'|'-')||(!c.is_ascii()&&!c.is_whitespace()&&!c.is_control()))
}
pub(crate) fn reference_children(raw:&str)->Result<Vec<(&str,&str)>,String>{reference_children_matching(raw,reference_id)}
fn reference_children_matching(raw:&str,valid:fn(&str)->bool)->Result<Vec<(&str,&str)>,String>{
 let ts=crate::province_create::spans(raw)?;let tok=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut out=Vec::new();let mut depth=0usize;let mut open=None;
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
  "{"=>{if depth==0&&i>=2&&tok(i-1)==Some("=")&&tok(i-2).is_some_and(valid){open=Some((tok(i-2).unwrap(),b));}depth+=1;},
  "}"=>{depth=depth.checked_sub(1).ok_or("Unbalanced definition")?;if depth==0{if let Some((key,start))=open.take(){out.push((key,&raw[start..a]));}}},_=>{}
 }}
 if depth!=0{return Err("Unbalanced definition".into());}Ok(out)
}
fn oob_field(kind:&str)->bool{matches!(kind,"oob"|"set_oob"|"set_naval_oob"|"set_air_oob")}
pub(crate) fn oob_id(key:&str)->bool{reference_id(key)&&key!="."&&key!=".."}
pub(crate) fn oob_catalog(source:&Path)->Result<HashSet<String>,String>{
 let requested=source.join("history/units");
 let folder=fs::canonicalize(&requested).map_err(|e|e.to_string())?;
 if !folder.starts_with(source)||fs::symlink_metadata(&requested).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid OOB directory".into());}
 let mut names:BTreeMap<String,Option<String>>=BTreeMap::new();
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let entry=entry.map_err(|e|e.to_string())?;if !entry.file_type().map_err(|e|e.to_string())?.is_file(){continue;}
  let name=entry.file_name();let Some(key)=name.to_str().and_then(|s|s.strip_suffix(".txt"))else{continue;};
  if !oob_id(key){continue;}let folded=key.to_ascii_lowercase();
  if names.contains_key(&folded){names.insert(folded,None);}else{names.insert(folded,Some(key.to_owned()));}
 }
 Ok(names.into_values().flatten().collect())
}
fn direct_recruits(raw:&str)->Result<BTreeMap<String,(usize,usize)>,String>{
 let ts=crate::province_create::spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;let mut found=BTreeMap::new();let mut folded=HashSet::new();
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
  "{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced country script")?,
  "recruit_character" if depth==0&&i.checked_sub(1).and_then(token)!=Some("=")=>{
   let key=token(i+2).ok_or("Missing character reference")?;
   if token(i+1)!=Some("=")||!character_source_symbol(key)||token(i+3)==Some("{")||!folded.insert(key.to_lowercase())||found.insert(key.to_owned(),(a,ts[i+2].1)).is_some(){return Err("Unsupported or duplicate direct recruitment".into());}
  },_=>{}
 }}
 if depth!=0{return Err("Unbalanced country script".into());}Ok(found)
}
fn initial_reference_catalog(source:&Path,kind:&str)->Result<HashSet<String>,String>{
 if oob_field(kind){return oob_catalog(source);}
 let (folder,root)=match kind{"set_technology"=>("common/technologies","technologies"),"add_ideas"=>("common/ideas","ideas"),"recruit_character"=>("common/characters","characters"),_=>return Err("Invalid reference kind".into())};
 let files=flat_country_texts(source,folder)?;let mut counts:BTreeMap<String,usize>=BTreeMap::new();
 for raw in files.values(){let Some((a,b))=direct_plain_block(raw,root)? else{continue;};
  for(key,body)in reference_children_matching(&raw[a..b],if kind=="recruit_character"{character_source_symbol}else{reference_id})?{
   if kind=="set_technology"||kind=="recruit_character"{*counts.entry(key.to_owned()).or_default()+=1;}
   else{for(key,_)in reference_children(body)?{*counts.entry(key.to_owned()).or_default()+=1;}}
  }
 }
 if kind=="recruit_character"{
  let mut folded:BTreeMap<String,usize>=BTreeMap::new();for(key,count)in &counts{*folded.entry(key.to_lowercase()).or_default()+=*count;}
  return Ok(counts.into_keys().filter(|key|folded.get(&key.to_lowercase())==Some(&1)).collect());
 }
 Ok(counts.into_iter().filter(|(_,count)|*count==1).map(|(key,_)|key).collect())
}
// Keep newly staged initial recruits before direct politics, without moving existing effects.
fn recruitment_insert_at(raw:&str)->Result<usize,String>{
 if direct_plain_block(raw,"set_politics")?.is_none(){return Ok(raw.len());}
 let ts=crate::province_create::spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0usize;
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
  "{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced country script")?,
  "set_politics" if depth==0&&i.checked_sub(1).and_then(token)!=Some("=")&&token(i+1)==Some("=")&&token(i+2)==Some("{")=>return Ok(a),
  _=>{}
 }}
 Err("Missing direct politics span".into())
}
fn patch_country_references(raw:&str,changes:&[CountryReferenceChange])->Result<String,String>{
 let mut next=raw.to_owned();let mut seen=HashSet::new();
 if changes.is_empty()||changes.len()>2000{return Err("Invalid reference change count".into());}
 for c in changes{
  let is_oob=oob_field(&c.kind);
  if (!is_oob&&!matches!(c.kind.as_str(),"set_technology"|"add_ideas"|"recruit_character"))||!reference_id(&c.key)||c.kind=="recruit_character"&&!character_source_symbol(&c.key)||!seen.insert((c.kind.clone(),if is_oob{String::new()}else{c.key.clone()})){return Err("Invalid or duplicate reference edit".into());}
  if is_oob{
   let(a,b)=country_scalar_span(&next,&c.kind)?.ok_or("Existing unique direct OOB required")?;
   let v=&next[a..b];let quoted=v.starts_with('"');let old=if quoted{v.strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Unsupported OOB reference")?}else{v};
   if !c.enabled||!oob_id(old)||!oob_id(&c.key)||old==c.key{return Err("OOB replacement requires another file".into());}
   let replacement=if quoted{format!("\"{}\"",c.key)}else{c.key.clone()};next.replace_range(a..b,&replacement);continue;
  }
  if c.kind=="recruit_character"{
   let nodes=direct_recruits(&next)?;
   if c.enabled{
    if nodes.keys().any(|key|key.to_lowercase()==c.key.to_lowercase()){return Err("Character already recruited".into());}
    let nl=if next.contains("\r\n"){"\r\n"}else{"\n"};let at=recruitment_insert_at(&next)?;next.insert_str(at,&format!("{nl}recruit_character = {}{nl}",c.key));
   }else{
    let &(a,b)=nodes.get(&c.key).ok_or("Missing direct recruitment")?;if next[a..b].contains('#'){return Err("Recruit has embedded comment".into());}next.replace_range(a..b,"");
   }
   continue;
  }
  let(start,end)=direct_plain_block(&next,&c.kind)?.ok_or("Existing direct reference block required")?;
  let body=&next[start..end];let ts=crate::province_create::spans(body)?;
  let stride=if c.kind=="set_technology"{3}else{1};
  if ts.len()%stride!=0{return Err("Unsupported reference block".into());}
  let mut keys=HashSet::new();let mut found=None;
  for group in ts.chunks(stride){
   let(a,b)=group[0];let key=&body[a..b];
   if !reference_id(key)||!keys.insert(key){return Err("Unsupported or duplicate reference".into());}
   if stride==3{let(oa,ob)=group[1];let(va,vb)=group[2];if &body[oa..ob]!="="||&body[va..vb]!="1"{return Err("Unsupported technology value".into());}}
   if key==c.key.as_str(){found=Some((start+a,start+group[stride-1].1));}
  }
  if c.enabled{
   if found.is_some(){return Err("Reference already present".into());}
   let nl=if next.contains("\r\n"){"\r\n"}else{"\n"};
   let suffix=if stride==3{" = 1"}else{""};next.insert_str(end,&format!("{nl}\t{}{suffix}{nl}",c.key));
  }else{
   let(a,b)=found.ok_or("Missing reference")?;if next[a..b].contains('#'){return Err("Reference has embedded comment".into());}next.replace_range(a..b,"");
  }
 }
 Ok(next)
}
pub(crate) fn merge_country_references(source:&Path,drafts:&[CountryReferenceDraft],countries:&mut BTreeMap<String,String>,characters:&[CharacterDraft],generated:&mut BTreeMap<String,Vec<u8>>)->Result<(),String>{
 if drafts.is_empty(){return Ok(());}
 if drafts.len()>1000{return Err("Too many reference drafts".into());}
 let histories=flat_country_texts(source,"history/countries")?;let tags=flat_country_texts(source,"common/country_tags")?;
 let mut catalogs:BTreeMap<String,HashSet<String>>=BTreeMap::new();let mut seen=HashSet::new();let mut bytes=0usize;let independent:HashSet<&str>=characters.iter().map(|d|d.id.as_str()).collect();let mut assigned:HashSet<&str>=HashSet::new();
 for d in drafts{
  bytes=bytes.saturating_add(d.original.len()).saturating_add(d.modified.len());
  if bytes>40*1024*1024||!valid_country_tag(&d.tag)||!seen.insert(d.tag.clone())||d.changes.is_empty()||d.changes.len()>2000{return Err("Invalid country reference draft".into());}
  let generated_path=format!("history/countries/{} - Editor.txt",d.tag);
  if d.path==generated_path&&generated.contains_key(&generated_path){
   let original=std::str::from_utf8(&generated[&generated_path]).map_err(|_|"Invalid generated history")?;
   if original!=d.original||d.changes.iter().any(|c|c.kind!="recruit_character"||!c.enabled||!independent.contains(c.key.as_str())||!assigned.insert(c.key.as_str())){return Err("Invalid generated country recruitment".into());}
   let expected=patch_country_references(original,&d.changes)?;if expected!=d.modified{return Err("Unexpected generated history reference changes".into());}
   generated.insert(generated_path,expected.into_bytes());continue;
  }
  let name=d.path.strip_prefix("history/countries/").ok_or("Invalid history path")?;
  if name.contains(['/','\\',':','\0'])||country_history_tag(name).as_deref()!=Some(d.tag.as_str())||histories.keys().filter(|n|country_history_tag(n).as_deref()==Some(d.tag.as_str())).count()!=1{return Err("Ambiguous country history".into());}
  let original=histories.get(name).ok_or("Missing history file")?;if original!=&d.original{return Err("Country history changed since loading".into());}
  let mut count=0;for raw in tags.values(){if country_scalar_span(raw,&d.tag)?.is_some(){count+=1;}}if count!=1{return Err("Missing or ambiguous country tag".into());}
  for c in &d.changes{
   if c.kind=="recruit_character"&&independent.contains(c.key.as_str()){
    if !c.enabled||!assigned.insert(c.key.as_str()){return Err("Independent character must have at most one initial country".into());}
    continue;
   }
   if !catalogs.contains_key(&c.kind){catalogs.insert(c.kind.clone(),initial_reference_catalog(source,&c.kind)?);}
   if !catalogs[&c.kind].contains(&c.key){return Err("Unknown or duplicate reference definition".into());}
  }
  let expected=patch_country_references(original,&d.changes)?;if expected!=d.modified{return Err("Unexpected history reference changes".into());}
  let current=countries.get(&d.path).unwrap_or(original);let merged=patch_country_references(current,&d.changes)?;countries.insert(d.path.clone(),merged);
 }
 Ok(())
}
// Standalone, minimal new-country package. No source installation writes.
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
pub struct NewCountryRequest{tag:String,name:String,adjective:String,color:String,capital:u32,#[serde(default)]dormant:bool,template:String,#[serde(default)]cultures:Option<NewCountryCultures>,ideology:String,#[serde(default)]popularity:Option<String>,#[serde(default)]last_election:Option<String>,state_source:String,state_original:String,owner:String,#[serde(default)]additional_states:Vec<NewCountryTransfer>,#[serde(default)]state_ids:Vec<u32>,#[serde(default)]core_ids:Option<Vec<u32>>,#[serde(default)]claim_ids:Vec<u32>,#[serde(default)]political_states:Vec<NewCountryTransfer>,#[serde(default)]settings:Option<NewCountrySettings>,#[serde(default)]inherit_technologies:bool,#[serde(default)]inherit_ideas:Vec<String>,#[serde(default)]flag_template:Option<NewCountryFlagTemplate>,#[serde(default)]clone_characters:Vec<String>,#[serde(default)]clone_land_oob:Option<NewCountryLandOob>}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct NewCountryCultures{graphical_culture:String,graphical_culture2d:String}
#[derive(Deserialize)]
struct NewCountryLandOob{stem:String,destination:Option<u32>}
#[derive(Deserialize)]
struct NewCountryFlagTemplate{stem:String,original:Vec<Vec<u8>>}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct NewCountryTransfer{id:u32,state_source:String,state_original:String,owner:String}
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct NewCountrySettings{research_slots:u32,convoys:u32,stability:f64,war_support:f64,elections:bool,election_frequency:u32}
impl Default for NewCountrySettings{fn default()->Self{Self{research_slots:2,convoys:0,stability:0.5,war_support:0.5,elections:false,election_frequency:48}}}
fn creation_transfers(r:&NewCountryRequest)->Result<Vec<(u32,&str,&str,&str)>,String>{
 if r.dormant{if r.capital==0||r.capital>2147483647||!r.additional_states.is_empty()||!r.state_ids.is_empty()||r.clone_land_oob.is_some(){return Err("Dormant country cannot transfer territory or clone starting land OOB".into());}return Ok(Vec::new());}
 let mut result=vec![(r.capital,r.state_source.as_str(),r.state_original.as_str(),r.owner.as_str())];
 result.extend(r.additional_states.iter().map(|s|(s.id,s.state_source.as_str(),s.state_original.as_str(),s.owner.as_str())));
 if result.len()>100{return Err("Too many new-country states".into());}
 let mut ids=HashSet::new();let mut paths=HashSet::new();let mut bytes=0usize;
 for &(id,path,raw,owner) in &result{filename(path)?;bytes=bytes.saturating_add(raw.len());if id==0||id>2147483647||!ids.insert(id)||!paths.insert(path.to_ascii_lowercase())||raw.is_empty()||!valid_country_tag(owner)||bytes>40*1024*1024{return Err("Invalid or duplicate country territory source".into());}}
 if !r.state_ids.is_empty(){let specified:HashSet<_>=r.state_ids.iter().copied().collect();if specified.len()!=r.state_ids.len()||specified!=ids{return Err("Country territory list mismatch".into());}}
 Ok(result)
}
fn political_id_set(ids:&[u32])->Result<HashSet<u32>,String>{let set:HashSet<_>=ids.iter().copied().collect();if ids.len()>100||set.len()!=ids.len()||ids.iter().any(|&id|id==0||id>2147483647){return Err("Invalid core or claim state IDs".into());}Ok(set)}
fn creation_political_edits(r:&NewCountryRequest)->Result<(HashSet<u32>,HashSet<u32>,Vec<(u32,&str,&str,&str)>),String>{
 let mut rows=creation_transfers(r)?;let territory:HashSet<_>=rows.iter().map(|s|s.0).collect();
 let cores=match &r.core_ids{Some(ids)=>political_id_set(ids)?,None=>territory.clone()};let claims=political_id_set(&r.claim_ids)?;
 let mut extra:HashSet<_>=cores.union(&claims).copied().filter(|id|!territory.contains(id)).collect();
 if r.political_states.len()!=extra.len(){return Err("Missing or excess core/claim sources".into());}
 for s in &r.political_states{filename(&s.state_source)?;if !extra.remove(&s.id)||s.state_original.is_empty()||!valid_country_tag(&s.owner){return Err("Invalid core/claim source".into());}rows.push((s.id,&s.state_source,&s.state_original,&s.owner));}
 let mut paths=HashSet::new();let mut bytes=0usize;for &(_,path,raw,_) in &rows{bytes=bytes.saturating_add(raw.len());if !paths.insert(path.to_ascii_lowercase())||bytes>40*1024*1024{return Err("Duplicate or oversized country state sources".into());}}
 Ok((cores,claims,rows))
}
fn valid_new_country_settings(s:&NewCountrySettings)->bool{s.research_slots<=100&&s.convoys<=2147483647&&(0.0..=1.0).contains(&s.stability)&&(0.0..=1.0).contains(&s.war_support)&&(1..=1200).contains(&s.election_frequency)}

fn new_country_tag_exists(raw:&str,tag:&str)->Result<bool,String>{
 let ts=crate::province_create::spans(raw)?;
 Ok(ts.iter().any(|&(a,b)|raw[a..b].trim_matches('"').eq_ignore_ascii_case(tag)))
}
fn explicit_country_cultures(defs:&BTreeMap<String,String>,choice:&NewCountryCultures)->Result<(String,String),String>{
 for (field,value) in [("graphical_culture",&choice.graphical_culture),("graphical_culture_2d",&choice.graphical_culture2d)]{
  if !culture_identifier(value)||!defs.iter().any(|(name,raw)|!name.eq_ignore_ascii_case("colors.txt")&&country_scalar_span(raw,field).ok().flatten().is_some_and(|(a,b)|&raw[a..b]==value.as_str())){
   return Err(format!("Unknown observed culture: {field}"));
  }
 }
 Ok((choice.graphical_culture.clone(),choice.graphical_culture2d.clone()))
}
#[cfg(test)]
mod independent_culture_tests{
 use super::*;
 #[test] fn independent_fields_use_separate_observed_catalogs(){
  let defs=BTreeMap::from([("A.txt".into(),"graphical_culture=three_a graphical_culture_2d=two_a".into()),("B.txt".into(),"graphical_culture=three_b graphical_culture_2d=two_b".into()),("colors.txt".into(),"graphical_culture=not_a_culture".into())]);
  let mut choice=NewCountryCultures{graphical_culture:"three_a".into(),graphical_culture2d:"two_b".into()};
  assert_eq!(explicit_country_cultures(&defs,&choice).unwrap(),("three_a".into(),"two_b".into()));
  choice.graphical_culture="two_a".into();assert!(explicit_country_cultures(&defs,&choice).is_err());
  choice.graphical_culture="not_a_culture".into();assert!(explicit_country_cultures(&defs,&choice).is_err());
 }
}
fn template_cultures(source:&Path,tags:&BTreeMap<String,String>,tag:&str)->Result<(String,String),String>{
 let mut definition=None;
 for raw in tags.values(){if let Some((a,b))=country_scalar_span(raw,tag)?{if definition.replace(raw[a..b].to_owned()).is_some(){return Err("Duplicate template tag".into());}}}
 let value=definition.ok_or("Missing template country")?;
 let relative=value.strip_prefix('"').and_then(|s|s.strip_suffix('"')).ok_or("Unsupported template definition")?;
 if !relative.starts_with("countries/")||relative.contains(['\\',':','\0'])||relative.split('/').any(|s|s.is_empty()||s=="."||s==".."){return Err("Invalid template path".into());}
 let folder=fs::canonicalize(source.join("common/countries")).map_err(|e|e.to_string())?;
 let path=fs::canonicalize(source.join("common").join(relative)).map_err(|e|e.to_string())?;
 if !folder.starts_with(source)||!path.starts_with(&folder)||!path.is_file()||fs::metadata(&path).map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid template file".into());}
 let raw=fs::read_to_string(path).map_err(|e|e.to_string())?;
 let mut values=Vec::new();
 for key in ["graphical_culture","graphical_culture_2d"]{let(a,b)=country_scalar_span(&raw,key)?.ok_or("Missing template culture")?;let value=&raw[a..b];if !reference_id(value){return Err("Unsupported template culture".into());}values.push(value.to_owned());}
 Ok((values.remove(0),values.remove(0)))
}
fn new_country_state(raw:&str,capital:u32,owner:&str,tag:&str,transfer:bool,core:bool,claim:bool)->Result<String,String>{
 if !transfer&&!core&&!claim{return Err("Empty country state edit".into());}
 let(id,members)=crate::vanilla_loader::export_state_membership(raw)?;
 if id!=capital||members.is_empty()||!valid_country_tag(owner)||new_country_tag_exists(raw,tag)?{return Err("Invalid or already referenced state identity".into());}
 let(start,end)=direct_plain_block(raw,"state")?.ok_or("Missing state block")?;
 let(hs,he)=direct_plain_block(&raw[start..end],"history")?.ok_or("Missing state history")?;
 let hstart=start+hs;let hend=start+he;
 let body=&raw[hstart..hend];let(a,b)=country_scalar_span(body,"owner")?.ok_or("Existing direct owner required")?;
 if &body[a..b]!=owner{return Err("Original owner mismatch".into());}
 let controller=country_scalar_span(body,"controller")?;
 if transfer&&controller.is_some_and(|(a,b)|&body[a..b]!=owner){return Err("State has a distinct controller; resolve before creation".into());}
 let mut patches=Vec::new();if transfer{patches.push((hstart+a,hstart+b));if let Some((a,b))=controller{patches.push((hstart+a,hstart+b));}}
 let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};
 let mut next=raw.to_owned();let mut added=String::new();if core{added.push_str(&format!("{nl}\t\tadd_core_of = {tag}"));}if claim{added.push_str(&format!("{nl}\t\tadd_claim_by = {tag}"));}if !added.is_empty(){added.push_str(&format!("{nl}\t"));next.insert_str(hend,&added);}
 patches.sort_by_key(|p|p.0);for(a,b)in patches.into_iter().rev(){next.replace_range(a..b,tag);}
 if crate::vanilla_loader::export_state_membership(&next)?!=(id,members){return Err("State membership changed".into());}
 Ok(next)
}
fn new_country_flag(w:u16,h:u16,rgb:[u8;3])->Vec<u8>{
 let mut out=vec![0;18+w as usize*h as usize*4];out[2]=2;out[12..14].copy_from_slice(&w.to_le_bytes());out[14..16].copy_from_slice(&h.to_le_bytes());out[16]=32;out[17]=8;
 for y in 0..h as usize{for x in 0..w as usize{let i=18+(y*w as usize+x)*4;let c=if y>=h as usize/3&&y<2*h as usize/3{[240,240,240]}else{rgb};out[i..i+4].copy_from_slice(&[c[2],c[1],c[0],255]);}}out
}
// Selective cloning: only direct, unambiguous researched technology identifiers.
// Do not copy arbitrary effects or template-owned objects.
fn clone_technology_grants(raw:&str,known:&HashSet<String>)->Result<String,String>{
 let(start,end)=direct_plain_block(raw,"set_technology")?.ok_or("Template has no unique direct technology block")?;
 let body=&raw[start..end];let ts=crate::province_create::spans(body)?;
 if ts.len()%3!=0||ts.len()/3>5000{return Err("Unsupported template technology block".into());}
 let mut seen=HashSet::new();let mut out=String::from("set_technology = {\n");
 for group in ts.chunks(3){
  let key=&body[group[0].0..group[0].1];
  if !reference_id(key)||!known.contains(key)||!seen.insert(key)||&body[group[1].0..group[1].1]!="="||&body[group[2].0..group[2].1]!="1"{return Err(format!("Unknown, duplicate or unsupported template technology: {key}"));}
  out.push_str(&format!("\t{key} = 1\n"));
 }
 out.push_str("}\n");Ok(out)
}
fn clone_selected_ideas(raw:&str,selected:&[String],known:&HashSet<String>)->Result<String,String>{
 if selected.is_empty()||selected.len()>200{return Err("Invalid idea selection size".into());}
 let(start,end)=direct_plain_block(raw,"add_ideas")?.ok_or("Template has no unique direct idea block")?;
 let body=&raw[start..end];let ts=crate::province_create::spans(body)?;
 let mut available=HashSet::new();
 for(a,b)in ts{let key=&body[a..b];if !reference_id(key)||!available.insert(key){return Err("Unsupported or duplicate template idea block".into());}}
 let mut seen=HashSet::new();let mut out=String::from("add_ideas = {\n");
 for key in selected{
  if !reference_id(key)||!available.contains(key.as_str())||!known.contains(key)||!seen.insert(key){return Err(format!("Unknown, duplicate or ungranted template idea: {key}"));}
  out.push_str(&format!("\t{key}\n"));
 }
 out.push_str("}\n");Ok(out)
}
// Only plain, explicitly supported character definitions can be independently cloned.
pub(crate) fn clone_fields(raw:&str)->Result<Vec<(&str,&str,bool)>,String>{
 let ts=crate::province_create::spans(raw)?;let mut out=Vec::new();let mut i=0;
 while i<ts.len(){
  let(a,b)=ts[i];let key=&raw[a..b];if !reference_id(key)||i+2>=ts.len()||&raw[ts[i+1].0..ts[i+1].1]!="="{return Err("Unsupported character field".into());}
  let(a,b)=ts[i+2];let value=&raw[a..b];
  if value=="{"{let mut depth=1usize;let mut j=i+3;while j<ts.len(){match &raw[ts[j].0..ts[j].1]{"{"=>depth+=1,"}"=>depth-=1,_=>{}}if depth==0{break;}j+=1;}
   if depth!=0{return Err("Unbalanced character block".into());}
   out.push((key,&raw[b..ts[j].0],true));i=j+1;
  }else{if matches!(value,"}"|"="){return Err("Invalid character scalar".into());}out.push((key,value,false));i+=3;}
 }
 Ok(out)
}
pub(crate) fn clone_label(v:&str)->bool{
 reference_id(v)||(v.len()<=512&&v.starts_with('"')&&v.ends_with('"')&&!v.contains(['\r','\n','\0']))
}
fn clone_traits(raw:&str)->Result<(),String>{
 let mut seen=HashSet::new();for(a,b)in crate::province_create::spans(raw)?{let k=&raw[a..b];if !reference_id(k)||!seen.insert(k){return Err("Unsupported character trait list".into());}}Ok(())
}
fn clone_portraits(raw:&str)->Result<(),String>{
 let mut seen=HashSet::new();for(k,v,block)in clone_fields(raw)?{
  if !block||!matches!(k,"civilian"|"army"|"navy")||!seen.insert(k){return Err("Unsupported portrait role".into());}
  let mut sizes=HashSet::new();for(size,value,nested)in clone_fields(v)?{if nested||!matches!(size,"small"|"large")||!sizes.insert(size)||!clone_label(value){return Err("Unsupported portrait reference".into());}}
 }
 Ok(())
}
fn clone_role(raw:&str,role:&str)->Result<(),String>{
 let mut seen=HashSet::new();for(k,v,block)in clone_fields(raw)?{
  if !seen.insert(k){return Err("Duplicate character role field".into());}
  let valid=match k{
   "traits" if block=>{clone_traits(v)?;true},
   "ideology" if !block&&role=="country_leader"=>reference_id(v),
   "desc"|"expire" if !block=>clone_label(v),
   "skill"|"attack_skill"|"defense_skill"|"planning_skill"|"logistics_skill"|"maneuvering_skill"|"coordination_skill" if !block&&role!="country_leader"=>v.parse::<u32>().is_ok_and(|n|n<=100),
   _=>false
  };
  if !valid{return Err(format!("Unsupported character role field: {role}.{k}"));}
 }
 if role=="country_leader"&&!seen.contains("ideology"){return Err("Leader ideology missing".into());}
 if role!="country_leader"&&!seen.contains("skill"){return Err("Commander skill missing".into());}
 Ok(())
}
fn clone_character_id(tag:&str,key:&str)->Result<String,String>{
 if !valid_new_country_tag(tag)||key.is_empty()||key.len()>117||!key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Invalid character clone identity".into());}
 Ok(format!("{tag}_editor_{key}"))
}
fn clone_character_definition(key:&str,body:&str,new_id:&str)->Result<String,String>{
 let mut single=HashSet::new();let mut roles=0usize;let mut has_name=false;
 for(k,v,block)in clone_fields(body)?{
  match k{
   "name" if !block&&clone_label(v)&&single.insert(k)=>has_name=true,
   "can_be_captured" if !block&&matches!(v,"yes"|"no")&&single.insert(k)=>{},
   "portraits" if block&&single.insert(k)=>clone_portraits(v)?,
   "country_leader"|"corps_commander"|"field_marshal"|"navy_leader" if block=>{if k!="country_leader"&&!single.insert(k){return Err("Duplicate commander role".into());}clone_role(v,k)?;roles+=1;},
   _=>return Err(format!("Unsupported character field: {key}.{k}"))
  }
 }
 if roles==0||roles>32{return Err("Character requires supported leader or commander roles".into());}
 // A missing name normally resolves from its identifier; retain the old localisation key.
 let name=if has_name{String::new()}else{format!("\n\t\tname = {key}\n")};
 Ok(format!("\t{new_id} = {{{name}{body}\n\t}}\n"))
}
fn clone_selected_characters(source:&Path,template_history:&str,histories:&BTreeMap<String,String>,tag:&str,selected:&[String])->Result<(String,String),String>{
 if selected.is_empty()||selected.len()>100{return Err("Invalid character selection size".into());}
 let recruited=direct_recruits(template_history)?;
 let sources=flat_country_texts(source,"common/characters")?;
 let mut definitions:BTreeMap<String,Vec<(&str,&str)>>=BTreeMap::new();
 for raw in sources.values(){if let Some((a,b))=direct_plain_block(raw,"characters")?{for(key,body)in reference_children(&raw[a..b])?{definitions.entry(key.to_ascii_lowercase()).or_default().push((key,body));}}}
 let mut used=HashSet::new();let mut out=String::from("characters = {\n");let mut grants=String::new();
 for key in selected{
  let new_id=clone_character_id(tag,key)?;let folded=new_id.to_ascii_lowercase();
  if !recruited.contains_key(key)||!used.insert(folded.clone())||definitions.contains_key(&folded){return Err(format!("Character not directly recruited or clone identity collides: {key}"));}
  let defs=definitions.get(&key.to_ascii_lowercase()).ok_or("Missing character definition")?;
  if defs.len()!=1||defs[0].0!=key{return Err(format!("Ambiguous character definition: {key}"));}
  for raw in histories.values(){if new_country_tag_exists(raw,&new_id)?{return Err(format!("Clone identity already referenced: {new_id}"));}}
  out.push_str(&clone_character_definition(key,defs[0].1,&new_id)?);
  grants.push_str(&format!("recruit_character = {new_id}\n"));
 }
 out.push_str("}\n");Ok((out,grants))
}
fn prepare_new_country(source:&Path,r:&NewCountryRequest,ideology_drafts:&[IdeologyDraft])->Result<BTreeMap<String,Vec<u8>>,String>{
 if !valid_new_country_tag(&r.tag)||(!r.template.is_empty()&&!valid_country_tag(&r.template))||!valid_country_tag(&r.owner)||r.capital==0||!valid_name(&r.name)||!valid_name(&r.adjective)||r.name.chars().count()>100||r.adjective.chars().count()>100||!political_identifier(&r.ideology){return Err("Invalid new country identity".into());}
 let hex=r.color.strip_prefix('#').ok_or("Invalid RGB")?;
 if hex.len()!=6||!hex.bytes().all(|b|b.is_ascii_hexdigit()){return Err("Invalid RGB".into());}
 let rgb=[u8::from_str_radix(&hex[0..2],16).map_err(|_|"Invalid RGB")?,u8::from_str_radix(&hex[2..4],16).map_err(|_|"Invalid RGB")?,u8::from_str_radix(&hex[4..6],16).map_err(|_|"Invalid RGB")?];
 let tags=flat_country_texts(source,"common/country_tags")?;
 for raw in tags.values(){if dynamic_country_registration(raw)?&&country_scalar_span(raw,&r.template)?.is_some(){return Err("Dynamic tag cannot be a country creation template".into());}}
 let histories=flat_country_texts(source,"history/countries")?;
 let states=flat_country_texts(source,"history/states")?;
 for raw in tags.values().chain(histories.values()).chain(states.values()){if new_country_tag_exists(raw,&r.tag)?{return Err("New tag already appears in original sources".into());}}
 if histories.keys().any(|n|country_history_tag(n).as_deref()==Some(r.tag.as_str())){return Err("Country history already exists".into());}
 let transfers=creation_transfers(r)?;
 let territory:HashSet<_>=transfers.iter().map(|s|s.0).collect();
 let (cores,claims,state_edits)=creation_political_edits(r)?;
 let edit_ids:HashSet<_>=state_edits.iter().map(|s|s.0).collect();
 if r.dormant{
  let raw=states.get(filename(&r.state_source)?).ok_or("Missing declared capital source")?;
  if raw!=&r.state_original{return Err("Stale declared capital source".into());}
  let(id,members)=crate::vanilla_loader::export_state_membership(raw)?;
  if id!=r.capital||members.is_empty(){return Err("Invalid declared capital state".into());}
  let mut count=0;for text in states.values(){if crate::vanilla_loader::export_state_membership(text)?.0==id{count+=1;}}
  if count!=1{return Err("Ambiguous declared capital state".into());}
  let(start,end)=direct_plain_block(raw,"state")?.ok_or("Missing state block")?;
  let(hs,he)=direct_plain_block(&raw[start..end],"history")?.ok_or("Missing state history")?;
  let body=&raw[start+hs..start+he];let(a,b)=country_scalar_span(body,"owner")?.ok_or("Existing direct owner required")?;
  if &body[a..b]!=r.owner.as_str(){return Err("Declared capital owner mismatch".into());}
 }
 let defaults=NewCountrySettings::default();let settings=r.settings.as_ref().unwrap_or(&defaults);
 if !valid_new_country_settings(settings){return Err("Invalid initial country settings".into());}
 let mut owners:HashSet<_>=state_edits.iter().map(|s|s.3).collect();if r.dormant{owners.insert(r.owner.as_str());}
 for owner in owners{let mut count=0;for raw in tags.values(){if country_scalar_span(raw,owner)?.is_some(){count+=1;}}if count!=1{return Err("Missing or ambiguous former owner".into());}}
 let (culture,culture2d)=if r.template.is_empty(){
  if r.inherit_technologies||!r.inherit_ideas.is_empty()||!r.clone_characters.is_empty()||r.flag_template.is_some()||r.clone_land_oob.is_some(){return Err("Independent countries cannot inherit template assets".into());}
  let choice=r.cultures.as_ref().ok_or("Choose both observed graphical cultures")?;
  explicit_country_cultures(&flat_country_texts(source,"common/countries")?,choice)?
 }else{
  if r.cultures.is_some(){return Err("Explicit cultures require independent country creation".into());}
  template_cultures(source,&tags,&r.template)?
 };
 let known_ideologies=if ideology_drafts.is_empty(){ideology_groups(source)?}else{prepare_ideology_drafts(source,ideology_drafts)?.0};if !known_ideologies.contains(&r.ideology){return Err("Unknown or ambiguous ruling ideology".into());}
 let popularity=match &r.popularity{Some(value)=>popularity_values(value,&known_ideologies)?.into_iter().map(|(k,v)|format!("{k} = {v}")).collect::<Vec<_>>().join(" "),None=>format!("{} = 100",r.ideology)};
 let last_election=match &r.last_election{Some(value) if value.bytes().all(|b|b.is_ascii_digit()||b==b'.')&&election_date_valid(value)=>format!(" last_election = \"{value}\""),Some(_)=>return Err("Invalid last election date".into()),None=>String::new()};
 // Conservatively reject any explicit capital reference to the transferred state, even in a conditional or date.
 for raw in histories.values(){let ts=crate::province_create::spans(raw)?;for group in ts.windows(3){if &raw[group[0].0..group[0].1]=="capital"&&&raw[group[1].0..group[1].1]=="="&&raw[group[2].0..group[2].1].parse::<u32>().is_ok_and(|id|territory.contains(&id)){return Err("State is an existing declared capital".into());}}}
 let mut ids:BTreeMap<u32,usize>=BTreeMap::new();
 for text in states.values(){let id=crate::vanilla_loader::export_state_membership(text)?.0;if edit_ids.contains(&id){*ids.entry(id).or_default()+=1;}}
 let mut state_outputs=BTreeMap::new();
 for &(id,path,original,owner) in &state_edits{let raw=states.get(filename(path)?).ok_or("Missing original state")?;if raw!=original||ids.get(&id)!=Some(&1){return Err("Stale or ambiguous political state".into());}state_outputs.insert(path.to_owned(),new_country_state(raw,id,owner,&r.tag,territory.contains(&id),cores.contains(&id),claims.contains(&id))?.into_bytes());}
 let tag=&r.tag;let ideology=&r.ideology;
 let mut files:BTreeMap<String,Vec<u8>>=BTreeMap::new();
 let definition=format!("Editor_{tag}.txt");
 files.insert(format!("common/country_tags/zz_editor_{tag}.txt"),format!("{tag} = \"countries/{definition}\"\n").into_bytes());
 files.insert(format!("common/countries/{definition}"),format!("graphical_culture = {culture}\ngraphical_culture_2d = {culture2d}\ncolor = rgb {{ {} {} {} }}\n",rgb[0],rgb[1],rgb[2]).into_bytes());
 let elections=if settings.elections{"yes"}else{"no"};
 let election_frequency=if settings.elections{format!(" election_frequency = {}",settings.election_frequency)}else{String::new()};
 files.insert(format!("history/countries/{tag} - Editor.txt"),format!("capital = {}\nset_research_slots = {}\nset_convoys = {}\nset_stability = {}\nset_war_support = {}\nset_politics = {{ ruling_party = {ideology} elections_allowed = {elections}{election_frequency}{last_election} }}\nset_popularities = {{ {popularity} }}\n",r.capital,settings.research_slots,settings.convoys,settings.stability,settings.war_support).into_bytes());
 if r.inherit_technologies||!r.inherit_ideas.is_empty()||!r.clone_characters.is_empty(){
  let mut candidates=histories.iter().filter(|(name,_)|country_history_tag(name).as_deref()==Some(r.template.as_str()));
  let(_,raw)=candidates.next().ok_or("Missing template country history")?;
  if candidates.next().is_some(){return Err("Ambiguous template country history".into());}
  let history=files.get_mut(&format!("history/countries/{tag} - Editor.txt")).ok_or("Missing generated country history")?;
  if r.inherit_technologies{let known=initial_reference_catalog(source,"set_technology")?;let grants=clone_technology_grants(raw,&known)?;history.extend_from_slice(grants.as_bytes());}
  if !r.inherit_ideas.is_empty(){let known=initial_reference_catalog(source,"add_ideas")?;let grants=clone_selected_ideas(raw,&r.inherit_ideas,&known)?;history.extend_from_slice(grants.as_bytes());}
  if !r.clone_characters.is_empty(){let(definition,grants)=clone_selected_characters(source,raw,&histories,tag,&r.clone_characters)?;let raw=std::str::from_utf8(history).map_err(|_|"Invalid generated country history")?;let at=recruitment_insert_at(raw)?;let mut updated=raw.to_owned();updated.insert_str(at,&grants);*history=updated.into_bytes();files.insert(format!("common/characters/zz_editor_{tag}.txt"),definition.into_bytes());}
 }
 if let Some(choice)=&r.clone_land_oob{
  let script=crate::country_oob::prepare(source,tag,&r.template,&choice.stem,choice.destination,&transfers)?;
  let stem=format!("{tag}_editor_land");
  files.get_mut(&format!("history/countries/{tag} - Editor.txt")).ok_or("Missing generated country history")?.extend_from_slice(format!("set_oob = \"{stem}\"\n").as_bytes());
  files.insert(format!("history/units/{stem}.txt"),script.into_bytes());
 }
 let lang="english";let loc_root=source.join("localisation/english");let canonical=fs::canonicalize(&loc_root).map_err(|e|e.to_string())?;if !canonical.starts_with(source){return Err("Invalid localisation root".into());}
 let mut loc=BTreeMap::new();scan_named_loc_sources(source,&canonical,lang,&mut loc,0,country_name_path)?;
 for raw in loc.values(){for line in raw.lines(){if let Some((key,_))=line.trim_start_matches('\u{feff}').trim_start().split_once(':'){let key=key.trim_end();if key==tag||key.starts_with(&format!("{tag}_")){return Err("Country localisation key already exists".into());}}}}
 let mut loc_body=String::from("\u{feff}l_english:\n");
 for key in [tag.to_owned(),format!("{tag}_DEF"),format!("{tag}_{ideology}"),format!("{tag}_{ideology}_DEF")]{loc_body.push_str(&format!(" {key}:0 \"{}\"\n",r.name));}
 for key in [format!("{tag}_ADJ"),format!("{tag}_{ideology}_ADJ")]{loc_body.push_str(&format!(" {key}:0 \"{}\"\n",r.adjective));}
 files.insert(format!("localisation/english/editor_{tag}_l_english.yml"),loc_body.into_bytes());
 let cloned_flags=if let Some(f)=&r.flag_template{Some(crate::country_flags::clone_original_set(source,&r.template,&f.stem,&f.original)?)}else{None};
 for (i,(dir,w,h)) in [("",82,52),("medium/",41,26),("small/",10,7)].into_iter().enumerate(){
  let bytes=cloned_flags.as_ref().map(|set|set[i].clone()).unwrap_or_else(||new_country_flag(w,h,rgb));
  for stem in [tag.to_owned(),format!("{tag}_{ideology}")]{files.insert(format!("gfx/flags/{dir}{stem}.tga"),bytes.clone());}
 }
 for path in files.keys(){if fs::symlink_metadata(source.join(path)).is_ok(){return Err(format!("New file collides with source: {path}"));}}
 files.extend(state_outputs);
 Ok(files)
}
#[derive(Deserialize)]
pub struct NewCountryPlan{request:NewCountryRequest,texts:BTreeMap<String,String>}
fn creation_texts(files:&BTreeMap<String,Vec<u8>>)->Result<BTreeMap<String,String>,String>{
 files.iter().filter(|(path,_)|!path.ends_with(".tga")).map(|(path,bytes)|Ok((path.clone(),String::from_utf8(bytes.clone()).map_err(|e|e.to_string())?))).collect()
}
#[tauri::command]
pub async fn plan_new_country(request:NewCountryRequest,ideology_drafts:Option<Vec<IdeologyDraft>>)->Result<BTreeMap<String,String>,String>{
 tauri::async_runtime::spawn_blocking(move||{let(_,source)=crate::vanilla_loader::export_roots()?;let source=fs::canonicalize(source).map_err(|e|e.to_string())?;creation_texts(&prepare_new_country(&source,&request,ideology_drafts.as_deref().unwrap_or(&[]))?)}).await.map_err(|e|e.to_string())?
}
struct CountryStatePart<'a>{plan:&'a NewCountryPlan,id:u32,path:&'a str,original:&'a str,owner:&'a str,transfer:bool,core:bool,claim:bool}
fn country_state_groups(plans:&[NewCountryPlan])->Result<BTreeMap<u32,Vec<CountryStatePart<'_>>>,String>{
 if plans.len()>100{return Err("Too many country drafts".into());}
 let mut tags=HashSet::new();let mut paths=HashSet::new();let mut state_paths=BTreeMap::new();let mut groups:BTreeMap<u32,Vec<CountryStatePart<'_>>>=BTreeMap::new();
 for plan in plans{let r=&plan.request;if !valid_new_country_tag(&r.tag)||!tags.insert(r.tag.to_ascii_lowercase()){return Err("Duplicate or invalid country draft tag".into());}
  let transfers:HashSet<_>=creation_transfers(r)?.iter().map(|s|s.0).collect();
  let (cores,claims,edits)=creation_political_edits(r)?;let state_files:HashSet<_>=edits.iter().map(|s|s.1).collect();
  for p in plan.texts.keys(){if !state_files.contains(p.as_str())&&!paths.insert(p.to_ascii_lowercase()){return Err("Country draft file collision".into());}}
  for (id,path,original,owner) in edits{
   let key=path.to_ascii_lowercase();let parts=groups.entry(id).or_default();let transfer=transfers.contains(&id);
   if state_paths.get(&key).is_some_and(|prior|*prior!=id)||parts.iter().any(|p|p.path!=path||p.original!=original||p.owner!=owner){return Err("Inconsistent shared state baseline".into());}
   if transfer&&(parts.iter().any(|p|p.transfer)||plans.iter().any(|other|other.request.tag!=r.tag&&other.request.capital==id)){return Err("Conflicting ownership transfer or another draft capital".into());}
   state_paths.insert(key,id);parts.push(CountryStatePart{plan,id,path,original,owner,transfer,core:cores.contains(&id),claim:claims.contains(&id)});
  }
 }
 if state_paths.keys().any(|key|paths.contains(key)){return Err("Country draft file collision".into());}
 Ok(groups)
}
fn validate_country_batch(plans:&[NewCountryPlan])->Result<(),String>{country_state_groups(plans).map(|_|())}
fn compose_country_state(parts:&[CountryStatePart<'_>])->Result<String,String>{
 let base=parts.first().ok_or("Missing state parts")?;
 let transfer=parts.iter().find(|p|p.transfer);
 let mut raw=if let Some(p)=transfer{p.plan.texts.get(p.path).ok_or("Missing transfer text")?.clone()}else{base.original.to_owned()};
 let owner=transfer.map_or(base.owner,|p|p.plan.request.tag.as_str());
 let mut rest:Vec<_>=parts.iter().filter(|p|!p.transfer).collect();rest.sort_by(|a,b|a.plan.request.tag.cmp(&b.plan.request.tag));
 for p in rest{raw=new_country_state(&raw,p.id,owner,&p.plan.request.tag,false,p.core,p.claim)?;}
 Ok(raw)
}
fn direct_state_country_refs(raw:&str)->Result<HashSet<(String,String)>,String>{
 let mut refs=HashSet::new();if raw.is_empty(){return Ok(refs);}
 let Some((a,b))=direct_plain_block(raw,"state")? else{return Ok(refs);};let Some((h,j))=direct_plain_block(&raw[a..b],"history")? else{return Ok(refs);};let body=&raw[a+h..a+j];let ts=crate::province_create::spans(body)?;let mut depth=0usize;
 for(i,&(x,y))in ts.iter().enumerate(){let key=&body[x..y];match key{"{"=>depth+=1,"}"=>depth=depth.checked_sub(1).ok_or("Unbalanced state history")?,_ if depth==0&&matches!(key,"owner"|"controller"|"add_core_of"|"add_claim_by"|"remove_core_of"|"remove_claim_by")=>{if let(Some(&(oa,ob)),Some(&(va,vb)))=(ts.get(i+1),ts.get(i+2)){let tag=&body[va..vb];if &body[oa..ob]=="="&&valid_country_tag(tag){refs.insert((key.to_owned(),tag.to_owned()));}}},_=>{}}}
 Ok(refs)
}
fn validate_new_state_country_refs(source:&Path,plans:&[NewCountryPlan],changes:&[StateChange])->Result<(),String>{
 let mut added=HashSet::new();for c in changes{if c.deleted{continue;}let before=direct_state_country_refs(&c.original)?;let after=direct_state_country_refs(&c.modified)?;for (_,tag) in after.difference(&before){added.insert(tag.clone());}}
 if added.is_empty(){return Ok(());}
 let tags=flat_country_texts(source,"common/country_tags")?;
 for tag in added{if plans.iter().any(|p|p.request.tag==tag){continue;}let mut count=0;for raw in tags.values(){if country_scalar_span(raw,&tag)?.is_some(){count+=1;}}if count!=1{return Err(format!("Unresolved or ambiguous new state country reference: {tag}"));}}
 Ok(())
}
fn integrated_country_files(source:&Path,plans:&[NewCountryPlan],ideology_drafts:&[IdeologyDraft],changes:&[StateChange],capital_changes:&[CountryCapitalChange])->Result<BTreeMap<String,Vec<u8>>,String>{
 let groups=country_state_groups(plans)?;let mut result=BTreeMap::new();let mut paths=HashSet::new();
 for plan in plans{let mut files=prepare_new_country(source,&plan.request,ideology_drafts)?;
  if creation_texts(&files)?!=plan.texts{return Err("New country plan changed; undo and recreate".into());}
  let (_,_,edits)=creation_political_edits(&plan.request)?;
  for (_,path,_,_) in edits{files.remove(path).ok_or("Missing planned state file")?;}
  for (path,bytes) in files{if !paths.insert(path.to_ascii_lowercase()){return Err("Country draft output collision".into());}result.insert(path,bytes);}
 }
 for (id,parts) in groups{let base=&parts[0];let raw=compose_country_state(&parts)?;
  let matching:Vec<_>=changes.iter().filter(|c|c.state_id==id||c.source.eq_ignore_ascii_case(base.path)).collect();
  if matching.len()!=1{return Err("Missing or duplicate country state change".into());}
  let c=matching[0];if c.new_file||c.deleted||c.state_id!=id||c.source!=base.path||c.original!=base.original||c.modified!=raw{return Err("State diverges from composed country plan".into());}
  if parts.iter().any(|p|p.transfer)&&capital_changes.iter().any(|c|c.state==id){return Err("Another capital cannot be assigned to the transferred state".into());}
 }
 Ok(result)
}
// Detect map records not owned by the composed new-country plans.
pub(crate) fn checkpoint_has_independent_states(v:&serde_json::Value)->Result<bool,String>{
 let plans:Vec<NewCountryPlan>=serde_json::from_value(v["newCountry"].clone()).map_err(|e|e.to_string())?;
 let groups=country_state_groups(&plans)?;
 let changes:Vec<StateChange>=serde_json::from_value(v["changes"].clone()).map_err(|e|e.to_string())?;
 Ok(changes.iter().any(|c|!groups.contains_key(&c.state_id)))
}
// Composite restore reuses full export preflight before any writes. Exact frontend
// slice replay remains required, including isolated topology/identity operations.
pub(crate) fn validate_checkpoint_composite(source:&Path,v:&serde_json::Value)->Result<(),String>{
 fn field<T:serde::de::DeserializeOwned>(v:&serde_json::Value,key:&str)->Result<T,String>{serde_json::from_value(v[key].clone()).map_err(|e|e.to_string())}
 let creation=!field::<Vec<NewCountryPlan>>(v,"newCountry")?.is_empty();
 let identity=!v["newProvince"].is_null()||!v["mergedProvince"].is_null();
 let mut topology=identity;
 for c in field::<Vec<StateChange>>(v,"changes")?{if c.new_file||c.deleted||crate::vanilla_loader::export_state_membership(&c.original)?!=crate::vanilla_loader::export_state_membership(&c.modified)?{topology=true;}}
 for c in field::<Vec<RegionChange>>(v,"regionChanges")?{if c.new_file||c.deleted||region_members(&c.original)?!=region_members(&c.modified)?{topology=true;}}
 if topology&&(creation||!field::<Vec<CountryCapitalChange>>(v,"countryChanges")?.is_empty()){return Err("Restore map topology separately from new countries or capital edits".into());}
 if !field::<Vec<crate::province_raster::PixelChange>>(v,"pixelChanges")?.is_empty()&&(!field::<Vec<crate::transport_edit::TransportChange>>(v,"transportChanges")?.is_empty()||!field::<Vec<crate::placement_edit::PlacementChange>>(v,"placementChanges")?.is_empty()){return Err("Raster restore cannot coexist with transport or placement".into());}
 export(source,source,true,||Ok(()),
  field::<Vec<StateChange>>(v,"changes")?,
  field::<Vec<DefinitionChange>>(v,"definitionChanges")?,
  field::<Vec<crate::province_raster::PixelChange>>(v,"pixelChanges")?,
  field::<Option<crate::province_create::SplitPlan>>(v,"newProvince")?,
  field::<Option<crate::province_create::MergePlan>>(v,"mergedProvince")?,
  field::<Vec<RegionChange>>(v,"regionChanges")?,
  field::<Vec<crate::transport_edit::TransportChange>>(v,"transportChanges")?,
  field::<Vec<crate::environment::EnvironmentChange>>(v,"environmentChanges")?,
  field::<Vec<crate::placement_edit::PlacementChange>>(v,"placementChanges")?,
  field::<Vec<CountryCapitalChange>>(v,"countryChanges")?,
  field::<Option<CountryColorDraft>>(v,"countryColor")?,
  field::<Vec<CountryNameEdit>>(v,"countryNames")?,
  field::<Vec<CountryCultureDraft>>(v,"countryCultures")?,
  field::<Vec<crate::country_flags::FlagSet>>(v,"countryFlags")?,
  field::<Vec<CountryPoliticsDraft>>(v,"countryPolitics")?,
  field::<Vec<CountryReferenceDraft>>(v,"countryReferences")?,
  Some(field::<Vec<NewCountryPlan>>(v,"newCountry")?),
  Some(field::<Vec<IdeologyDraft>>(v,"ideologyDrafts")?),
  Some(field::<Vec<IdeologyColorEdit>>(v,"ideologyColorEdits")?),
  Some(field::<Vec<IdeologyLocEdit>>(v,"ideologyLocEdits")?),
  Some(field::<Vec<IdeologyTypeExtension>>(v,"ideologyTypeExtensions")?),
  Some(field::<Vec<IdeologyRuleEdit>>(v,"ideologyRuleEdits")?),
  Some(field::<Vec<IdeologyModifierEdit>>(v,"ideologyModifierEdits")?),
  Some(field::<Vec<IdeologyIconDraft>>(v,"ideologyIcons")?),
  Some(field::<Vec<IdeologyAttributeEdit>>(v,"ideologyAttributeEdits")?),
  Some(field::<Vec<FactionNameDraft>>(v,"ideologyFactionNames")?),
  Some(field::<Vec<CharacterDraft>>(v,"characterDrafts")?),
  Some(field::<Vec<CountryTraitDraft>>(v,"countryTraitDrafts")?),
  Some(field::<Vec<UnitTraitDraft>>(v,"unitTraitDrafts")?),
  Some(field::<Vec<OriginalCharacterDraft>>(v,"originalCharacterDrafts")?),
  field::<Option<AdvisorCategoryEdit>>(v,"advisorCategory")?,
  if v.get("gfxEdits").is_some(){Some(field::<Vec<GenericGfxDraft>>(v,"gfxEdits")?)}else{None},
  if v.get("contentEdits").is_some(){Some(field::<Vec<crate::content_edit::ContentDraft>>(v,"contentEdits")?)}else{None},
  if v.get("sharedScriptEdits").is_some(){Some(field::<Vec<crate::shared_script_export::SharedScriptDraft>>(v,"sharedScriptEdits")?)}else{None}
 )?;Ok(())
}
// Restore traits and advisor slots using the same in-memory preparation order as export.
pub(crate) fn validate_checkpoint_traits(source:&Path,payload:&serde_json::Value)->Result<(),String>{
 let country:Vec<CountryTraitDraft>=serde_json::from_value(payload["countryTraitDrafts"].clone()).map_err(|e|e.to_string())?;
 let unit:Vec<UnitTraitDraft>=serde_json::from_value(payload["unitTraitDrafts"].clone()).map_err(|e|e.to_string())?;
 let advisor:Option<AdvisorCategoryEdit>=serde_json::from_value(payload["advisorCategory"].clone()).map_err(|e|e.to_string())?;
 let mut files=BTreeMap::new();let countries=BTreeMap::new();
 prepare_country_traits(source,&country,&countries,&mut files)?;
 prepare_unit_traits(source,&unit,&countries,&mut files)?;
 if let Some(edit)=advisor.as_ref(){let(path,bytes)=prepare_advisor_category(source,edit)?;if files.insert(path,bytes).is_some(){return Err("Advisor category output collision".into());}}
 Ok(())
}
// Character checkpoint preflight, including initial recruitment of restored identities.
pub(crate) fn validate_checkpoint_characters(source:&Path,payload:&serde_json::Value)->Result<(),String>{
 let drafts:Vec<CharacterDraft>=serde_json::from_value(payload["characterDrafts"].clone()).map_err(|e|e.to_string())?;
 let originals:Vec<OriginalCharacterDraft>=serde_json::from_value(payload["originalCharacterDrafts"].clone()).map_err(|e|e.to_string())?;
 let refs:Vec<CountryReferenceDraft>=serde_json::from_value(payload["countryReferences"].clone()).map_err(|e|e.to_string())?;
 let ids:HashSet<_>=drafts.iter().map(|d|d.id.as_str()).collect();
 if refs.iter().any(|d|d.changes.iter().any(|c|c.kind!="recruit_character"||!c.enabled||!ids.contains(c.key.as_str()))){return Err("Only recruitment of restored characters may accompany character checkpoint".into());}
 let mut generated=BTreeMap::new();let other=BTreeMap::new();
 let mut output=prepare_character_drafts(source,&drafts,&generated,&other,&[],&[])?;
 prepare_original_character_edits(source,&originals,&generated,&other,&mut output)?;
 merge_country_references(source,&refs,&mut BTreeMap::new(),&drafts,&mut generated)?;
 prepare_character_runtime_events(source,&drafts,&refs,&generated,&[],&mut output)?;
 Ok(())
}
// Isolated ideology restore uses the same ordered native output preparation as export.
#[derive(Deserialize)]
#[serde(rename_all="camelCase")]
struct IdeologyCheckpoint{
 ideology_drafts:Vec<IdeologyDraft>,
 ideology_color_edits:Vec<IdeologyColorEdit>,
 ideology_loc_edits:Vec<IdeologyLocEdit>,
 ideology_type_extensions:Vec<IdeologyTypeExtension>,
 ideology_rule_edits:Vec<IdeologyRuleEdit>,
 ideology_modifier_edits:Vec<IdeologyModifierEdit>,
 ideology_attribute_edits:Vec<IdeologyAttributeEdit>,
 ideology_icons:Vec<IdeologyIconDraft>,
 ideology_faction_names:Vec<FactionNameDraft>,
}
pub(crate) fn validate_checkpoint_ideologies(source:&Path,payload:&serde_json::Value)->Result<(),String>{
 let d:IdeologyCheckpoint=serde_json::from_value(payload.clone()).map_err(|e|e.to_string())?;
 let mut files=if d.ideology_drafts.is_empty(){BTreeMap::new()}else{prepare_ideology_drafts(source,&d.ideology_drafts)?.1};
 for(path,bytes)in prepare_ideology_colors(source,&d.ideology_color_edits)?{if files.insert(path,bytes).is_some(){return Err("Ideology output collision".into());}}
 prepare_ideology_extensions(source,&d.ideology_type_extensions,&d.ideology_drafts,&mut files)?;
 prepare_ideology_rule_edits(source,&d.ideology_rule_edits,&mut files)?;
 prepare_ideology_modifier_edits(source,&d.ideology_modifier_edits,&mut files)?;
 prepare_ideology_attribute_edits(source,&d.ideology_attribute_edits,&mut files)?;
 prepare_faction_names(source,&d.ideology_faction_names,&d.ideology_drafts,&mut files)?;
 prepare_ideology_icons(source,&d.ideology_icons,&d.ideology_drafts,&d.ideology_type_extensions,&[],&mut files)?;
 add_ideology_loc(source,&d.ideology_loc_edits,&mut BTreeMap::new())?;
 Ok(())
}
// Restore preflight: validate the same native plans and exact composed state output as export.
pub(crate) fn validate_checkpoint_new_countries(source:&Path,plans:&[NewCountryPlan],changes:&[StateChange])->Result<(),String>{
 if plans.is_empty(){return Err("Missing new country plans".into());}
 let groups=country_state_groups(plans)?;
 if changes.len()!=groups.len()||changes.iter().any(|c|c.new_file||c.deleted||!c.names.is_empty()||!groups.contains_key(&c.state_id)){
  return Err("Unexpected independent state changes in new country checkpoint".into());
 }
 integrated_country_files(source,plans,&[],changes,&[])?;
 Ok(())
}
#[tauri::command]
pub async fn export_new_country(request:NewCountryRequest)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let(data,source)=crate::vanilla_loader::export_roots()?;let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
  let files=prepare_new_country(&source,&request,&[])?;
  let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
  let output=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
  let slug=format!("hoi4_country_{}_{stamp}",request.tag);
  let descriptor=format!("name=\"HOI4 Country {}\"\ntags={{\n \"Alternative History\"\n}}\n",request.tag);
  crate::export_package::publish(&output,&slug,&descriptor,files.into_iter().collect(),||crate::vanilla_loader::verify_export_roots(&root,&source))

 }).await.map_err(|e|format!("Country export task failed: {e}"))?
}
pub(crate) fn validate_output_paths(paths:&[String])->Result<(),String>{
 let mut files=HashSet::new();let mut dirs=HashSet::new();
 for path in paths{
  let key=path.to_lowercase();
  if key.split('/').any(|p|{
   let stem=p.split('.').next().unwrap_or("").trim_end_matches(' ');
   p.is_empty()||p=="."||p==".."||p.ends_with(['.',' '])||p.chars().any(|c|c.is_control()||matches!(c,'\\'|':'|'<'|'>'|'"'|'|'|'?'|'*'))||
   matches!(stem,"con"|"prn"|"aux"|"nul"|"conin$"|"conout$")||["com","lpt"].iter().any(|prefix|stem.strip_prefix(prefix).is_some_and(|s|matches!(s,"1"|"2"|"3"|"4"|"5"|"6"|"7"|"8"|"9"|"¹"|"²"|"³")))
  })||dirs.contains(&key)||!files.insert(key.clone()){return Err(format!("Conflicting or unsafe output path: {path}"));}
  for (i,_) in key.match_indices('/'){let parent=&key[..i];if files.contains(parent){return Err(format!("Output path conflicts with file: {path}"));}dirs.insert(parent.to_owned());}
 }
 Ok(())
}
// Validate changed content keys against the complete planned package, including
// generated outputs from other authoring domains. Existing untouched vanilla
// localisation duplicates are not interpreted as newly introduced conflicts.
fn validate_content_package_conflicts(files:&[(String,Vec<u8>)],authored:&[(String,String,String)],sprites:&HashSet<String>)->Result<(),String>{
 let mut keys:BTreeMap<(String,String),String>=BTreeMap::new();
 for(lang,key,path)in authored{
  if keys.insert((lang.clone(),key.clone()),path.clone()).is_some(){return Err(format!("Duplicate authored localisation key: {lang}/{key}"));}
 }
 let mut seen=HashSet::new();
 let mut sprite_counts:BTreeMap<String,usize>=sprites.iter().map(|n|(n.to_ascii_lowercase(),0)).collect();
 if sprite_counts.len()!=sprites.len(){return Err("Case-conflicting generated sprites".into());}
 for(path,bytes)in files{
  if let Some(rest)=path.strip_prefix("localisation/"){
   if let Some((lang,_))=rest.split_once('/'){
    if keys.keys().any(|(l,_)|l==lang)&&path.to_ascii_lowercase().ends_with(".yml"){
     let raw=std::str::from_utf8(bytes).map_err(|_|format!("Invalid localisation UTF-8: {path}"))?;
     for line in raw.lines(){
      let line=line.trim_start_matches('\u{feff}').trim_start();
      if line.starts_with('#'){continue;}
      if let Some((key,_))=line.split_once(':'){
       let key=key.trim_end().to_ascii_lowercase();let identity=(lang.to_owned(),key.clone());
       if let Some(owner)=keys.get(&identity){
        if path!=owner||!seen.insert(identity){return Err(format!("Content localisation collision: {lang}/{key} in {path} (expected {owner})"));}
       }
      }
     }
    }
   }
  }
  if !sprite_counts.is_empty()&&path.starts_with("interface/")&&path.to_ascii_lowercase().ends_with(".gfx"){
   let raw=std::str::from_utf8(bytes).map_err(|_|format!("Invalid GFX UTF-8: {path}"))?;
   let folded=raw.to_ascii_lowercase();
   if !sprite_counts.keys().any(|n|folded.contains(n)){continue;}
   let spans=crate::province_create::spans(raw)?;
   for row in spans.windows(3){
    let tok=|i:usize|&raw[row[i].0..row[i].1];
    if tok(0).eq_ignore_ascii_case("name")&&tok(1)=="="{
     let name=tok(2).trim_matches('"').to_ascii_lowercase();
     if let Some(count)=sprite_counts.get_mut(&name){*count+=1;if *count>1{return Err(format!("Generated sprite collision: {name} in {path}"));}}
    }
   }
  }
 }
 if seen.len()!=keys.len(){return Err("Missing authored localisation in export plan".into());}
 if let Some((name,_))=sprite_counts.iter().find(|(_,n)|**n!=1){return Err(format!("Missing generated sprite in export plan: {name}"));}
 Ok(())
}
fn export(data:&Path,source:&Path,validate_only:bool,prepublish:impl FnOnce()->Result<(),String>,changes:Vec<StateChange>,definition_changes:Vec<DefinitionChange>,pixel_changes:Vec<crate::province_raster::PixelChange>,new_province:Option<crate::province_create::SplitPlan>,merged_province:Option<crate::province_create::MergePlan>,region_changes:Vec<RegionChange>,transport_changes:Vec<crate::transport_edit::TransportChange>,environment_changes:Vec<crate::environment::EnvironmentChange>,placement_changes:Vec<crate::placement_edit::PlacementChange>,country_changes:Vec<CountryCapitalChange>,country_color:Option<CountryColorDraft>,country_names:Vec<CountryNameEdit>,country_cultures:Vec<CountryCultureDraft>,country_flags:Vec<crate::country_flags::FlagSet>,country_politics:Vec<CountryPoliticsDraft>,country_references:Vec<CountryReferenceDraft>,new_country:Option<Vec<NewCountryPlan>>,ideology_drafts:Option<Vec<IdeologyDraft>>,ideology_color_edits:Option<Vec<IdeologyColorEdit>>,ideology_loc_edits:Option<Vec<IdeologyLocEdit>>,ideology_type_extensions:Option<Vec<IdeologyTypeExtension>>,ideology_rule_edits:Option<Vec<IdeologyRuleEdit>>,ideology_modifier_edits:Option<Vec<IdeologyModifierEdit>>,ideology_icons:Option<Vec<IdeologyIconDraft>>,ideology_attribute_edits:Option<Vec<IdeologyAttributeEdit>>,ideology_faction_names:Option<Vec<FactionNameDraft>>,character_drafts:Option<Vec<CharacterDraft>>,country_trait_drafts:Option<Vec<CountryTraitDraft>>,unit_trait_drafts:Option<Vec<UnitTraitDraft>>,original_character_drafts:Option<Vec<OriginalCharacterDraft>>,advisor_category:Option<AdvisorCategoryEdit>,gfx_edits:Option<Vec<GenericGfxDraft>>,content_edits:Option<Vec<crate::content_edit::ContentDraft>>,shared_script_edits:Option<Vec<crate::shared_script_export::SharedScriptDraft>>)->Result<String,String>{
 if (shared_script_edits.as_ref().map_or(true,|p|p.is_empty())&&content_edits.as_ref().map_or(true,|p|p.is_empty())&&gfx_edits.as_ref().map_or(true,|p|p.is_empty())&&changes.is_empty()&&definition_changes.is_empty()&&pixel_changes.is_empty()&&new_province.is_none()&&merged_province.is_none()&&region_changes.is_empty()&&transport_changes.is_empty()&&environment_changes.is_empty()&&placement_changes.is_empty()&&country_changes.is_empty()&&country_color.is_none()&&country_names.is_empty()&&country_cultures.is_empty()&&country_flags.is_empty()&&country_politics.is_empty()&&country_references.is_empty()&&new_country.as_ref().map_or(true,|p|p.is_empty())&&ideology_drafts.as_ref().map_or(true,|p|p.is_empty())&&ideology_color_edits.as_ref().map_or(true,|p|p.is_empty())&&ideology_loc_edits.as_ref().map_or(true,|p|p.is_empty())&&ideology_type_extensions.as_ref().map_or(true,|p|p.is_empty())&&ideology_rule_edits.as_ref().map_or(true,|p|p.is_empty())&&ideology_modifier_edits.as_ref().map_or(true,|p|p.is_empty())&&ideology_icons.as_ref().map_or(true,|p|p.is_empty())&&ideology_attribute_edits.as_ref().map_or(true,|p|p.is_empty())&&ideology_faction_names.as_ref().map_or(true,|p|p.is_empty())&&character_drafts.as_ref().map_or(true,|p|p.is_empty())&&advisor_category.is_none()&&original_character_drafts.as_ref().map_or(true,|p|p.is_empty())&&country_trait_drafts.as_ref().map_or(true,|p|p.is_empty())&&unit_trait_drafts.as_ref().map_or(true,|p|p.is_empty()))||changes.len()>5000||definition_changes.len()>50000||region_changes.len()>5000{return Err("No changes or too many edits".into());}
 let root=fs::canonicalize(data).map_err(|e|e.to_string())?;
 let source=fs::canonicalize(source).map_err(|e|e.to_string())?;
 let states=fs::canonicalize(source.join("history/states")).map_err(|e|format!("Original state folder required: {e}"))?;
 if !states.starts_with(&source){return Err("State folder outside game source".into());}
 let mut names=HashSet::new();let mut total=0usize;
 let mut native_ids=HashSet::new();let mut native_names=HashSet::new();let mut originals:BTreeMap<String,Vec<u8>>=BTreeMap::new();
 let replace_all=changes.iter().any(|c|c.deleted);
 if replace_all||changes.iter().any(|c|c.new_file){
  for entry in fs::read_dir(&states).map_err(|e|e.to_string())?{
   let path=entry.map_err(|e|e.to_string())?.path();
   if let Some(name)=path.file_name().and_then(|s|s.to_str()){native_names.insert(name.to_lowercase());}
   if !path.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
   let path=fs::canonicalize(path).map_err(|e|e.to_string())?;
   if path.parent()!=Some(states.as_path())||!path.is_file(){return Err("Invalid native state path".into());}
   let raw=fs::read(&path).map_err(|e|e.to_string())?;
   let text=std::str::from_utf8(&raw).map_err(|e|e.to_string())?;
   let (id,_)=crate::vanilla_loader::export_state_membership(text)?;
   if !native_ids.insert(id){return Err("Duplicate native state ID".into());}
   if replace_all{let name=path.file_name().and_then(|n|n.to_str()).ok_or("Non-UTF8 state filename")?.to_owned();if originals.insert(name,raw).is_some(){return Err("Duplicate state filename".into());}}
  }
 }
 for c in &changes{
  let name=filename(&c.source)?;
  if !names.insert(name.to_lowercase()){return Err("Duplicate export file".into());}
  total=total.saturating_add(c.original.len()).saturating_add(c.modified.len());
  if total>40*1024*1024{return Err("Export request too large".into());}
  if !c.deleted&&((c.original==c.modified&&c.names.is_empty())||c.modified.is_empty()){return Err("Unchanged or empty state file".into());}
  if c.new_file{
   if c.state_id==0||!c.original.is_empty()||name!=format!("{}-Editor.txt",c.state_id)||native_ids.contains(&c.state_id)||native_names.contains(&name.to_lowercase())||fs::symlink_metadata(states.join(name)).is_ok(){return Err("New state ID or filename collision".into());}
   continue;
  }
  let p=fs::canonicalize(states.join(name)).map_err(|e|format!("Missing original {name}: {e}"))?;
  if p.parent()!=Some(states.as_path())||!p.is_file(){return Err("Invalid original state path".into());}
  if fs::read(&p).map_err(|e|e.to_string())?!=c.original.as_bytes(){return Err(format!("Original source differs from loaded bundle: {name}. Reimport before exporting."));}
 }
 if !country_flags.is_empty(){
  let tags=flat_country_texts(&source,"common/country_tags")?;let mut verified=HashSet::new();
  for d in &country_flags{if verified.insert(d.tag.clone()){let mut count=0;for raw in tags.values(){if country_scalar_span(raw,&d.tag)?.is_some(){count+=1;}}if count!=1{return Err("Missing or ambiguous flag country tag".into());}}}
 }
 let ideologies=ideology_drafts.as_deref().unwrap_or(&[]);
 let mut ideology_files=if ideologies.is_empty(){BTreeMap::new()}else{prepare_ideology_drafts(&source,ideologies)?.1};
 for (path,bytes) in prepare_ideology_colors(&source,ideology_color_edits.as_deref().unwrap_or(&[]))?{if ideology_files.insert(path,bytes).is_some(){return Err("Ideology output collision".into());}}
 prepare_ideology_extensions(&source,ideology_type_extensions.as_deref().unwrap_or(&[]),ideologies,&mut ideology_files)?;
 prepare_ideology_rule_edits(&source,ideology_rule_edits.as_deref().unwrap_or(&[]),&mut ideology_files)?;
 prepare_ideology_modifier_edits(&source,ideology_modifier_edits.as_deref().unwrap_or(&[]),&mut ideology_files)?;
 prepare_ideology_attribute_edits(&source,ideology_attribute_edits.as_deref().unwrap_or(&[]),&mut ideology_files)?;
 prepare_faction_names(&source,ideology_faction_names.as_deref().unwrap_or(&[]),ideologies,&mut ideology_files)?;
 prepare_ideology_icons(&source,ideology_icons.as_deref().unwrap_or(&[]),ideologies,ideology_type_extensions.as_deref().unwrap_or(&[]),new_country.as_deref().unwrap_or(&[]),&mut ideology_files)?;
 let mut new_country_files=integrated_country_files(&source,new_country.as_deref().unwrap_or(&[]),ideologies,&changes,&country_changes)?;
 prepare_country_traits(&source,country_trait_drafts.as_deref().unwrap_or(&[]),&new_country_files,&mut ideology_files)?;
 prepare_unit_traits(&source,unit_trait_drafts.as_deref().unwrap_or(&[]),&new_country_files,&mut ideology_files)?;
 if let Some(edit)=&advisor_category{let(path,bytes)=prepare_advisor_category(&source,edit)?;if ideology_files.insert(path,bytes).is_some(){return Err("Advisor category output collision".into());}}
 let mut character_files=prepare_character_drafts(&source,character_drafts.as_deref().unwrap_or(&[]),&new_country_files,&ideology_files,ideologies,ideology_type_extensions.as_deref().unwrap_or(&[]))?;
 prepare_original_character_edits(&source,original_character_drafts.as_deref().unwrap_or(&[]),&new_country_files,&ideology_files,&mut character_files)?;
 validate_new_state_country_refs(&source,new_country.as_deref().unwrap_or(&[]),&changes)?;
 let flags=crate::country_flags::prepare(&source,&country_flags)?;
 let mut countries=country_capital_files(&source,&changes,&country_changes)?;
 merge_country_politics(&source,&country_politics,ideologies,&mut countries)?;
 merge_country_references(&source,&country_references,&mut countries,character_drafts.as_deref().unwrap_or(&[]),&mut new_country_files)?;
 prepare_character_runtime_events(&source,character_drafts.as_deref().unwrap_or(&[]),&country_references,&new_country_files,ideologies,&mut character_files)?;
 for (path,body) in country_culture_files(&source,&country_cultures)?{if countries.insert(path,body).is_some(){return Err("Country source collision".into());}}
 if let Some(draft)=&country_color{countries.insert("common/countries/colors.txt".into(),country_color_file(&source,draft)?);}
 let environment=crate::environment::prepare_edits(&source,&environment_changes)?;
 let placements=if placement_changes.is_empty(){BTreeMap::new()}else{if new_province.is_some()||merged_province.is_some()||!pixel_changes.is_empty(){return Err("Placement requires original province geometry".into());}for c in &changes{if c.new_file||c.deleted||crate::vanilla_loader::export_state_membership(&c.original)?!=crate::vanilla_loader::export_state_membership(&c.modified)?{return Err("Placement requires original state membership".into());}}for c in &region_changes{if c.new_file||c.deleted||region_members(&c.original)?!=region_members(&c.modified)?{return Err("Placement requires original region membership".into());}}crate::placement_edit::prepare(&source,&placement_changes)?};
 let transport=if transport_changes.is_empty(){BTreeMap::new()}else{if new_province.is_some()||merged_province.is_some()||!pixel_changes.is_empty(){return Err("Transport editing requires original province geometry".into());}crate::transport_edit::prepare(&source,&transport_changes)?};
 let merge=if let Some(plan)=merged_province{
 if new_province.is_some()||!pixel_changes.is_empty(){return Err("Merge cannot coexist with creation or brush edits".into());}
 let prepared=crate::province_create::prepare_merge(&source,plan.source,plan.target,plan.state,plan.region)?;
 if prepared.plan!=plan{return Err("Stale merge plan".into());}Some(prepared)
 }else{None};
 let split=if let Some(plan)=new_province{
  if !pixel_changes.is_empty(){return Err("New province and brush edits cannot be combined yet".into());}
  let prepared=crate::province_create::prepare(&source,plan.source,plan.state,plan.region,&plan.rect)?;
  if prepared.plan.id!=plan.id||prepared.plan.rgb!=plan.rgb||prepared.plan.terrain!=plan.terrain||prepared.plan.continent!=plan.continent{return Err("Stale province split plan".into());}
  Some(prepared)
 }else{None};
 validate_membership(&changes,split.as_ref().map(|s|s.plan.id),merge.as_ref().map(|m|m.plan.source))?;
 if let Some(m)=&merge{
  let (_,members)=crate::vanilla_loader::export_membership(&m.region_file.1,"strategic_region")?;
  let region:HashSet<_>=members.into_iter().collect();
  for c in changes.iter().filter(|c|!c.deleted){
   if crate::province_create::numeric_ref(&c.modified,m.plan.source){return Err("Possible reference to removed province in modified state".into());}
   let (_,members)=crate::vanilla_loader::export_state_membership(&c.modified)?;
   if members.contains(&m.plan.target)&&members.iter().any(|id|!region.contains(id)){return Err("Merged province state crosses strategic region".into());}
  }
 }
 if let Some(s)=&split{
  let (_,members)=crate::vanilla_loader::export_membership(&s.region_file.1,"strategic_region")?;
  let region:HashSet<_>=members.into_iter().collect();
  let mut found=false;
  for c in changes.iter().filter(|c|!c.deleted){
   let (_,members)=crate::vanilla_loader::export_state_membership(&c.modified)?;
   if members.contains(&s.plan.id){if found||members.iter().any(|id|!region.contains(id)){return Err("New province state crosses strategic region".into());}found=true;}
  }
  if !found{return Err("New province state membership missing".into());}
 }
 if replace_all||changes.iter().any(|c|c.new_file){
  let mut effective=native_ids.clone();
  for c in &changes{if c.deleted{if !effective.remove(&c.state_id){return Err("Missing deleted state".into());}}else if c.new_file{effective.insert(c.state_id);}}
  let max=effective.iter().copied().max().unwrap_or(0);
  if max==0||effective.len()!=max as usize{return Err("State IDs must be consecutive from 1".into());}
 }
 let definitions=if let Some(m)=&merge{Some(patch_definitions(&m.csv,&definition_changes)?)}else if let Some(s)=&split{Some(patch_definitions(&s.csv,&definition_changes)?)}else if definition_changes.is_empty(){None}else{let p=fs::canonicalize(source.join("map/definition.csv")).map_err(|e|e.to_string())?;if !p.starts_with(&source)||!p.is_file(){return Err("Invalid definition source path".into());}let raw=fs::read_to_string(p).map_err(|e|e.to_string())?;Some(patch_definitions(&raw,&definition_changes)?)};
 let raster=if let Some(m)=&merge{Some(m.bmp.clone())}else if let Some(s)=&split{Some(s.bmp.clone())}else{crate::province_raster::export_bytes(&source,&pixel_changes)?};
 let mut localisation=localisation_files(&source,&changes)?;
 let mut regions=BTreeMap::new();if let Some(s)=&split{regions.insert(s.region_file.0.clone(),s.region_file.1.clone());}if let Some(m)=&merge{regions.insert(m.region_file.0.clone(),m.region_file.1.clone());}
 let replace_regions=region_files(&source,&region_changes,&mut regions,&mut localisation,&changes,split.as_ref().map(|s|s.plan.id),merge.as_ref().map(|m|m.plan.source))?;
 add_country_names(&source,&country_names,&mut localisation)?;
 add_ideology_loc(&source,ideology_loc_edits.as_deref().unwrap_or(&[]),&mut localisation)?;
 // Assemble the exact same file plan for read-only validation and publication.
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
 let slug=format!("hoi4_map_edit_{}_{stamp}",std::process::id());
 let mut files:Vec<(String,Vec<u8>)>=Vec::new();
 if replace_all{
  for c in &changes{let name=filename(&c.source)?;if c.deleted{if originals.remove(name).is_none(){return Err("Deleted state file missing".into());}}else if c.original!=c.modified{originals.insert(name.to_owned(),c.modified.as_bytes().to_vec());}}
  files.extend(originals.into_iter().map(|(name,bytes)|(format!("history/states/{name}"),bytes)));
 }else{for c in &changes{if c.original!=c.modified{files.push((format!("history/states/{}",filename(&c.source)?),c.modified.as_bytes().to_vec()));}}}
 if let Some(raw)=definitions{files.push(("map/definition.csv".into(),raw.into_bytes()));}
 if let Some(bytes)=raster{files.push(("map/provinces.bmp".into(),bytes));}
 let generic_files=integrated_gfx_files(&source,gfx_edits.as_deref().unwrap_or(&[]))?;
 let generated_sprites=generated_sprite_names(gfx_edits.as_deref().unwrap_or(&[]));let content_files=crate::content_edit::prepare_with_gfx(&source,content_edits.as_deref().unwrap_or(&[]),&generated_sprites)?;
 let shared_files=crate::shared_script_export::integrated_shared_files(&source,shared_script_edits.as_deref().unwrap_or(&[]))?;
 files.extend(shared_files.clone());files.extend(content_files.clone());files.extend(generic_files.clone());files.extend(ideology_files);files.extend(character_files);files.extend(new_country_files);files.extend(flags);files.extend(environment);
 for map in [countries,placements,transport,regions]{files.extend(map.into_iter().map(|(path,raw)|(path,raw.into_bytes())));}
 for (lang,body) in localisation{files.push((format!("localisation/{lang}/replace/{slug}_l_{lang}.yml"),body.into_bytes()));}
 let mut descriptor=format!("name=\"HOI4 Map Edit {stamp}\"\ntags={{\n\t\"Map\"\n}}\n");
 if replace_all{descriptor.push_str("replace_path=\"history/states\"\n");}
 if replace_regions{descriptor.push_str("replace_path=\"map/strategicregions\"\n");}
 let authored_content_keys=crate::content_edit::authored_loc_keys(content_edits.as_deref().unwrap_or(&[]))?;
 validate_content_package_conflicts(&files,&authored_content_keys,&generated_sprites)?;
 crate::export_package::validate_plan(&slug,&files)?;
 if validate_only{return Ok(String::new());}
 let dir=crate::vanilla_loader::output_dir(&root,&source,"exports")?;
 crate::export_package::publish(&dir,&slug,&descriptor,files,||{prepublish()?;if integrated_gfx_files(&source,gfx_edits.as_deref().unwrap_or(&[]))?!=generic_files{return Err("GFX source changed during export".into());}if crate::content_edit::prepare_with_gfx(&source,content_edits.as_deref().unwrap_or(&[]),&generated_sprites)?!=content_files{return Err("Content source changed during export".into());}if crate::shared_script_export::integrated_shared_files(&source,shared_script_edits.as_deref().unwrap_or(&[]))?!=shared_files{return Err("Shared script source changed during export".into());}Ok(())})

}
#[tauri::command]
pub async fn export_state_changes(changes:Vec<StateChange>,definition_changes:Option<Vec<DefinitionChange>>,pixel_changes:Option<Vec<crate::province_raster::PixelChange>>,new_province:Option<crate::province_create::SplitPlan>,merged_province:Option<crate::province_create::MergePlan>,region_changes:Option<Vec<RegionChange>>,transport_changes:Option<Vec<crate::transport_edit::TransportChange>>,environment_changes:Option<Vec<crate::environment::EnvironmentChange>>,placement_changes:Option<Vec<crate::placement_edit::PlacementChange>>,country_changes:Option<Vec<CountryCapitalChange>>,country_color:Option<CountryColorDraft>,country_names:Option<Vec<CountryNameEdit>>,country_cultures:Option<Vec<CountryCultureDraft>>,country_flags:Option<Vec<crate::country_flags::FlagSet>>,country_politics:Option<Vec<CountryPoliticsDraft>>,country_references:Option<Vec<CountryReferenceDraft>>,new_country:Option<Vec<NewCountryPlan>>,ideology_drafts:Option<Vec<IdeologyDraft>>,ideology_color_edits:Option<Vec<IdeologyColorEdit>>,ideology_loc_edits:Option<Vec<IdeologyLocEdit>>,ideology_type_extensions:Option<Vec<IdeologyTypeExtension>>,ideology_rule_edits:Option<Vec<IdeologyRuleEdit>>,ideology_modifier_edits:Option<Vec<IdeologyModifierEdit>>,ideology_icons:Option<Vec<IdeologyIconDraft>>,ideology_attribute_edits:Option<Vec<IdeologyAttributeEdit>>,ideology_faction_names:Option<Vec<FactionNameDraft>>,character_drafts:Option<Vec<CharacterDraft>>,country_trait_drafts:Option<Vec<CountryTraitDraft>>,unit_trait_drafts:Option<Vec<UnitTraitDraft>>,original_character_drafts:Option<Vec<OriginalCharacterDraft>>,advisor_category:Option<AdvisorCategoryEdit>,gfx_edits:Option<Vec<GenericGfxDraft>>,content_edits:Option<Vec<crate::content_edit::ContentDraft>>,shared_script_edits:Option<Vec<crate::shared_script_export::SharedScriptDraft>>)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(||{let (data,source)=crate::vanilla_loader::export_roots()?;export(&data,&source,false,||crate::vanilla_loader::verify_export_roots(&data,&source),changes,definition_changes.unwrap_or_default(),pixel_changes.unwrap_or_default(),new_province,merged_province,region_changes.unwrap_or_default(),transport_changes.unwrap_or_default(),environment_changes.unwrap_or_default(),placement_changes.unwrap_or_default(),country_changes.unwrap_or_default(),country_color,country_names.unwrap_or_default(),country_cultures.unwrap_or_default(),country_flags.unwrap_or_default(),country_politics.unwrap_or_default(),country_references.unwrap_or_default(),new_country,ideology_drafts,ideology_color_edits,ideology_loc_edits,ideology_type_extensions,ideology_rule_edits,ideology_modifier_edits,ideology_icons,ideology_attribute_edits,ideology_faction_names,character_drafts,country_trait_drafts,unit_trait_drafts,original_character_drafts,advisor_category,gfx_edits,content_edits,shared_script_edits)})
 .await.map_err(|e|format!("Export task failed: {e}"))?
}
#[cfg(test)]
mod tests{
 // Explicit local installation probe; excluded from ordinary CI and never writes game files.
 #[test]
 #[ignore = "requires explicitly configured local HOI4_GAME_ROOT"]
 fn installed_vanilla_audit_regression(){
  let root=fs::canonicalize(std::env::var_os("HOI4_GAME_ROOT").expect("Set HOI4_GAME_ROOT")).expect("Resolve game installation");
  assert!(root.join("map/definition.csv").is_file(),"Not a vanilla installation");
  let country=advisor_trait_catalog(&root).expect("Country traits must load");
  let units=unit_trait_catalog(&root,None).expect("Unit traits must load");
  let recruits=initial_reference_catalog(&root,"recruit_character").expect("Character identity catalog must load");
  let (_,icons,gfx_diagnostics)=original_icon_slots(&root).expect("GFX scan must isolate brace errors");
  println!("native: country traits={}, unit traits={}, characters={}, eligible ideology sprites={}, GFX diagnostics={}",country.len(),units.len(),recruits.len(),icons.len(),gfx_diagnostics.len());
  for diagnostic in &gfx_diagnostics{println!("GFX: {diagnostic}");}
  assert!(!country.is_empty()&&!units.is_empty()&&!recruits.is_empty(),"Empty required native catalog");
  // Strict native focus and idea authoring validation can still reject malformed sources.
  // Report these separately instead of claiming successful authoring or changing their gates.
  let focus=focus_definition_ids(&root);let ideas=initial_reference_catalog(&root,"add_ideas");
  println!("native strict focus: {}",match &focus{Ok(ids)=>format!("{} unique IDs",ids.len()),Err(e)=>format!("BLOCKED: {e}")});
  println!("native strict ideas: {}",match &ideas{Ok(ids)=>format!("{} unique IDs",ids.len()),Err(e)=>format!("BLOCKED: {e}")});
  if std::env::var("HOI4_AUDIT_BASELINE").as_deref()==Ok("1"){
   assert!(country.contains("AST_standard-bearer"),"Audited hyphen identity missing");
   assert!(recruits.contains("JAP_keisuke_okada"),"Audited character missing");
   assert!(units.len()>=190,"Unexpected loss of audited military trait references");
   assert!(!icons.is_empty(),"No eligible ideology sprites recovered");
   assert!(gfx_diagnostics.iter().all(|d|d.starts_with("interface/powerbalanceview.gfx: ")),"Unexpected GFX diagnostics");
  }
  assert!(focus.is_ok()&&ideas.is_ok(),"Native authoring remains blocked; see probe output (not full acceptance)");
 }

 use super::*;
 #[test]fn capital_span_ignores_dates_and_preserves_bytes(){
  let raw="\u{feff}# comment\r\ncapital = 1 # keep\r\n2000.1.1={capital=3}";
  let (a,b)=country_scalar_span(raw,"capital").unwrap().unwrap();assert_eq!(&raw[a..b],"1");
  assert!(country_scalar_span("capital=1 capital=2","capital").is_err());
  assert!(country_scalar_span("capital={1}","capital").is_err());
  assert!(country_scalar_span("capital=1 if={","capital").is_err());
 }
 #[test]fn country_capital_native_export_checks_original_and_other_bytes(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-country-export-{}-{stamp}",std::process::id()));
  let game=root.join("game");let data=root.join("app");fs::create_dir_all(&data).unwrap();
  for d in ["history/states","history/countries","common/country_tags","common/countries"]{fs::create_dir_all(game.join(d)).unwrap();}
  fs::write(game.join("history/states/1.txt"),"state={id=1 provinces={10}}").unwrap();
  fs::write(game.join("history/states/2.txt"),"state={id=2 provinces={20}}").unwrap();
  fs::write(game.join("common/country_tags/00.txt"),"AAA=\"countries/Shared.txt\"\nBBB=\"countries/Shared.txt\"").unwrap();
  fs::write(game.join("common/countries/Shared.txt"),"graphical_culture=test").unwrap();
  let raw="capital=1 # keep\n2000.1.1={capital=1}";
  let file=game.join("history/countries/AAA.txt");fs::write(&file,raw).unwrap();
  let edit=|original:&str,modified:&str,state|CountryCapitalChange{tag:"AAA".into(),path:"history/countries/AAA.txt".into(),original:original.into(),modified:modified.into(),state};
  let source=fs::canonicalize(&game).unwrap();
  assert!(country_capital_files(&source,&[],&[edit("stale","capital=2",2)]).is_err());
  assert!(country_capital_files(&source,&[],&[edit(raw,"capital=2",2)]).is_err());
  assert!(country_capital_files(&source,&[],&[edit(raw,"capital=3 # keep\n2000.1.1={capital=1}",3)]).is_err());
  let modified="capital=2 # keep\n2000.1.1={capital=1}";
  let package=PathBuf::from(export(&data,&game,false,||Ok(()),vec![],vec![],vec![],None,None,vec![],vec![],vec![],vec![],vec![edit(raw,modified,2)],None,vec![],vec![],vec![],vec![],vec![],None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None).unwrap());
  let slug=package.file_name().unwrap().to_str().unwrap();
  assert_eq!(fs::read_to_string(package.join(slug).join("history/countries/AAA.txt")).unwrap(),modified);
  assert_eq!(fs::read_to_string(&file).unwrap(),raw);
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn country_rgb_patch_preserves_comments_and_other_fields(){
  let raw="\u{feff}AAA={color=rgb { 1 # keep\r\n 2 003 } color_ui=rgb { 4 5 6 }}\r\nBBB={color=rgb {9 8 7}}";
  let e=CountryColorEdit{tag:"AAA".into(),field:"color".into(),value:"#ff0203".into()};
  assert_eq!(patch_country_rgb(raw,&e).unwrap(),raw.replace("1 #","255 #"));
  assert!(patch_country_rgb("AAA={color=hsv {0 1 1}}",&e).is_err());
  assert!(patch_country_rgb("AAA={color=rgb {1 2 3} color=rgb {4 5 6}}",&e).is_err());
  assert!(patch_country_rgb("AAA={color=rgb {1 2 3}} AAA={}",&e).is_err());
 }
 #[test]fn country_color_native_rebuild_rejects_stale_and_unrelated_bytes(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-color-{}-{stamp}",std::process::id()));
  fs::create_dir_all(root.join("common/countries")).unwrap();fs::create_dir_all(root.join("common/country_tags")).unwrap();
  fs::write(root.join("common/country_tags/tags.txt"),"AAA=\"countries/Shared.txt\"\nBBB=\"countries/Shared.txt\"").unwrap();
  fs::write(root.join("common/countries/Shared.txt"),"graphical_culture=example").unwrap();
  let raw="AAA={color=rgb {1 2 3}}\nBBB={color=rgb {4 5 6}}";let path=root.join("common/countries/colors.txt");fs::write(&path,raw).unwrap();
  let make=|original:&str,modified:&str|CountryColorDraft{original:original.into(),modified:modified.into(),edits:vec![CountryColorEdit{tag:"AAA".into(),field:"color".into(),value:"#ff0203".into()}]};
  let source=fs::canonicalize(&root).unwrap();let expected=raw.replace("1 2 3","255 2 3");
  assert_eq!(country_color_file(&source,&make(raw,&expected)).unwrap(),expected);
  assert!(country_color_file(&source,&make("stale",&expected)).is_err());
  assert!(country_color_file(&source,&make(raw,&expected.replace("4 5 6","7 8 9"))).is_err());
  assert_eq!(fs::read_to_string(path).unwrap(),raw);fs::remove_dir_all(root).unwrap();
 }
 #[test]fn export_output_paths_reject_windows_collisions(){
  assert!(validate_output_paths(&["gfx/Flags/AAA.tga".into(),"gfx/flags/aaa.TGA".into()]).is_err());
  assert!(validate_output_paths(&["map/file".into(),"map/file/child.txt".into()]).is_err());
  assert!(validate_output_paths(&["map/file/child.txt".into(),"map/file".into()]).is_err());
  assert!(validate_output_paths(&["map/../outside".into()]).is_err());
  assert!(validate_output_paths(&["map/definition.csv".into(),"map/provinces.bmp".into()]).is_ok());
 }
 #[test]fn country_loc_plain_values_and_duplicates(){
  let raw="\u{feff}l_english:\r\n AAA: \"Example\" # keep\r\n AAA_DEF:0 \"the Example\"\r\n";
  assert_eq!(country_loc_value(raw,"english","AAA").unwrap(),Some("Example"));
  assert_eq!(country_loc_value(raw,"english","AAA_DEF").unwrap(),Some("the Example"));
  assert!(country_loc_value("l_english:\n AAA: \"$OTHER$\"","english","AAA").is_err());
  assert!(country_loc_value("l_english:\n AAA: \"One\"\n AAA: \"Two\"","english","AAA").is_err());
  assert!(country_name_path("localisation/english/replace/TNO_countries_l_english.yml","english"));
  assert!(!country_name_path("localisation/english/../countries_l_english.yml","english"));
 }
 #[test]fn country_name_output_requires_unique_current_source(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-name-{}-{stamp}",std::process::id()));
  fs::create_dir_all(root.join("common/country_tags")).unwrap();fs::create_dir_all(root.join("localisation/english")).unwrap();
  fs::write(root.join("common/country_tags/tags.txt"),"AAA=\"countries/Example.txt\"").unwrap();
  let path="localisation/english/countries_l_english.yml";let raw="\u{feff}l_english:\n AAA: \"Example\"\n";fs::write(root.join(path),raw).unwrap();
  let make=|original:&str|CountryNameEdit{tag:"AAA".into(),language:"english".into(),path:path.into(),key:"AAA".into(),original:original.into(),value:"New name".into()};
  let source=fs::canonicalize(&root).unwrap();let mut output=BTreeMap::new();
  add_country_names(&source,&[make("Example")],&mut output).unwrap();assert_eq!(output["english"],"\u{feff}l_english:\n AAA:0 \"New name\"\n");
  assert!(add_country_names(&source,&[make("Stale")],&mut BTreeMap::new()).is_err());
  fs::write(root.join("localisation/english/custom_countries_l_english.yml"),raw).unwrap();
  assert!(add_country_names(&source,&[make("Example")],&mut BTreeMap::new()).is_err());
  assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);fs::remove_dir_all(root).unwrap();
 }
 #[test]fn culture_native_output_requires_exclusive_definition_and_observed_value(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-culture-{}-{stamp}",std::process::id()));
  fs::create_dir_all(root.join("common/country_tags")).unwrap();fs::create_dir_all(root.join("common/countries")).unwrap();
  let tag_path=root.join("common/country_tags/tags.txt");
  fs::write(&tag_path,"AAA=\"countries/Example.txt\"\nBBB=\"countries/Other.txt\"").unwrap();
  let path="common/countries/Example.txt";let raw="\u{feff}# keep\r\ngraphical_culture = alpha # original\r\ngraphical_culture_2d = beta\r\n";fs::write(root.join(path),raw).unwrap();
  fs::write(root.join("common/countries/Other.txt"),"graphical_culture = custom_3d\ngraphical_culture_2d = custom_2d").unwrap();
  let make=|original:&str,modified:&str,value:&str|CountryCultureDraft{tag:"AAA".into(),path:path.into(),original:original.into(),modified:modified.into(),changes:vec![CountryCultureChange{field:"graphical_culture".into(),value:value.into()}]};
  let source=fs::canonicalize(&root).unwrap();let modified=raw.replace("alpha","custom_3d");
  assert_eq!(country_culture_files(&source,&[make(raw,&modified,"custom_3d")]).unwrap()[path],modified);
  assert!(country_culture_files(&source,&[make("stale",&modified,"custom_3d")]).is_err());
  assert!(country_culture_files(&source,&[make(raw,&modified.replace("beta","other"),"custom_3d")]).is_err());
  assert!(country_culture_files(&source,&[make(raw,&raw.replace("alpha","custom_2d"),"custom_2d")]).is_err());
  fs::write(&tag_path,"AAA=\"countries/Example.txt\"\nBBB=\"countries/Example.txt\"").unwrap();
  assert!(country_culture_files(&source,&[make(raw,&modified,"custom_3d")]).is_err());
  assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);fs::remove_dir_all(root).unwrap();
 }
 #[test]fn political_spans_preserve_dates_and_compose_capital(){
  let raw="\u{feff}capital=1\r\nset_politics={ruling_party=custom elections_allowed=no}\r\nset_stability=0.5 # keep\r\n1939.1.1={set_stability=1}";
  let ideologies=HashSet::from(["custom".to_owned(),"other".to_owned()]);
  let changes=vec![CountryPoliticsChange{date:None,field:"ruling_party".into(),value:"other".into()},CountryPoliticsChange{date:None,field:"set_stability".into(),value:"0.75".into()}];
  let expected=raw.replace("ruling_party=custom","ruling_party=other").replace("0.5 #","0.75 #");
  assert_eq!(patch_country_politics(raw,&changes,&ideologies).unwrap(),expected);
  assert_eq!(patch_country_politics(&raw.replace("capital=1","capital=2"),&changes,&ideologies).unwrap(),expected.replace("capital=1","capital=2"));
  assert!(patch_country_politics(&format!("{raw}\nset_stability=0.2"),&changes,&ideologies).is_err());
  assert!(patch_country_politics(raw,&[CountryPoliticsChange{date:None,field:"set_stability".into(),value:"1.5".into()}],&ideologies).is_err());
 }
 #[test]fn append_popularity_preserves_original_spans_and_date_scopes(){
  let ideologies=HashSet::from(["custom".to_owned(),"other".to_owned(),"new_group".to_owned(),"fourth".to_owned()]);
  let raw="\u{feff}set_popularities={custom=40 # keep\r\n other=60}\r\n1939.1.1={set_popularities={custom=100}}\r\n";
  let expected=raw.replace("custom=40 #","custom=25 #").replace("other=60}","other=50\r\n\tnew_group = 25\r\n\tfourth = 0\r\n}");
  assert_eq!(patch_country_popularity(raw,"custom=25,other=50,new_group=25,fourth=0",&ideologies).unwrap(),expected);
  assert!(patch_country_popularity(raw,"custom=75,new_group=25",&ideologies).is_err());
  assert!(patch_country_popularity(raw,"custom=25,other=50,new_type=25",&ideologies).is_err());
  assert!(patch_country_popularity(raw,"custom=25,other=50,new_group=24",&ideologies).is_err());
  let dated=CountryPoliticsChange{date:Some("1939.1.1".into()),field:"set_popularities".into(),value:"custom=70,new_group=30".into()};
  assert_eq!(patch_country_politics(raw,&[dated],&ideologies).unwrap(),raw.replace("custom=100}","custom=70\n\tnew_group = 30\n}"));
 }
 #[test]fn popularity_and_election_dates_preserve_native_source(){
  let raw="\u{feff}set_politics={last_election=\"1933.3.5\"}\r\nset_popularities={custom=27.5 # keep\r\n other=72.5 third=0}\r\n1939.1.1={set_popularities={custom=100}}\r\n";
  let ideologies=HashSet::from(["custom".to_owned(),"other".to_owned(),"third".to_owned()]);
  assert_eq!(popularity_units(".0001"),Some(1));assert_eq!(popularity_units("100.0001"),None);
  assert!(popularity_values("custom=33.3333,other=33.3333,third=33.3334",&ideologies).is_ok());
  assert!(popularity_values("custom=33.3333,other=33.3333,third=33.3333",&ideologies).is_err());
  assert!(election_date_valid("\"2000.2.29\""));assert!(!election_date_valid("1900.2.29"));assert!(!election_date_valid("\"1933.3.5"));
  let edits=vec![CountryPoliticsChange{date:None,field:"set_popularities".into(),value:"custom=40,other=60,third=0".into()},CountryPoliticsChange{date:None,field:"last_election".into(),value:"\"1936.1.1\"".into()}];
  assert_eq!(patch_country_politics(raw,&edits,&ideologies).unwrap(),raw.replace("27.5 #","40 #").replace("72.5","60").replace("1933.3.5","1936.1.1"));
  assert!(patch_country_popularity(raw,"other=50,custom=50,third=0",&ideologies).is_err());
  assert!(patch_country_popularity(raw,"custom=100",&ideologies).is_err());
 }
 #[test]fn initial_history_scalars_preserve_other_effects(){
  let raw="\u{feff}capital=1\r\nset_research_slots=4 # keep\r\nset_convoys=200\r\nadd_political_power=30\r\narmy_experience=2.5\r\n1939.1.1={set_research_slots=5}\r\n";
  let ideologies=HashSet::new();
  let changes=vec![CountryPoliticsChange{date:None,field:"set_research_slots".into(),value:"6".into()},CountryPoliticsChange{date:None,field:"add_political_power".into(),value:"-10".into()},CountryPoliticsChange{date:None,field:"army_experience".into(),value:"3.75".into()}];
  assert_eq!(patch_country_politics(raw,&changes,&ideologies).unwrap(),raw.replace("slots=4","slots=6").replace("power=30","power=-10").replace("experience=2.5","experience=3.75"));
  assert!(valid_initial_history("add_manpower","-2147483647"));assert!(!valid_initial_history("add_manpower","2147483648"));assert!(!valid_initial_history("set_convoys","-1"));assert!(!valid_initial_history("set_research_slots","2.5"));assert!(!valid_initial_history("set_political_power","var:x"));
  assert!(patch_country_politics(&format!("{raw}\nset_research_slots=3"),&changes,&ideologies).is_err());
 }
 #[test]fn integrated_generated_country_character_runtime(){
  let root=std::env::temp_dir().join(format!("hoi4-character-runtime-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  for p in ["common/characters","common/country_tags","common/ideologies","common/country_leader","common/unit_leader","common/ideas","common/idea_tags","common/scientist_traits","common/special_projects/specialization","common/national_focus","history/countries","localisation/english","events"]{fs::create_dir_all(root.join(p)).unwrap();}
  fs::write(root.join("common/characters/base.txt"),"characters={BBB_old={name=BBB_old}}").unwrap();
  fs::write(root.join("common/country_tags/base.txt"),"BBB = \"countries/BBB.txt\"").unwrap();
  let source_history="capital=2\nset_politics={ruling_party=neutrality}\n";
  fs::write(root.join("history/countries/BBB.txt"),source_history).unwrap();
  fs::write(root.join("common/ideologies/base.txt"),"ideologies={neutrality={types={test_neutral={}}}}").unwrap();
  fs::write(root.join("common/country_leader/base.txt"),"leader_traits={base_trait={}}").unwrap();
  fs::write(root.join("common/idea_tags/base.txt"),"idea_categories={government={character_slot=political_advisor ledger=civilian}}").unwrap();
  fs::write(root.join("common/unit_leader/base.txt"),"leader_traits={base_unit={type=land}}").unwrap();
  fs::write(root.join("common/scientist_traits/base.txt"),"scientist_trait_editor_test={}").unwrap();
  fs::write(root.join("common/special_projects/specialization/base.txt"),"specialization_editor_test={}").unwrap();
  let focus_raw="focus_tree={id=editor_tree focus={id=AAA_unlock prerequisite={focus=AAA_other}} shared_focus=AAA_shared} shared_focus={id=AAA_shared} joint_focus={id=AAA_joint}";
  fs::write(root.join("common/national_focus/base.txt"),focus_raw).unwrap();
  let root=fs::canonicalize(root).unwrap();
  assert_eq!(focus_definition_ids(&root).unwrap(),HashSet::from(["AAA_unlock".to_owned(),"AAA_shared".to_owned(),"AAA_joint".to_owned()]));
  let character=CharacterDraft{id:"AAA_new".into(),name:"New Person".into(),leaders:vec![CountryLeaderDraft{ideology:"test_neutral".into(),expire:None,traits:vec!["test_country_trait".into()]}],military:Some(MilitaryDraft::Corps{skill:3,attack_skill:2,defense_skill:2,planning_skill:2,logistics_skill:2,traits:vec!["test_unit_trait".into()],visible:Some(vec!["has_completed_focus AAA_unlock".into()])}),advisors:vec![AdvisorDraft{slot:"political_advisor".into(),ledger:None,cost:Some(100),can_be_fired:Some(true),traits:vec!["test_country_trait".into()],rules:Some(AdvisorRules{allowed:Some(true),visible:vec![],available:vec!["any: has_completed_focus AAA_shared | has_country_flag unlocked".into()],ai_factor:Some("1.500".into()),on_add:Some(vec!["set_country_flag hired".into()]),on_remove:Some(vec!["clr_country_flag hired".into()])})}],runtime:Some(CharacterRuntime{kind:"transfer".into(),from:"AAA".into(),target:"BBB".into(),size:None}),portraits:vec![],scientist:Some(ScientistDraft{skills:vec![ScientistSkill{specialization:"specialization_editor_test".into(),level:2}],traits:vec!["scientist_trait_editor_test".into()],visible:Some(vec!["not_completed_focus AAA_joint".into()])})};
  let drafts=vec![character];let path="history/countries/AAA - Editor.txt";
  let original="capital=1\nset_politics={ruling_party=neutrality}\n";
  let mut generated=BTreeMap::from([(path.into(),original.as_bytes().to_vec()),("common/country_tags/zz_editor_AAA.txt".into(),b"AAA = \"countries/Editor_AAA.txt\"".to_vec())]);
  let trait_files=BTreeMap::from([("common/country_leader/zz_editor_country_traits.txt".into(),b"leader_traits={test_country_trait={random=no}}".to_vec()),("common/unit_leader/zz_editor_unit_traits.txt".into(),b"leader_traits={test_unit_trait={type=land trait_type=personality_trait}}".to_vec())]);
  let mut output=prepare_character_drafts(&root,&drafts,&generated,&trait_files,&[],&[]).unwrap();
  let definitions=String::from_utf8_lossy(&output["common/characters/zz_editor_independent_characters.txt"]);
  for expected in ["country_leader = {","ideology = test_neutral","corps_commander = {","traits = { test_unit_trait }","advisor = {","traits = { test_country_trait }","scientist = {","specialization_editor_test = 2","has_completed_focus = AAA_unlock","OR = { has_completed_focus = AAA_shared has_country_flag = unlocked }","owner = { set_country_flag = hired }","owner = { clr_country_flag = hired }","NOT = { has_completed_focus = AAA_joint }"]{assert!(definitions.contains(expected));}
  assert!(String::from_utf8_lossy(&output["localisation/english/editor_independent_characters_l_english.yml"]).contains("EDITOR_ADV_AAA_new_political_advisor"));
  assert!(prepare_character_drafts(&root,&drafts,&generated,&BTreeMap::new(),&[],&[]).is_err());
  fs::write(root.join("common/national_focus/dup.txt"),"shared_focus={id=aaa_unlock}").unwrap();assert!(prepare_character_drafts(&root,&drafts,&generated,&trait_files,&[],&[]).is_err());fs::remove_file(root.join("common/national_focus/dup.txt")).unwrap();assert_eq!(fs::read_to_string(root.join("common/national_focus/base.txt")).unwrap(),focus_raw);
  let changes=vec![CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_new".into(),enabled:true}];
  let modified=patch_country_references(original,&changes).unwrap();
  let refs=vec![CountryReferenceDraft{tag:"AAA".into(),path:path.into(),original:original.into(),modified:modified.clone(),changes}];
  let mut existing=BTreeMap::new();merge_country_references(&root,&refs,&mut existing,&drafts,&mut generated).unwrap();
  assert_eq!(generated[path],modified.as_bytes());assert!(existing.is_empty());assert!(modified.find("recruit_character").unwrap()<modified.find("set_politics").unwrap());
  assert!(prepare_character_runtime_events(&root,&drafts,&[],&generated,&[],&mut output).is_err());
  prepare_character_runtime_events(&root,&drafts,&refs,&generated,&[],&mut output).unwrap();
  let event_path="events/zz_editor_char_aaa_new.txt";
  assert!(String::from_utf8_lossy(&output[event_path]).contains("target_country = BBB character = AAA_new"));
  assert_eq!(fs::read_to_string(root.join("history/countries/BBB.txt")).unwrap(),source_history);
  fs::write(root.join("events/collision.txt"),"add_namespace = editor_char_aaa_new").unwrap();
  assert!(prepare_character_runtime_events(&root,&drafts,&refs,&generated,&[],&mut BTreeMap::new()).is_err());
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn direct_recruitment_rejects_case_variants(){
  assert!(direct_recruits("recruit_character=AAA_new recruit_character=aaa_NEW").is_err());
  let changes=[CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_new".into(),enabled:true}];
  assert!(patch_country_references("recruit_character=aaa_NEW",&changes).is_err());
 }
 #[test]fn character_runtime_scope_and_validation(){
  let mut r=CharacterRuntime{kind:"transfer".into(),from:"AAA".into(),target:"BBB".into(),size:None};
  let(ns,text)=character_runtime_event("AAA_new",&r).unwrap();assert_eq!(ns,"editor_char_aaa_new");assert!(text.contains("set_nationality = { target_country = BBB character = AAA_new }"));
  r.kind="recipient".into();r.target.clear();assert!(character_runtime_event("AAA_new",&r).unwrap().1.contains("target_country = ROOT"));
  r.kind="civil_war".into();r.target="neutrality".into();r.size=Some(5);assert!(character_runtime_event("AAA_new",&r).unwrap().1.contains("size = 0.05 keep_all_characters = yes PREV = { AAA_new = { set_nationality = PREV.PREV } }"));
  r.size=Some(100);assert!(character_runtime_event("AAA_new",&r).is_err());
  r.size=Some(5);r.from="D01".into();assert!(character_runtime_event("AAA_new",&r).is_err());
 }
 #[test]fn initial_recruitment_precedes_direct_politics(){
  let raw="\u{feff}capital=1\r\nif={set_politics={}}\r\nrecruit_character=AAA_old\r\nset_politics={ruling_party=neutrality}\r\n# keep\r\n";
  let changes=vec![CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_new".into(),enabled:true}];
  let expected=raw.replace("\r\nset_politics={ruling_party","\r\n\r\nrecruit_character = AAA_new\r\nset_politics={ruling_party");
  assert_eq!(patch_country_references(raw,&changes).unwrap(),expected);
  assert!(patch_country_references("set_politics=no",&changes).is_err());
  assert!(patch_country_references("set_politics={} set_politics={}",&changes).is_err());
 }
 #[test]fn unicode_recruitment_source_is_preserved_and_collisions_rejected(){
  let raw="\u{feff}recruit_character = SYN_élise # keep\r\nset_politics = {}\r\n";
  let edits=vec![CountryReferenceChange{kind:"recruit_character".into(),key:"SYN_new".into(),enabled:true}];
  let expected=raw.replace("set_politics","\r\nrecruit_character = SYN_new\r\nset_politics");
  assert_eq!(patch_country_references(raw,&edits).unwrap(),expected);
  assert!(direct_recruits(raw).unwrap().contains_key("SYN_élise"));
  assert!(direct_recruits("recruit_character = SYN_élise recruit_character = SYN_ÉLISE").is_err());
  assert!(patch_country_references(raw,&[CountryReferenceChange{kind:"recruit_character".into(),key:"SYN_élise".into(),enabled:false}]).is_err());
  assert!(patch_country_references("recruit_character = SYN_K",&[CountryReferenceChange{kind:"recruit_character".into(),key:"SYN_K".into(),enabled:true}]).is_err());
  let root="SYN_élise = {} SYN_old = {}";assert_eq!(reference_children_matching(root,character_source_symbol).unwrap().len(),2);
 }
 #[test]fn initial_reference_spans_preserve_other_history(){
  let raw="\u{feff}capital=1\r\nset_technology={ old=1 # keep\r\n unknown=1 }\r\nadd_ideas={ law spirit }\r\nif={limit={always=yes} set_technology={ conditional=1 }}\r\n";
  let changes=vec![CountryReferenceChange{kind:"set_technology".into(),key:"new".into(),enabled:true},CountryReferenceChange{kind:"add_ideas".into(),key:"spirit".into(),enabled:false}];
  let expected=raw.replace("unknown=1 }","unknown=1 \r\n\tnew = 1\r\n}").replace("law spirit","law ");
  assert_eq!(patch_country_references(raw,&changes).unwrap(),expected);
  assert_eq!(patch_country_references(&raw.replace("capital=1","capital=2"),&changes).unwrap(),expected.replace("capital=1","capital=2"));
  assert!(patch_country_references(&format!("{raw}set_technology={{new=1}}"),&changes).is_err());
  assert!(patch_country_references("set_technology={old # keep\n=1}",&[CountryReferenceChange{kind:"set_technology".into(),key:"old".into(),enabled:false}]).is_err());
 }
 #[test]fn military_reference_spans_and_catalog(){
  let raw="\u{feff}capital=1\r\nset_naval_oob = \"AAA_navy\" # keep\r\nrecruit_character = AAA_a\r\nif={ recruit_character=AAA_b set_naval_oob=\"later\" }\r\n";
  let edits=vec![CountryReferenceChange{kind:"set_naval_oob".into(),key:"AAA_other".into(),enabled:true},CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_c".into(),enabled:true},CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_a".into(),enabled:false}];
  let expected=raw.replace("AAA_navy","AAA_other").replace("recruit_character = AAA_a","")+"\r\nrecruit_character = AAA_c\r\n";
  assert_eq!(patch_country_references(raw,&edits).unwrap(),expected);
  assert!(patch_country_references(&format!("{raw}recruit_character=AAA_a"),&edits).is_err());
  assert!(patch_country_references(raw,&[CountryReferenceChange{kind:"set_naval_oob".into(),key:"AAA_other".into(),enabled:false}]).is_err());
  assert!(patch_country_references("recruit_character # keep\n= AAA_a",&[CountryReferenceChange{kind:"recruit_character".into(),key:"AAA_a".into(),enabled:false}]).is_err());
 }
 #[test]fn dated_country_politics_preserve_scopes(){
  let raw="\u{feff}capital=1\r\nset_stability=0.5\r\n1939.01.01={ # keep\r\n set_stability=0.6 set_politics={ruling_party=custom}\r\n set_popularities={custom=60 other=40}\r\n if={set_stability=1}\r\n}\r\n1940.1.1={set_stability=0.7}\r\n";
  let ideologies=HashSet::from(["custom".to_owned(),"other".to_owned()]);
  let changes=vec![CountryPoliticsChange{date:Some("1939.1.1".into()),field:"set_stability".into(),value:"0.8".into()},CountryPoliticsChange{date:Some("1939.1.1".into()),field:"ruling_party".into(),value:"other".into()},CountryPoliticsChange{date:Some("1939.1.1".into()),field:"set_popularities".into(),value:"custom=27.5,other=72.5".into()},CountryPoliticsChange{date:None,field:"set_stability".into(),value:"0.4".into()}];
  let expected=raw.replace("0.6","0.8").replace("ruling_party=custom","ruling_party=other").replace("custom=60 other=40","custom=27.5 other=72.5").replace("0.5","0.4");
  assert_eq!(patch_country_politics(raw,&changes,&ideologies).unwrap(),expected);
  assert!(patch_country_politics(&format!("{raw}1939.1.1={{set_stability=0.1}}"),&changes,&ideologies).is_err());
  assert!(country_date_scope(raw,"1939.01.01").is_err());assert!(country_date_scope(raw,"1939.2.30").is_err());
 }
 #[test]fn new_country_state_and_flags_are_native(){
  let raw="\u{feff}state={id=12 provinces={1 2} history={owner=AAA # keep\r\n controller=AAA add_core_of=AAA 1939.1.1={owner=BBB}}}";
  let next=new_country_state(raw,12,"AAA","XYZ",true,true,false).unwrap();
  assert!(next.contains("owner=XYZ # keep"));assert!(next.contains("controller=XYZ"));assert!(next.contains("add_core_of = XYZ"));assert!(next.contains("add_core_of=AAA"));assert!(next.contains("1939.1.1={owner=BBB}"));
  assert!(new_country_state(&raw.replace("controller=AAA","controller=BBB"),12,"AAA","XYZ",true,true,false).is_err());assert!(new_country_state(raw,13,"AAA","XYZ",true,true,false).is_err());
  let core_only=new_country_state(raw,12,"AAA","XYZ",false,true,true).unwrap();assert!(core_only.contains("owner=AAA # keep"));assert!(core_only.contains("controller=AAA"));assert!(core_only.contains("add_core_of = XYZ"));assert!(core_only.contains("add_claim_by = XYZ"));
  let no_core=new_country_state(raw,12,"AAA","XYZ",true,false,false).unwrap();assert!(no_core.contains("owner=XYZ"));assert!(!no_core.contains("add_core_of = XYZ"));
  let flag=new_country_flag(82,52,[1,2,3]);assert_eq!(flag.len(),18+82*52*4);assert_eq!(&flag[18..22],&[3,2,1,255]);
 }
 #[test]fn national_icon_requires_registered_country_and_ideology(){
  let root=std::env::temp_dir().join(format!("hoi4-national-icon-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  for p in ["interface","common/ideologies","common/country_tags","common/countries"]{fs::create_dir_all(root.join(p)).unwrap();}
  fs::write(root.join("common/ideologies/base.txt"),"ideologies={custom={types={other={}}}}").unwrap();fs::write(root.join("common/country_tags/base.txt"),"AAA=\"countries/A.txt\"").unwrap();fs::write(root.join("common/countries/A.txt"),"").unwrap();let root=fs::canonicalize(root).unwrap();
  let mut bytes=vec![0;18+64*64*4];bytes[2]=2;bytes[12]=64;bytes[14]=64;bytes[16]=32;bytes[17]=8;
  let mut icon=IdeologyIconDraft{domain:"ideology".into(),id:"custom".into(),bytes,binding:None,tag:Some("AAA".into())};
  let mut files=BTreeMap::new();prepare_ideology_icons(&root,std::slice::from_ref(&icon),&[],&[],&[],&mut files).unwrap();assert!(String::from_utf8_lossy(&files["interface/zz_editor_ideology_icons.gfx"]).contains("GFX_ideology_AAA_custom_group"));
  icon.tag=Some("BBB".into());assert!(prepare_ideology_icons(&root,&[icon],&[],&[],&[],&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn original_icon_retargets_only_selected_sprite(){
  let root=std::env::temp_dir().join(format!("hoi4-original-icon-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("interface")).unwrap();fs::create_dir_all(root.join("common/ideologies")).unwrap();fs::create_dir_all(root.join("gfx/interface/ideologies")).unwrap();
  fs::write(root.join("common/ideologies/base.txt"),"ideologies={custom={types={other={}}}}").unwrap();
  let texture="gfx/interface/ideologies/shared.dds";fs::write(root.join(texture),b"synthetic texture").unwrap();
  let raw=format!("\u{feff}spriteTypes = {{\r\n spriteType = {{ name = \"GFX_ideology_custom_group\" # keep\r\n texturefile = \"{texture}\" }}\r\n spriteType = {{ name = \"GFX_ideology_other\" texturefile = \"{texture}\" }}\r\n}}");
  fs::write(root.join("interface/base.gfx"),&raw).unwrap();let root=fs::canonicalize(root).unwrap();
  let (_,slots,diagnostics)=original_icon_slots(&root).unwrap();assert_eq!(slots.len(),2);assert!(diagnostics.is_empty());let binding=slots["gfx_ideology_custom_group"].target.binding.clone();
  let mut bytes=vec![0;18+64*64*4];bytes[2]=2;bytes[12]=64;bytes[14]=64;bytes[16]=32;bytes[17]=8;
  let icon=IdeologyIconDraft{domain:"ideology".into(),id:"custom".into(),bytes,binding:Some(binding),tag:None};
  let mut files=BTreeMap::new();prepare_ideology_icons(&root,std::slice::from_ref(&icon),&[],&[],&[],&mut files).unwrap();assert_eq!(files.len(),2);
  assert_eq!(String::from_utf8_lossy(&files["interface/base.gfx"]),raw.replacen(texture,"gfx/interface/ideologies/editor_custom_group.tga",1));assert_eq!(fs::read_to_string(root.join("interface/base.gfx")).unwrap(),raw);
  // An unrelated brace-malformed GFX must not block a unique valid slot.
  let broken=root.join("interface/broken.gfx");fs::write(&broken,"spriteTypes = { spriteType = { name = \"GFX_unrelated\" }").unwrap();
  let (_,slots,diagnostics)=original_icon_slots(&root).unwrap();assert_eq!(slots.len(),2);assert_eq!(diagnostics.len(),1);assert!(diagnostics[0].contains("broken.gfx"));
  let mut out=BTreeMap::new();prepare_ideology_icons(&root,std::slice::from_ref(&icon),&[],&[],&[],&mut out).unwrap();assert!(!out.contains_key("interface/broken.gfx"));
  // A candidate mentioned in a malformed file still blocks an ambiguous edit.
  fs::write(&broken,"spriteTypes = { spriteType = { name = \"GFX_ideology_custom_group\" }").unwrap();
  let (_,slots,_)=original_icon_slots(&root).unwrap();assert!(!slots.contains_key("gfx_ideology_custom_group"));assert!(slots.contains_key("gfx_ideology_other"));
  assert!(prepare_ideology_icons(&root,std::slice::from_ref(&icon),&[],&[],&[],&mut BTreeMap::new()).is_err());
  fs::write(&broken,"spriteTypes = { name = \"unterminated").unwrap();assert!(original_icon_slots(&root).is_err());fs::remove_file(broken).unwrap();
  fs::write(root.join("interface/base.gfx"),format!("{raw}\r\n# changed")).unwrap();assert!(prepare_ideology_icons(&root,&[icon],&[],&[],&[],&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn ideology_icons_validate_target_texture_and_sprite_collision(){
  let root=std::env::temp_dir().join(format!("hoi4-ideology-icon-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("interface")).unwrap();let root=fs::canonicalize(root).unwrap();
  let d=IdeologyDraft{id:"custom_group".into(),name:"Custom".into(),description:"Description".into(),color:"#123456".into(),rules:vec![],modifiers:vec![],attributes:vec![],types:vec![IdeologyTypeDraft{id:"custom_type".into(),name:"Type".into(),description:"Description".into()}]};
  let mut bytes=vec![0;18+64*64*4];bytes[2]=2;bytes[12]=64;bytes[14]=64;bytes[16]=32;bytes[17]=8;
  let mut icon=IdeologyIconDraft{domain:"ideology".into(),id:"custom_group".into(),bytes,binding:None,tag:None};
  let mut files=BTreeMap::new();prepare_ideology_icons(&root,std::slice::from_ref(&icon),std::slice::from_ref(&d),&[],&[],&mut files).unwrap();assert_eq!(files.len(),2);assert!(String::from_utf8_lossy(&files["interface/zz_editor_ideology_icons.gfx"]).contains("GFX_ideology_custom_group_group"));
  fs::write(root.join("interface/base.gfx"),"spriteTypes={spriteType={name=\"GFX_ideology_custom_group_group\"}}").unwrap();assert!(prepare_ideology_icons(&root,std::slice::from_ref(&icon),std::slice::from_ref(&d),&[],&[],&mut BTreeMap::new()).is_err());
  icon.domain="ideology_type".into();icon.id="custom_type".into();icon.bytes.pop();assert!(prepare_ideology_icons(&root,&[icon],&[d],&[],&[],&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }





 #[test]fn unit_trait_icon_native_output_and_collision(){
  let root=std::env::temp_dir().join(format!("hoi4-unit-icon-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("interface")).unwrap();let root=fs::canonicalize(root).unwrap();
  let mut bytes=vec![0;18+64*64*4];bytes[2]=2;bytes[12]=64;bytes[14]=64;bytes[16]=32;bytes[17]=8;
  let mut d=UnitTraitDraft{id:"custom_icon".into(),name:"Name".into(),description:"Desc".into(),types:vec!["land".into()],skills:vec![],factors:vec![],modifiers:vec![],unlock:None,growth:None,icon:Some(bytes.clone())};let empty=BTreeMap::new();let mut out=BTreeMap::new();
  prepare_unit_trait_icons(&root,std::slice::from_ref(&d),&empty,&mut out).unwrap();
  assert_eq!(out["gfx/interface/traits/editor_custom_icon.tga"],bytes);
  assert!(String::from_utf8_lossy(&out["interface/zz_editor_unit_trait_icons.gfx"]).contains("GFX_trait_custom_icon"));
  fs::write(root.join("interface/base.gfx"),"spriteTypes = { spriteType = { name = \"GFX_TRAIT_CUSTOM_ICON\" } }").unwrap();
  assert!(prepare_unit_trait_icons(&root,std::slice::from_ref(&d),&empty,&mut BTreeMap::new()).is_err());d.icon=Some(vec![0]);assert!(prepare_unit_trait_icons(&root,&[d],&empty,&mut BTreeMap::new()).is_err());
  fs::remove_dir_all(root).unwrap();
 }

 #[test]fn unit_growth_native_scopes_and_refs(){
  let original=BTreeMap::from([("old".into(),vec!["land".into()])]);
  let mut d=UnitTraitDraft{id:"new_growth".into(),name:"New".into(),description:"Desc".into(),types:vec!["land".into()],skills:vec![],factors:vec![],modifiers:vec![],unlock:None,growth:Some(UnitGrowth{allowed_traits:vec!["old".into()],prerequisite_traits:vec![],combat_xp:Some("desert".into()),min_units_exclusive:Some(23),xp_factors:vec![UnitXpFactor{id:"old".into(),value:"0.5".into()}],commander_weight:Some("2".into())}),icon:None};
  validate_unit_growth(&original,std::slice::from_ref(&d)).unwrap();
  let raw=unit_growth_text(&d);assert!(raw.contains("has_trait = old"));assert!(raw.contains("is_fighting_in_terrain = desert"));assert!(raw.contains("num_units > 23"));assert!(raw.contains("old = 0.5"));
  d.types=vec!["navy".into()];assert!(validate_unit_growth(&original,&[d]).is_err());
 }

 #[test]fn unit_unlock_graph_and_exclusions(){
  let build=|id:&str,parents:Vec<UnitParentGroup>,exclusive:Vec<String>|UnitTraitDraft{id:id.into(),name:"Name".into(),description:"Desc".into(),types:vec!["land".into()],skills:vec![],factors:vec![],modifiers:vec![],unlock:Some(UnitUnlock{cost:1000,row:1,column:None,parents,exclusive}),growth:None,icon:None};
  let group=|id:&str|UnitParentGroup{traits:vec![id.into()],needed:1};
  let originals=BTreeMap::from([("old".into(),vec!["land".into()])]);
  let mut rows=vec![build("new_a",vec![group("old")],vec!["new_b".into()]),build("new_b",vec![],vec![])];
  validate_unit_unlocks(&originals,&rows).unwrap();
  assert!(unit_unlock_text(&rows[1],&rows).contains("mutually_exclusive = new_a"));
  rows[0].unlock.as_mut().unwrap().exclusive.clear();rows[0].unlock.as_mut().unwrap().parents=vec![group("new_b")];rows[1].unlock.as_mut().unwrap().parents=vec![group("new_a")];
  assert!(validate_unit_unlocks(&originals,&rows).is_err());
 }

 #[test]fn unit_modifier_blocks_and_scope(){
  let land=vec!["land".to_owned()];let marshal=vec!["field_marshal".to_owned()];
  let m=|block:&str,key:&str,value:&str|UnitModifier{block:block.into(),key:key.into(),value:value.into()};
  let raw=unit_modifier_text(&land,&[m("modifier","planning_speed","0.2"),m("non_shared_modifier","experience_gain_factor","-0.1")]).unwrap();
  assert!(raw.contains("modifier = {\n   planning_speed = 0.2"));assert!(raw.contains("non_shared_modifier = {\n   experience_gain_factor = -0.1"));
  assert!(unit_modifier_text(&land,&[m("modifier","naval_damage_factor","1")]).is_err());
  assert!(unit_modifier_text(&land,&[m("field_marshal_modifier","defence","1")]).is_err());
  assert!(unit_modifier_text(&marshal,&[m("field_marshal_modifier","max_army_group_size","1.5")]).is_err());
  assert!(unit_modifier_text(&marshal,&[m("field_marshal_modifier","max_army_group_size","2")]).is_ok());
  assert!(unit_modifier_text(&land,&[m("modifier","planning_speed","1"),m("modifier","planning_speed","0")]).is_err());
 }

 #[test]fn unit_traits_native_scope_and_outputs(){
  assert_eq!(unit_types("type = { land navy } unit_type = { type = infantry }").unwrap().unwrap(),vec!["land".to_owned(),"navy".to_owned()]);
  assert!(unit_types("type = land type = navy").unwrap().is_none());
  let root=std::env::temp_dir().join(format!("hoi4-unit-traits-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  for p in ["common/unit_leader","common/country_leader","localisation/english"]{fs::create_dir_all(root.join(p)).unwrap();}
  let root=fs::canonicalize(root).unwrap();
  fs::write(root.join("common/unit_leader/base.txt"),"leader_traits = { old = { type = land } }").unwrap();
  fs::write(root.join("common/unit_leader/00_attack_skills.txt"),"attack_skill = { level = 1 }").unwrap();
  fs::write(root.join("common/country_leader/base.txt"),"leader_traits = { political = {} }").unwrap();
  let mut d=UnitTraitDraft{id:"custom_land".into(),name:"Custom".into(),description:"Description".into(),types:vec!["land".into()],skills:vec![UnitTraitSkill{key:"planning_skill".into(),value:2}],factors:vec![],modifiers:vec![],unlock:None,growth:None,icon:None};
  let empty=BTreeMap::new();let mut out=BTreeMap::new();
  prepare_unit_traits(&root,std::slice::from_ref(&d),&empty,&mut out).unwrap();
  let catalog=unit_trait_catalog(&root,out.get("common/unit_leader/zz_editor_unit_traits.txt")).unwrap();
  assert!(catalog.contains_key("old"));assert!(!catalog.contains_key("attack_skill"));assert!(unit_fits(&catalog["custom_land"],"field_marshal"));assert!(!unit_fits(&catalog["custom_land"],"navy_leader"));
  assert!(String::from_utf8_lossy(&out["localisation/english/editor_unit_traits_l_english.yml"]).starts_with('\u{feff}'));
  d.types=vec!["navy".into()];assert!(prepare_unit_traits(&root,&[d],&empty,&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }

 #[test]fn generated_country_trait_validates_and_exports(){
 let root=std::env::temp_dir().join(format!("hoi4-country-traits-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));for p in ["common/country_leader","localisation/english"]{fs::create_dir_all(root.join(p)).unwrap();}fs::write(root.join("common/country_leader/base.txt"),"leader_traits={original={random=no} synthetic-trait={random=no}}").unwrap();let root=fs::canonicalize(root).unwrap();
 assert!(advisor_trait_catalog(&root).unwrap().contains("synthetic-trait"));
 let mut d=CountryTraitDraft{id:"custom_trait".into(),name:"Custom Trait".into(),description:"Description".into(),modifiers:vec![IdeologyModifier{key:"stability_factor".into(),value:"-0.1".into()}],sprite:None};let empty=BTreeMap::new();let mut out=BTreeMap::new();prepare_country_traits(&root,std::slice::from_ref(&d),&empty,&mut out).unwrap();assert!(String::from_utf8_lossy(&out["common/country_leader/zz_editor_country_traits.txt"]).contains("stability_factor = -0.1"));d.id="original".into();assert!(prepare_country_traits(&root,&[d],&empty,&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn advisor_roles_validate_slot_ledger_and_traits(){
  let traits=HashSet::from(["test_trait".to_owned()]);let mut a=AdvisorDraft{slot:"high_command".into(),ledger:Some("army".into()),cost:Some(100),can_be_fired:Some(false),traits:vec!["test_trait".into()],rules:None};let raw=advisor_role_text("AAA_new",std::slice::from_ref(&a),&traits).unwrap();assert!(raw.contains("idea_token = EDITOR_ADV_AAA_new_high_command"));assert!(raw.contains("can_be_fired = no"));a.ledger=None;assert!(advisor_role_text("AAA_new",std::slice::from_ref(&a),&traits).is_err());a.slot="political_advisor".into();a.traits=vec!["unknown".into()];assert!(advisor_role_text("AAA_new",&[a],&traits).is_err());
 }
 #[test]fn military_roles_validate_branch_and_values(){
 let land=MilitaryDraft::Corps{skill:3,attack_skill:4,defense_skill:2,planning_skill:3,logistics_skill:2,traits:vec![],visible:None};let raw=military_role_text(Some(&land)).unwrap();assert!(raw.contains("corps_commander ="));assert!(raw.contains("planning_skill = 3"));assert!(!raw.contains("maneuvering_skill"));
 let navy=MilitaryDraft::Navy{skill:4,attack_skill:3,defense_skill:2,maneuvering_skill:5,coordination_skill:4,traits:vec![],visible:None};let raw=military_role_text(Some(&navy)).unwrap();assert!(raw.contains("navy_leader ="));assert!(raw.contains("coordination_skill = 4"));assert!(!raw.contains("planning_skill"));
 let invalid=MilitaryDraft::Marshal{skill:0,attack_skill:4,defense_skill:2,planning_skill:3,logistics_skill:2,traits:vec![],visible:None};assert!(military_role_text(Some(&invalid)).is_err());assert_eq!(military_role_text(None).unwrap(),"");
 assert!(serde_json::from_str::<MilitaryDraft>(r#"{"role":"navy_leader","skill":1,"attack_skill":1,"defense_skill":1,"maneuvering_skill":1,"coordination_skill":1,"planning_skill":1}"#).is_err());
 }
 #[test]fn country_leader_roles_require_unique_parent_and_valid_dates(){
  let types=BTreeMap::from([("liberal".into(),"democratic".into()),("conservative".into(),"democratic".into()),("socialist".into(),"social".into())]);let roles=vec![CountryLeaderDraft{ideology:"liberal".into(),expire:Some("1964.2.29.1".into()),traits:vec![]},CountryLeaderDraft{ideology:"socialist".into(),expire:None,traits:vec![]}];let out=country_leader_text(&roles,&types).unwrap();assert_eq!(out.matches("country_leader =").count(),2);assert!(out.contains("expire = \"1964.2.29.1\""));assert!(country_leader_text(&[CountryLeaderDraft{ideology:"democratic".into(),expire:None,traits:vec![]}],&types).is_err());assert!(country_leader_text(&[CountryLeaderDraft{ideology:"liberal".into(),expire:None,traits:vec![]},CountryLeaderDraft{ideology:"conservative".into(),expire:None,traits:vec![]}],&types).is_err());assert!(!valid_leader_expiry("1965.2.29.1"));assert!(!valid_leader_expiry("1965.1.1.25"));
 }
 #[test]fn character_visibility_and_focus_scope(){
  let rows=vec!["has_completed_focus AAA_one".into(),"not_completed_focus AAA_two".into()];
  assert!(character_visibility_text(Some(&rows),false).unwrap().contains("    has_completed_focus = AAA_one"));
  assert!(character_visibility_text(Some(&rows),true).unwrap().contains("    owner = {\n     has_completed_focus = AAA_one"));
  assert!(character_visibility_text(Some(&["has_completed_focus X }".into()]),true).is_err());
 }
 #[test]fn advisor_effect_scope_and_or_group(){
  let mut r=AdvisorRules{allowed:None,visible:vec!["any: has_country_flag unlock | not_global_flag blocked".into()],available:vec![],ai_factor:None,on_add:Some(vec!["set_country_flag hired".into(),"set_character_flag hired".into()]),on_remove:Some(vec!["clr_country_flag hired".into()])};
  let raw=advisor_rules_text(Some(&r)).unwrap();assert!(raw.contains("OR = { has_country_flag = unlock NOT = { has_global_flag = blocked } }"));assert!(raw.contains("owner = { set_country_flag = hired }"));assert!(raw.contains("    set_character_flag = hired"));assert!(raw.contains("owner = { clr_country_flag = hired }"));
  r.on_add=Some(vec!["set_country_flag bad }".into()]);assert!(advisor_rules_text(Some(&r)).is_err());r.on_add=None;r.visible=vec!["any: always yes | always yes".into()];assert!(advisor_rules_text(Some(&r)).is_err());
 }
 #[test]fn advisor_rules_serialize_and_reject_invalid(){
  let mut r=AdvisorRules{allowed:Some(true),visible:vec!["has_country_flag editor_unlocked".into()],available:vec!["not_global_flag editor_blocked".into(),"always yes".into()],ai_factor:Some("1.500".into()),on_add:None,on_remove:None};
  let raw=advisor_rules_text(Some(&r)).unwrap();assert!(raw.contains("allowed = { always = yes }"));assert!(raw.contains("NOT = { has_global_flag = editor_blocked }"));assert!(raw.contains("ai_will_do = { factor = 1.500 }"));
  r.visible.push("has_country_flag x }".into());assert!(advisor_rules_text(Some(&r)).is_err());r.visible.pop();r.ai_factor=Some("1e4".into());assert!(advisor_rules_text(Some(&r)).is_err());assert_eq!(advisor_rules_text(None).unwrap(),"");
 }
 #[test]fn original_political_lifecycle(){
  let raw="characters={AAA_old={name=AAA_old}}";
  let leader=OriginalCharacterChange{id:"AAA_old".into(),field:"role.country_leader".into(),value:"add democratic_subtype".into(),bytes:None};
  let advisor=OriginalCharacterChange{id:"AAA_old".into(),field:"role.advisor".into(),value:"add political_advisor none Test Advisor".into(),bytes:None};
  let result=patch_original_character(raw,&[leader,advisor]).unwrap();assert!(result.contains("country_leader = { ideology = democratic_subtype }"));assert!(result.contains("idea_token = EDITOR_ORIGINAL_ADV_AAA_old_political_advisor"));
  let remove=OriginalCharacterChange{id:"AAA_old".into(),field:"role.country_leader".into(),value:"remove".into(),bytes:None};
  assert_eq!(patch_original_character("characters={AAA_old={country_leader={ideology=test} name=AAA_old}}",std::slice::from_ref(&remove)).unwrap(),"characters={AAA_old={ name=AAA_old}}");
  assert!(patch_original_character("characters={AAA_old={country_leader={ideology=test visible={always=yes}}}}",&[remove]).is_err());
 }
 #[test]fn original_repeat_traits_and_role_lifecycle(){
  let raw="characters={AAA_old={advisor={idea_token=one traits={a}} advisor={idea_token=two traits={b}}}}";
  let c=OriginalCharacterChange{id:"AAA_old".into(),field:"advisor@two.traits".into(),value:"new".into(),bytes:None};
  assert_eq!(patch_original_character(raw,std::slice::from_ref(&c)).unwrap(),raw.replace("traits={b}","traits={ new }"));
  assert!(patch_original_character(&raw.replace("idea_token=one","idea_token=TWO"),std::slice::from_ref(&c)).is_err());
  let mut c=OriginalCharacterChange{id:"AAA_old".into(),field:"role.corps_commander".into(),value:"add 3 2 2 1 1".into(),bytes:None};
  assert_eq!(patch_original_character("characters={AAA_old={name=AAA_old}}",std::slice::from_ref(&c)).unwrap(),"characters={AAA_old={name=AAA_old\n\t\tcorps_commander = { skill = 3 attack_skill = 2 defense_skill = 2 planning_skill = 1 logistics_skill = 1 }\n\t}}");
  c.value="remove".into();assert_eq!(patch_original_character("characters={AAA_old={corps_commander={skill=2} name=AAA_old}}",std::slice::from_ref(&c)).unwrap(),"characters={AAA_old={ name=AAA_old}}");
  assert!(patch_original_character("characters={AAA_old={corps_commander={skill=2 legacy_id=1}}}",std::slice::from_ref(&c)).is_err());
 }
 #[test]fn original_unique_role_trait_lists(){
  let raw="characters={AAA_old={corps_commander={skill=2 traits={old} unknown={a=b}}}}";
  let mut c=OriginalCharacterChange{id:"AAA_old".into(),field:"corps_commander.traits".into(),value:"new_trait other_trait".into(),bytes:None};
  assert_eq!(patch_original_character(raw,std::slice::from_ref(&c)).unwrap(),raw.replace("traits={old}","traits={ new_trait other_trait }"));
  c.value="".into();assert_eq!(patch_original_character(raw,std::slice::from_ref(&c)).unwrap(),raw.replace("traits={old}","traits={ }"));
  c.value="one ONE".into();assert!(patch_original_character(raw,std::slice::from_ref(&c)).is_err());
  c.value="one".into();assert!(patch_original_character(&raw.replace("traits={old}","traits={old # keep\n}"),std::slice::from_ref(&c)).is_err());
 }
 #[test]fn original_character_edit_preserves_script_and_separate_loc(){
  let root=std::env::temp_dir().join(format!("hoi4-original-character-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  for p in ["common/characters","localisation/english"]{fs::create_dir_all(root.join(p)).unwrap();}
  let path="common/characters/AAA.txt";let raw="characters={AAA_old={name=AAA_old # keep\r\n gender=male corps_commander={skill=2 traits={old} hidden={skill=5}} unknown={a=b}}}";
  fs::write(root.join(path),raw).unwrap();let root=fs::canonicalize(root).unwrap();
  let changes=vec![OriginalCharacterChange{id:"AAA_old".into(),field:"name".into(),value:"New Name".into(),bytes:None},OriginalCharacterChange{id:"AAA_old".into(),field:"corps_commander.skill".into(),value:"7".into(),bytes:None}];
  let modified=raw.replace("name=AAA_old","name=EDITOR_EXISTING_CHARACTER_AAA_old").replace("skill=2","skill=7");
  assert_eq!(patch_original_character(raw,&changes).unwrap(),modified);
  let draft=OriginalCharacterDraft{path:path.into(),original:raw.into(),modified,changes};let mut output=BTreeMap::new();
  prepare_original_character_edits(&root,std::slice::from_ref(&draft),&BTreeMap::new(),&BTreeMap::new(),&mut output).unwrap();
  assert!(String::from_utf8_lossy(&output["localisation/english/editor_existing_characters_l_english.yml"]).contains("New Name"));assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);
  fs::write(root.join("common/characters/dup.txt"),"characters={aaa_OLD={}}").unwrap();assert!(prepare_original_character_edits(&root,&[draft],&BTreeMap::new(),&BTreeMap::new(),&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn replace_existing_portrait_reference_only(){
  let raw="characters={AAA_old={portraits={army={small=GFX_shared # keep\n large=\"gfx/leaders/shared.dds\"}}} BBB_old={portraits={army={small=GFX_shared}}}}";
  let mut b=vec![0;18+65*67*4];b[2]=2;b[12]=65;b[14]=67;b[16]=32;b[17]=8;
  let c=OriginalCharacterChange{id:"AAA_old".into(),field:"portraits.army.small".into(),value:String::new(),bytes:Some(b)};
  let result=patch_original_character(raw,&[c]).unwrap();assert_eq!(result,raw.replacen("small=GFX_shared","small=\"gfx/leaders/editor_characters/aaa_old_army_small.tga\"",1));
 }
 #[test]fn author_custom_advisor_category(){
  let root=std::env::temp_dir().join(format!("editor-advisor-category-{}",std::process::id()));let _=fs::remove_dir_all(&root);fs::create_dir_all(root.join("common/idea_tags")).unwrap();let root=fs::canonicalize(root).unwrap();
  let raw="idea_categories={cabinet={character_slot=existing ledger=civilian} laws={slot=trade_laws ledger=civilian}}\nslot_ledgers={reserved_slot=civilian}";
  fs::write(root.join("common/idea_tags/base.txt"),raw).unwrap();
  let mut edit=AdvisorCategoryEdit{original:raw.into(),draft:AdvisorCategoryDraft{path:"common/idea_tags/base.txt".into(),category:"editor_cabinet".into(),mode:"new".into(),ledger:Some("invalid".into()),slots:vec![AdvisorSlotDraft{id:"editor_minister".into(),capacity:2}]}};
  let (_,out)=prepare_advisor_category(&root,&edit).unwrap();let out=String::from_utf8(out).unwrap();assert_eq!(out.matches("character_slot = editor_minister").count(),2);
  let catalog=advisor_slot_catalog_raw(&BTreeMap::from([("base.txt".into(),out)])).unwrap();assert_eq!(catalog.get("editor_minister"),Some(&true));assert_eq!(fs::read_to_string(root.join("common/idea_tags/base.txt")).unwrap(),raw);
  edit.draft.slots[0].id="TRADE_LAWS".into();assert!(prepare_advisor_category(&root,&edit).is_err());edit.draft.slots[0].id="editor_minister".into();edit.draft.mode="extend".into();edit.draft.category="cabinet".into();edit.draft.ledger=None;assert!(prepare_advisor_category(&root,&edit).is_ok());edit.original="stale".into();assert!(prepare_advisor_category(&root,&edit).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn scientist_role_and_catalog(){
  let specs=HashSet::from(["specialization_custom".into(),"specialization_land".into()]);let traits=HashSet::from(["scientist_trait_test".into()]);
  let mut d=ScientistDraft{skills:vec![ScientistSkill{specialization:"specialization_custom".into(),level:3},ScientistSkill{specialization:"specialization_land".into(),level:2}],traits:vec!["scientist_trait_test".into()],visible:None};
  let raw=scientist_role_text(Some(&d),&specs,&traits).unwrap();assert!(raw.contains("specialization_custom = 3"));assert!(raw.contains("scientist_trait_test"));d.skills[0].level=0;assert!(scientist_role_text(Some(&d),&specs,&traits).is_err());d.skills[0].level=3;d.traits.push("unknown".into());assert!(scientist_role_text(Some(&d),&specs,&traits).is_err());assert_eq!(scientist_role_text(None,&specs,&traits).unwrap(),"");
 }
 #[test]fn registered_custom_advisor_slots(){
  let root=std::env::temp_dir().join(format!("hoi4-advisor-slots-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("common/idea_tags")).unwrap();
  fs::write(root.join("common/idea_tags/base.txt"),"idea_categories={cabinet={character_slot=foreign_minister character_slot=foreign_minister slot=trade_laws ledger=civilian} staff={character_slot=custom_command ledger=invalid}} slot_ledgers={foreign_minister=civilian}").unwrap();
  let slots=advisor_slot_catalog(&fs::canonicalize(&root).unwrap()).unwrap();assert_eq!(slots.get("foreign_minister"),Some(&false));assert_eq!(slots.get("custom_command"),Some(&true));assert!(!slots.contains_key("trade_laws"));
  let a=AdvisorDraft{slot:"foreign_minister".into(),ledger:None,cost:None,can_be_fired:None,traits:vec![],rules:None};assert!(advisor_role_text("AAA_new",&[a],&HashSet::new()).unwrap().contains("slot = foreign_minister"));fs::remove_dir_all(root).unwrap();
 }
 #[test]fn custom_portrait_payload_and_path(){
  let root=std::env::temp_dir().join(format!("hoi4-portrait-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(&root).unwrap();
  let mut bytes=vec![0;18+65*67*4];bytes[2]=2;bytes[12]=65;bytes[14]=67;bytes[16]=32;bytes[17]=8;
  let mut d=CharacterDraft{id:"AAA_new".into(),name:"New Person".into(),leaders:vec![],military:None,advisors:vec![],runtime:None,portraits:vec![CharacterPortrait{category:"army".into(),size:"small".into(),bytes}],scientist:None};
  let mut out=BTreeMap::new();let empty=BTreeMap::new();let path="gfx/leaders/editor_characters/aaa_new_army_small.tga";
  let text=character_portrait_text(&root,&d,&mut out,&empty,&empty,&mut 0).unwrap();assert!(text.contains(path));assert_eq!(out[path].len(),18+65*67*4);
  assert!(character_portrait_text(&root,&d,&mut out,&empty,&empty,&mut 0).is_err());d.portraits[0].bytes[2]=10;assert!(character_portrait_text(&root,&d,&mut BTreeMap::new(),&empty,&empty,&mut 0).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn independent_character_drafts_validate_identity_and_localisation(){
  let root=std::env::temp_dir().join(format!("hoi4-character-draft-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));for p in ["common/characters","history/countries","localisation/english"]{fs::create_dir_all(root.join(p)).unwrap();}
  fs::write(root.join("common/characters/base.txt"),"characters={AAA_old={name=AAA_old}}").unwrap();let root=fs::canonicalize(root).unwrap();
  let mut d=CharacterDraft{id:"AAA_new".into(),name:"New Person".into(),leaders:vec![],military:None,advisors:vec![],runtime:None,portraits:vec![],scientist:None};let empty=BTreeMap::new();let files=prepare_character_drafts(&root,std::slice::from_ref(&d),&empty,&empty,&[],&[]).unwrap();assert_eq!(files.len(),2);assert!(String::from_utf8_lossy(&files["common/characters/zz_editor_independent_characters.txt"]).contains("name = EDITOR_CHARACTER_AAA_new"));assert!(String::from_utf8_lossy(&files["localisation/english/editor_independent_characters_l_english.yml"]).contains("New Person"));
  d.id="aaa_OLD".into();assert!(prepare_character_drafts(&root,std::slice::from_ref(&d),&empty,&empty,&[],&[]).is_err());d.id="AAA_new".into();let clones=BTreeMap::from([("common/characters/zz_editor_AAA.txt".into(),b"characters={AAA_new={}}".to_vec())]);assert!(prepare_character_drafts(&root,std::slice::from_ref(&d),&clones,&empty,&[],&[]).is_err());
  fs::write(root.join("localisation/english/base_l_english.yml"),"l_english:\n EDITOR_CHARACTER_AAA_new:0 \"Existing\"").unwrap();assert!(prepare_character_drafts(&root,&[d],&empty,&empty,&[],&[]).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn faction_names_append_without_overwriting_source(){
  let root=std::env::temp_dir().join(format!("hoi4-faction-names-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("common/ideologies")).unwrap();fs::create_dir_all(root.join("localisation/english")).unwrap();
  let raw="ideologies={custom={dynamic_faction_names={\"OLD_KEY\" # keep\r\n} types={other={}}}}";fs::write(root.join("common/ideologies/base.txt"),raw).unwrap();let root=fs::canonicalize(root).unwrap();
  let d=FactionNameDraft{group:"custom".into(),path:Some("common/ideologies/base.txt".into()),original:Some(raw.into()),names:vec!["New Alliance".into()]};let mut files=BTreeMap::new();prepare_faction_names(&root,std::slice::from_ref(&d),&[],&mut files).unwrap();let next=String::from_utf8_lossy(&files["common/ideologies/base.txt"]);assert!(next.contains("\"OLD_KEY\" # keep\r\n"));assert!(next.contains("\"EDITOR_DYNAMIC_FACTION_custom_1\""));assert!(String::from_utf8_lossy(&files["localisation/english/editor_dynamic_faction_custom_l_english.yml"]).contains("New Alliance"));assert_eq!(fs::read_to_string(root.join("common/ideologies/base.txt")).unwrap(),raw);
  fs::write(root.join("localisation/english/base_l_english.yml"),"l_english:\n EDITOR_DYNAMIC_FACTION_custom_1:0 \"Old\"").unwrap();assert!(prepare_faction_names(&root,&[d],&[],&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
  assert!(patch_faction_names("ideologies={custom={}}","custom",&["New".into()],false).unwrap().contains("dynamic_faction_names"));assert!(patch_faction_names("ideologies={custom={dynamic_faction_names={bad}}}","custom",&["New".into()],true).is_err());
 }
 #[test]fn ideology_attributes_preserve_direct_values(){
  let raw="ideologies={custom={ai_neutral=yes # keep\r\n war_impact_on_world_tension=0.75 types={other={ai_neutral=no}}}}";
  let mut e=IdeologyAttributeEdit{path:"common/ideologies/base.txt".into(),original:raw.into(),group:"custom".into(),key:"ai_neutral".into(),value:"no".into()};
  assert_eq!(patch_ideology_attribute(raw,&e).unwrap(),raw.replacen("ai_neutral=yes","ai_neutral=no",1));e.key="ai_fascist".into();assert!(patch_ideology_attribute(raw,&e).is_err());e.key="war_impact_on_world_tension".into();e.value="0.5".into();assert!(patch_ideology_attribute(raw,&e).is_ok());e.value="-1".into();assert!(patch_ideology_attribute(raw,&e).is_err());
  let f=IdeologyAttribute{key:"can_be_boosted".into(),value:"no".into()};assert_eq!(ideology_attributes_text(&[f]).unwrap(),"  can_be_boosted = no\n");
 }
 #[test]fn ideology_modifiers_preserve_existing_script(){
  let raw="ideologies={custom={modifiers={generate_wargoal_tension=0.5 # keep\n hidden_modifier={join_faction_tension=-0.1}} types={old_type={}}}}";
  let mut e=IdeologyModifierEdit{path:"common/ideologies/base.txt".into(),original:raw.into(),group:"custom".into(),key:"generate_wargoal_tension".into(),value:"0.25".into()};
  assert_eq!(patch_ideology_modifier(raw,&e).unwrap(),raw.replace("generate_wargoal_tension=0.5","generate_wargoal_tension=0.25"));e.key="join_faction_tension".into();assert!(patch_ideology_modifier(raw,&e).is_err());
  for s in ["0","-.5","10000.000000","-0.000001"]{assert!(valid_modifier_value(s));}for s in ["+1","1e3","10000.000001","0.0000001","NaN","1 # hi","1."]{assert!(!valid_modifier_value(s));}
  let m=IdeologyModifier{key:"guarantee_tension".into(),value:"0.25".into()};assert_eq!(ideology_modifiers_text(&[m]).unwrap(),"  modifiers = {\n   guarantee_tension = 0.25\n  }\n");
 }
 #[test]fn ideology_rules_preserve_existing_script(){
  let raw="ideologies={custom={rules={can_puppet=no # keep\n unknown_rule=yes} types={old_type={}}}}";
  let mut e=IdeologyRuleEdit{path:"common/ideologies/base.txt".into(),original:raw.into(),group:"custom".into(),key:"can_puppet".into(),value:"yes".into()};
  assert_eq!(patch_ideology_rule(raw,&e).unwrap(),raw.replace("can_puppet=no","can_puppet=yes"));
  e.key="can_send_volunteers".into();assert!(patch_ideology_rule(raw,&e).is_err());e.key="unknown_rule".into();assert!(patch_ideology_rule(raw,&e).is_err());
  let rule=IdeologyRule{key:"can_puppet".into(),value:"no".into()};assert_eq!(ideology_rules_text(&[rule]).unwrap(),"  rules = {\n   can_puppet = no\n  }\n");assert_eq!(ideology_rules_text(&[]).unwrap(),"");
 }
 #[test]fn new_type_composes_with_original_color(){
  let root=std::env::temp_dir().join(format!("hoi4-type-extension-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("common/ideologies")).unwrap();fs::create_dir_all(root.join("localisation/english")).unwrap();
  let path="common/ideologies/base.txt";let raw="ideologies={custom={color={1 2 3} types={old_type={} # keep\n}}}";fs::write(root.join(path),raw).unwrap();let root=fs::canonicalize(root).unwrap();
  let mut e=IdeologyTypeExtension{path:path.into(),original:raw.into(),group:"custom".into(),kind:IdeologyTypeDraft{id:"new_type".into(),name:"New type".into(),description:"New description".into()}};
  let mut files=prepare_ideology_colors(&root,&[IdeologyColorEdit{path:path.into(),original:raw.into(),group:"custom".into(),type_id:None,color:"#ff0203".into()}]).unwrap();
  prepare_ideology_extensions(&root,std::slice::from_ref(&e),&[],&mut files).unwrap();let body=String::from_utf8_lossy(&files[path]);assert!(body.contains("color={255 2 3}"));assert!(body.contains("old_type={} # keep"));assert!(body.contains("new_type = {}"));assert!(files.contains_key("localisation/english/editor_type_new_type_l_english.yml"));
  e.kind.id="old_type".into();assert!(prepare_ideology_extensions(&root,&[e],&[],&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn ideology_localisation_validates_keys_and_originals(){
  let root=std::env::temp_dir().join(format!("hoi4-ideology-loc-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("common/ideologies")).unwrap();fs::create_dir_all(root.join("localisation/english")).unwrap();
  fs::write(root.join("common/ideologies/base.txt"),"ideologies={custom={types={subtype={}}} other={}}").unwrap();
  let path="localisation/english/ideologies_l_english.yml";fs::write(root.join(path),"\u{feff}l_english:\n custom:0 \"Custom\"\n subtype_desc:0 \"Old description\"\n").unwrap();let root=fs::canonicalize(root).unwrap();
  let mut e=IdeologyLocEdit{language:"english".into(),path:path.into(),key:"subtype_desc".into(),original:"Old description".into(),value:"New description".into()};
  let mut out=BTreeMap::new();add_ideology_loc(&root,std::slice::from_ref(&e),&mut out).unwrap();assert!(out["english"].contains("subtype_desc:0 \"New description\""));
  e.key="unrelated".into();assert!(add_ideology_loc(&root,std::slice::from_ref(&e),&mut BTreeMap::new()).is_err());e.key="subtype_desc".into();e.original="stale".into();assert!(add_ideology_loc(&root,std::slice::from_ref(&e),&mut BTreeMap::new()).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn existing_ideology_color_preserves_source(){
  let raw="\u{feff}ideologies={custom={color={1 # keep\r\n 2 3} types={type_a={color={4 5 6} rules={x=yes}} type_b={}}} other={color={7 8 9}}}";
  let mut e=IdeologyColorEdit{path:"common/ideologies/base.txt".into(),original:raw.into(),group:"custom".into(),type_id:None,color:"#ff0203".into()};
  assert_eq!(patch_ideology_color(raw,&e).unwrap(),raw.replace("1 # keep","255 # keep"));
  e.type_id=Some("type_a".into());e.color="#040506".into();assert_eq!(patch_ideology_color(raw,&e).unwrap(),raw);
  e.color="#102030".into();assert_eq!(patch_ideology_color(raw,&e).unwrap(),raw.replace("4 5 6","16 32 48"));e.type_id=Some("type_b".into());assert!(patch_ideology_color(raw,&e).is_err());
 }
 #[test]fn new_ideology_ids_and_native_files(){
  let root=std::env::temp_dir().join(format!("hoi4-ideology-test-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("common/ideologies")).unwrap();fs::write(root.join("common/ideologies/base.txt"),"ideologies={old_group={types={old_type={}}}}").unwrap();
  // Match the canonical source root used by both native export entry points (Windows verbatim paths).
  let root=fs::canonicalize(root).unwrap();
  let mut d=IdeologyDraft{id:"new_group".into(),name:"New group".into(),description:"New description".into(),color:"#123456".into(),rules:vec![],modifiers:vec![],attributes:vec![],types:vec![IdeologyTypeDraft{id:"new_type".into(),name:"New type".into(),description:"First type".into()},IdeologyTypeDraft{id:"second_type".into(),name:"Second type".into(),description:"Second description".into()}]};
  let (groups,files)=prepare_ideology_drafts(&root,std::slice::from_ref(&d)).unwrap();assert!(groups.contains("new_group"));assert_eq!(files.len(),2);assert!(String::from_utf8_lossy(&files["common/ideologies/zz_editor_new_group.txt"]).contains("color = { 18 52 86 }"));let script=String::from_utf8_lossy(&files["common/ideologies/zz_editor_new_group.txt"]);assert!(script.contains("new_type = {}"));assert!(script.contains("second_type = {}"));assert!(script.find("new_type =").unwrap()<script.find("second_type =").unwrap());let loc=String::from_utf8_lossy(&files["localisation/english/editor_ideology_new_group_l_english.yml"]);assert!(loc.contains("second_type_desc:0 \"Second description\""));assert!(!groups.contains("second_type"));d.types[1].id="new_group_desc".into();assert!(prepare_ideology_drafts(&root,std::slice::from_ref(&d)).is_err());d.types[1].id="new_type".into();assert!(prepare_ideology_drafts(&root,std::slice::from_ref(&d)).is_err());d.types[1].id="old_type".into();assert!(prepare_ideology_drafts(&root,std::slice::from_ref(&d)).is_err());d.types.clear();assert!(prepare_ideology_drafts(&root,&[d]).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn existing_country_can_reference_validated_draft_group(){
  let root=std::env::temp_dir().join(format!("hoi4-ideology-politics-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  for dir in ["common/ideologies","common/country_tags","history/countries"]{fs::create_dir_all(root.join(dir)).unwrap();}
  fs::write(root.join("common/ideologies/base.txt"),"ideologies={old_group={types={old_type={}}}}").unwrap();
  fs::write(root.join("common/country_tags/base.txt"),"AAA=\"countries/A.txt\"").unwrap();
  let path="history/countries/AAA - Test.txt";let original="capital=1\nset_politics={ruling_party=old_group # keep\n}\nset_popularities={old_group=100}\n1939.1.1={set_politics={ruling_party=old_group}}\n";
  fs::write(root.join(path),original).unwrap();let root=fs::canonicalize(root).unwrap();
  let group=IdeologyDraft{id:"new_group".into(),name:"New group".into(),description:"Group description".into(),color:"#123456".into(),rules:vec![],modifiers:vec![],attributes:vec![],types:vec![IdeologyTypeDraft{id:"new_type".into(),name:"New type".into(),description:"Type description".into()}]};
  let mut draft=CountryPoliticsDraft{tag:"AAA".into(),path:path.into(),original:original.into(),modified:original.replacen("ruling_party=old_group","ruling_party=new_group",1),changes:vec![CountryPoliticsChange{date:None,field:"ruling_party".into(),value:"new_group".into()}]};
  let mut countries=BTreeMap::new();
  assert!(merge_country_politics(&root,std::slice::from_ref(&draft),&[],&mut countries).is_err());
  assert!(countries.is_empty());
  merge_country_politics(&root,std::slice::from_ref(&draft),std::slice::from_ref(&group),&mut countries).unwrap();
  assert_eq!(countries[path],draft.modified);
  draft.changes[0].value="new_type".into();draft.modified=original.replacen("ruling_party=old_group","ruling_party=new_type",1);
  assert!(merge_country_politics(&root,&[draft],&[group],&mut BTreeMap::new()).is_err());
  fs::remove_dir_all(root).unwrap();
 }
 #[test]fn direct_state_country_references_ignore_nested_and_comments(){
  let raw="state={id=1 provinces={10} history={owner=AAA # add_core_of=XXX\n add_core_of=BBB 1939.1.1={owner=CCC} if={add_core_of=DDD}}}";
  let refs=direct_state_country_refs(raw).unwrap();assert_eq!(refs,HashSet::from([("owner".into(),"AAA".into()),("add_core_of".into(),"BBB".into())]));
 }
 #[test]fn country_batch_composes_shared_core_claim_state(){
  let raw="\u{feff}state={id=12 provinces={1 2} history={owner=AAA # keep\r\n controller=AAA add_core_of=AAA 1939.1.1={owner=BBB}}}";
  let plan=|tag:&str,core:bool,claim:bool|->NewCountryPlan{let mut p:NewCountryPlan=serde_json::from_value(serde_json::json!({"request":{"tag":tag,"name":"Example","adjective":"Example","color":"#aabbcc","capital":12,"dormant":true,"template":"AAA","ideology":"custom","stateSource":"history/states/12-Test.txt","stateOriginal":raw,"owner":"AAA","coreIds":if core{vec![12]}else{vec![]},"claimIds":if claim{vec![12]}else{vec![]},"politicalStates":[{"id":12,"stateSource":"history/states/12-Test.txt","stateOriginal":raw,"owner":"AAA"}]},"texts":{}})).unwrap();p.texts.insert("history/states/12-Test.txt".into(),new_country_state(raw,12,"AAA",tag,false,core,claim).unwrap());p};
  let plans=vec![plan("A02",false,true),plan("A01",true,false)];let groups=country_state_groups(&plans).unwrap();let combined=compose_country_state(&groups[&12]).unwrap();let expected=new_country_state(&new_country_state(raw,12,"AAA","A01",false,true,false).unwrap(),12,"AAA","A02",false,false,true).unwrap();assert_eq!(combined,expected);assert!(combined.contains("1939.1.1={owner=BBB}"));
 }
 #[test]fn country_batch_accepts_seventy_independent_dormant_tags(){
  let plans:Vec<NewCountryPlan>=(0..70).map(|i|serde_json::from_value(serde_json::json!({"request":{"tag":format!("A{i:02}"),"name":"Example","adjective":"Example","color":"#aabbcc","capital":12,"dormant":true,"template":"AAA","ideology":"custom","stateSource":"history/states/12-Test.txt","stateOriginal":"state={id=12}","owner":"AAA"},"texts":{}})).unwrap()).collect();
  assert!(validate_country_batch(&plans).is_ok());let mut duplicate=plans;let tag=duplicate[0].request.tag.clone();duplicate[1].request.tag=tag;assert!(validate_country_batch(&duplicate).is_err());
 }
 #[test]fn new_country_territory_and_settings_validation(){
  let mut r:NewCountryRequest=serde_json::from_value(serde_json::json!({"tag":"XYZ","name":"New","adjective":"New","color":"#aabbcc","capital":12,"template":"AAA","ideology":"custom","stateSource":"history/states/12-Test.txt","stateOriginal":"state={id=12}","owner":"AAA","stateIds":[12,13],"additionalStates":[{"id":13,"stateSource":"history/states/13-Test.txt","stateOriginal":"state={id=13}","owner":"BBB"}]})).unwrap();
  assert_eq!(creation_transfers(&r).unwrap().len(),2);r.additional_states[0].id=12;assert!(creation_transfers(&r).is_err());r.additional_states[0].id=13;r.state_ids=vec![12];assert!(creation_transfers(&r).is_err());
  r.dormant=true;assert!(creation_transfers(&r).is_err());r.additional_states.clear();r.state_ids.clear();assert!(creation_transfers(&r).unwrap().is_empty());r.capital=0;assert!(creation_transfers(&r).is_err());
  let mut settings=NewCountrySettings::default();assert!(valid_new_country_settings(&settings));settings.stability=1.1;assert!(!valid_new_country_settings(&settings));
 }
 #[test]fn selective_technology_clone_does_not_copy_other_effects(){
  let raw="capital=1\nset_technology={ tech_a=1 # comment\n tech_b=1 }\nrecruit_character=AAA_person\nif={set_technology={conditional=1}}\nadd_ideas={AAA_spirit}\n";
  let known=HashSet::from(["tech_a".to_owned(),"tech_b".to_owned()]);
  assert_eq!(clone_technology_grants(raw,&known).unwrap(),"set_technology = {\n\ttech_a = 1\n\ttech_b = 1\n}\n");
  assert!(clone_technology_grants(&raw.replace("tech_b=1","unknown=1"),&known).is_err());
  assert!(clone_technology_grants(&raw.replace("tech_b=1","tech_a=1"),&known).is_err());
  assert!(clone_technology_grants(&raw.replace("tech_b=1","tech_b=0"),&known).is_err());
  assert!(clone_technology_grants(&format!("{raw}set_technology={{tech_a=1}}"),&known).is_err());
 }
 #[test]fn selective_idea_grants_only_copy_explicit_known_ids(){
  let raw="add_ideas={ law_a spirit_b # note\n other }\nif={add_ideas={conditional}}\nrecruit_character=AAA_person";
  let known=HashSet::from(["law_a".to_owned(),"spirit_b".to_owned(),"conditional".to_owned()]);
  assert_eq!(clone_selected_ideas(raw,&["spirit_b".into()],&known).unwrap(),"add_ideas = {\n\tspirit_b\n}\n");
  for selected in [vec!["conditional".into()],vec!["other".into()],vec!["law_a".into(),"law_a".into()]]{assert!(clone_selected_ideas(raw,&selected,&known).is_err());}
  assert!(clone_selected_ideas("add_ideas={law_a = yes}",&["law_a".into()],&known).is_err());
 }
 #[test]fn character_clone_rejects_unsupported_effects_and_preserves_supported_roles(){
  let body="portraits={army={large=\"gfx/leaders/AAA/test.png\"}} corps_commander={skill=3 attack_skill=2 traits={infantry_officer}}";
  let cloned=clone_character_definition("AAA_general",body,"XYZ_editor_AAA_general").unwrap();
  assert!(cloned.contains("name = AAA_general"));assert!(cloned.contains(body));assert!(cloned.contains("XYZ_editor_AAA_general ="));
  assert!(clone_character_definition("AAA_general",&format!("{body} advisor={{slot=political_advisor}}"),"XYZ_editor_AAA_general").is_err());
  assert!(clone_character_definition("AAA_general","corps_commander={skill=3 id=1}","XYZ_editor_AAA_general").is_err());
  assert!(clone_character_definition("AAA_general","country_leader={ideology=custom traits={foo}} country_leader={ideology=other}","XYZ_editor_AAA_general").is_ok());
  assert!(clone_character_id("XYZ","a/b").is_err());assert_eq!(clone_character_id("XYZ","AAA_general").unwrap(),"XYZ_editor_AAA_general");
 }
 #[test]fn name_validation(){
  assert!(valid_name("서울"));assert!(valid_name("São Paulo"));assert!(!valid_name("a\nb"));assert!(!valid_name("$KEY$"));assert!(!valid_name("a\"b"));
 }
 #[test]fn creation_conserves_membership(){
  let a=StateChange{source:"history/states/1.txt".into(),original:"state={id=1 provinces={10 11}}".into(),modified:"state={id=1 provinces={11}}".into(),state_id:1,new_file:false,deleted:false,names:vec![]};
  let b=StateChange{source:"history/states/2-Editor.txt".into(),original:String::new(),modified:"state={id=2 provinces={10}}".into(),state_id:2,new_file:true,deleted:false,names:vec![]};
  assert!(validate_membership(&[a,b],None,None).is_ok());
  let invalid=StateChange{source:"history/states/3-Editor.txt".into(),original:String::new(),modified:"state={id=3 provinces={99}}".into(),state_id:3,new_file:true,deleted:false,names:vec![]};
  assert!(validate_membership(&[invalid],None,None).is_err());
 }
 #[test]fn deletion_conserves_membership(){
  let a=StateChange{source:"history/states/1.txt".into(),original:"state={id=1 provinces={10}}".into(),modified:"state={id=1 provinces={10 20}}".into(),state_id:1,new_file:false,deleted:false,names:vec![]};
  let b=StateChange{source:"history/states/2.txt".into(),original:"state={id=2 provinces={20}}".into(),modified:String::new(),state_id:2,new_file:false,deleted:true,names:vec![]};
  assert!(validate_membership(&[a,b],None,None).is_ok());
 }
 #[test]fn definition_patch_preserves_other_columns_and_bytes(){
  let raw="\u{feff}0;0;0;0;land;false;unknown;0\r\n1;1;2;3;land;true; plains ;1;tail\r\n2;4;5;6;land;false;forest;2\r\n3;7;8;9;sea;false;ocean;0\r\n";
  let edit=DefinitionChange{id:1,original:ProvinceProperties{terrain:"plains".into(),continent:"1".into()},modified:ProvinceProperties{terrain:"forest".into(),continent:"2".into()}};
  assert_eq!(patch_definitions(raw,&[edit]).unwrap(),raw.replace(" plains ;1;tail"," forest ;2;tail"));
  let bad=DefinitionChange{id:1,original:ProvinceProperties{terrain:"plains".into(),continent:"1".into()},modified:ProvinceProperties{terrain:"ocean".into(),continent:"2".into()}};
  assert!(patch_definitions(raw,&[bad]).is_err());
 }
 #[test]fn definition_patch_rejects_invalid_unrelated_identity_rows(){
  let raw="1;1;2;3;land;false;plains;1\n2;4;5;6;land;false;forest;2\n";
  let edit=DefinitionChange{id:1,original:ProvinceProperties{terrain:"plains".into(),continent:"1".into()},modified:ProvinceProperties{terrain:"forest".into(),continent:"2".into()}};
  for invalid in ["3;1;2;3;sea;false;ocean;0","2;7;8;9;land;false;forest;2","3;999;0;0;land;false;forest;2","invalid row"]{
   assert!(patch_definitions(&format!("{raw}{invalid}\n"),std::slice::from_ref(&edit)).is_err());
  }
  assert!(patch_definitions(raw,&[edit]).is_ok());
 }
 #[test]fn new_province_membership_is_explicit(){
  let a=StateChange{source:"history/states/1.txt".into(),original:"state={id=1 provinces={10}}".into(),modified:"state={id=1 provinces={10 11}}".into(),state_id:1,new_file:false,deleted:false,names:vec![]};
  assert!(validate_membership(std::slice::from_ref(&a),None,None).is_err());
  assert!(validate_membership(std::slice::from_ref(&a),Some(11),None).is_ok());
  assert!(validate_membership(std::slice::from_ref(&a),Some(10),None).is_err());
 }
 #[test]fn removed_province_membership_is_explicit(){
  let a=StateChange{source:"history/states/1.txt".into(),original:"state={id=1 provinces={10 11}}".into(),modified:"state={id=1 provinces={10}}".into(),state_id:1,new_file:false,deleted:false,names:vec![]};
  assert!(validate_membership(std::slice::from_ref(&a),None,None).is_err());
  assert!(validate_membership(std::slice::from_ref(&a),None,Some(11)).is_ok());
  assert!(validate_membership(std::slice::from_ref(&a),None,Some(12)).is_err());
 }
 #[test]fn region_index_rejects_duplicate_membership(){
 let a=BTreeMap::from([("a".into(),"strategic_region={id=1 provinces={10}}".into()),("b".into(),"strategic_region={id=2 provinces={10}}".into())]);
 assert!(region_index(&a).is_err());
 let b=BTreeMap::from([("a".into(),"strategic_region={id=1 provinces={10}}".into()),("b".into(),"strategic_region={id=2 provinces={20}}".into())]);
 assert_eq!(region_index(&b).unwrap().1.get(&20),Some(&2));
 }
 #[test]fn paths(){assert_eq!(filename("history/states/1-Test.txt").unwrap(),"1-Test.txt");for p in ["../x.txt","history/states/../x.txt","history/states/a\\b.txt","history/states/C:x.txt"]{assert!(filename(p).is_err());}}
 #[test]fn export_preserves_original_and_rejects_stale(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let root=std::env::temp_dir().join(format!("hoi4-export-test-{}-{stamp}",std::process::id()));
  let game=root.join("game");let data=root.join("app");fs::create_dir_all(&data).unwrap();let source=game.join("history/states/1-Test.txt");fs::create_dir_all(source.parent().unwrap()).unwrap();fs::write(&source,"state={id=1 manpower=10 provinces={10}}").unwrap();
  let change=|original:&str|StateChange{source:"history/states/1-Test.txt".into(),original:original.into(),modified:"state={id=1 manpower=20 provinces={10}}".into(),state_id:1,new_file:false,deleted:false,names:vec![]};
  assert!(export(&data,&game,false,||Ok(()),vec![change("stale")],vec![],vec![],None,None,vec![],vec![],vec![],vec![],vec![],None,vec![],vec![],vec![],vec![],vec![],None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None).is_err());let p=PathBuf::from(export(&data,&game,false,||Ok(()),vec![change("state={id=1 manpower=10 provinces={10}}")],vec![],vec![],None,None,vec![],vec![],vec![],vec![],vec![],None,vec![],vec![],vec![],vec![],vec![],None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None,None).unwrap());
  let slug=p.file_name().unwrap().to_str().unwrap();assert_eq!(fs::read_to_string(p.join(slug).join("history/states/1-Test.txt")).unwrap(),"state={id=1 manpower=20 provinces={10}}");
  assert_eq!(fs::read_to_string(&source).unwrap(),"state={id=1 manpower=10 provinces={10}}");assert!(p.join(format!("{slug}.mod")).is_file());fs::remove_dir_all(root).unwrap();
 }
}

#[cfg(test)]
mod generic_gfx_tests{
 use super::*;
 #[test]fn standalone_sprite_requires_exact_existing_texture_and_unique_name(){
  let root=std::env::temp_dir().join(format!("hoi4-gfx-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();fs::write(root.join("gfx/a.dds"),b"fixture").unwrap();
  let root=fs::canonicalize(root).unwrap();let (text,digest)=prepare_generic_gfx(&root,"GFX_new","gfx/a.dds").unwrap();assert!(text.contains("texturefile = \"gfx/a.dds\""));assert_eq!(digest.len(),64);
  assert!(prepare_generic_gfx(&root,"GFX_new","gfx/A.dds").is_err());assert!(prepare_generic_gfx(&root,"GFX_bad name","gfx/a.dds").is_err());assert!(prepare_generic_gfx(&root,"GFX_new","gfx/missing.dds").is_err());
  fs::write(root.join("interface/base.gfx"),"spriteTypes={spriteType={name=GFX_NEW}}").unwrap();assert!(prepare_generic_gfx(&root,"GFX_new","gfx/a.dds").is_err());
  fs::remove_file(root.join("interface/base.gfx")).unwrap();fs::write(root.join(GENERATED_GFX_PATH),"spriteTypes={}").unwrap();assert!(prepare_generic_gfx(&root,"GFX_new","gfx/a.dds").is_err());fs::remove_dir_all(root).unwrap();
 }
}

#[cfg(test)]
mod generic_replacement_tests{use super::*;
 #[test]fn replacement_pins_source_and_preserves_other_bytes(){let root=std::env::temp_dir().join(format!("hoi4-gfx-replace-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();fs::write(root.join("gfx/a.dds"),b"a").unwrap();fs::write(root.join("gfx/b.dds"),b"b").unwrap();let root=fs::canonicalize(root).unwrap();let path="interface/a.gfx";let raw="spriteTypes={ # keep\r\n spriteType={name=\"GFX_A\" texturefile=\"gfx/a.dds\" noOfFrames=1} spriteType={name=\"GFX_B\" texturefile=\"gfx/a.dds\"}}";fs::write(root.join(path),raw).unwrap();let(text,_)=prepare_generic_replacement(&root,"GFX_A","gfx/b.dds",path,raw).unwrap();assert_eq!(text,raw.replacen("gfx/a.dds","gfx/b.dds",1));assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);assert!(prepare_generic_replacement(&root,"GFX_A","gfx/b.dds",path,&format!("{raw} ")).is_err());fs::write(root.join("interface/duplicate.gfx"),"spriteTypes={spriteType={name=GFX_A}}").unwrap();assert!(prepare_generic_replacement(&root,"GFX_A","gfx/b.dds",path,raw).is_err());fs::remove_dir_all(root).unwrap();}
}

#[cfg(test)]
mod integrated_gfx_tests{use super::*;
 #[test]fn imported_sprite_includes_texture_and_checks_collision(){let root=std::env::temp_dir().join(format!("hoi4-import-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();let root=fs::canonicalize(root).unwrap();let name="GFX_editor_import_test";let texture="gfx/hoi4_editor_import_test.tga";let mut bytes=vec![0;22];bytes[2]=2;bytes[12]=1;bytes[14]=1;bytes[16]=32;bytes[17]=8;let expected=format!("spriteTypes = {{\n\tspriteType = {{\n\t\tname = \"{name}\"\n\t\ttexturefile = \"{texture}\"\n\t}}\n}}\n");let(_,_,digest)=imported_gfx_plan(&root,name,texture,&expected,None,&bytes).unwrap();let d=GenericGfxDraft{name:name.into(),texture:texture.into(),expected,replacement:None,digest,imported:Some(bytes.clone())};let files=integrated_gfx_files(&root,std::slice::from_ref(&d)).unwrap();assert_eq!(files.len(),2);assert_eq!(files[1],(texture.into(),bytes.clone()));fs::write(root.join(texture),&bytes).unwrap();assert!(integrated_gfx_files(&root,&[d]).is_err());fs::remove_dir_all(root).unwrap();}
 #[test]fn integrated_gfx_pins_texture_digest_and_rejects_reserved_namespace(){let root=std::env::temp_dir().join(format!("hoi4-integrated-gfx-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();fs::write(root.join("gfx/a.dds"),b"a").unwrap();let root=fs::canonicalize(root).unwrap();let (expected,digest)=prepare_generic_gfx(&root,"GFX_demo","gfx/a.dds").unwrap();let draft=GenericGfxDraft{name:"GFX_demo".into(),texture:"gfx/a.dds".into(),expected,digest,replacement:None,imported:None};let files=integrated_gfx_files(&root,std::slice::from_ref(&draft)).unwrap();assert_eq!(files[0].0,GENERATED_GFX_PATH);assert!(integrated_gfx_plan(&root,"GFX_ideology_demo","gfx/a.dds",&draft.expected,None,None).is_err());let mut collision=files.clone();collision.extend(files);assert!(crate::export_package::validate_plan("hoi4_fixture_123",&collision).is_err());fs::write(root.join("gfx/a.dds"),b"b").unwrap();assert!(integrated_gfx_files(&root,&[draft]).is_err());fs::remove_dir_all(root).unwrap();}
}

#[cfg(test)]
mod multi_gfx_tests{use super::*;
 #[test]fn multiple_replacements_merge_disjoint_original_spans_and_new_sprites(){let root=std::env::temp_dir().join(format!("hoi4-multi-gfx-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();for p in ["a","b","c"]{fs::write(root.join(format!("gfx/{p}.dds")),p.as_bytes()).unwrap();}let root=fs::canonicalize(root).unwrap();let path="interface/a.gfx";let raw="spriteTypes={ # preserve\r\n spriteType={name=GFX_A texturefile=\"gfx/a.dds\"} spriteType={name=GFX_B texturefile=\"gfx/a.dds\"}}";fs::write(root.join(path),raw).unwrap();let make=|name:&str,texture:&str,replace:bool|{let replacement=replace.then(||GenericGfxReplacement{path:path.into(),original:raw.into()});let(expected,digest)=if replace{prepare_generic_replacement(&root,name,texture,path,raw).unwrap()}else{prepare_generic_gfx(&root,name,texture).unwrap()};GenericGfxDraft{name:name.into(),texture:texture.into(),expected,replacement,digest,imported:None}};let drafts=vec![make("GFX_B","gfx/c.dds",true),make("GFX_A","gfx/b.dds",true),make("GFX_new2","gfx/a.dds",false),make("GFX_new1","gfx/b.dds",false)];let files=integrated_gfx_files(&root,&drafts).unwrap();assert_eq!(files.len(),2);assert_eq!(String::from_utf8_lossy(&files[0].1),raw.replacen("gfx/a.dds","gfx/b.dds",1).rsplit_once("gfx/a.dds").map(|(a,b)|format!("{a}gfx/c.dds{b}")).unwrap());let generated=String::from_utf8_lossy(&files[1].1);assert!(generated.find("GFX_new1").unwrap()<generated.find("GFX_new2").unwrap());assert!(integrated_gfx_files(&root,&[make("GFX_new1","gfx/a.dds",false),make("GFX_new1","gfx/b.dds",false)]).is_err());fs::write(root.join("gfx/c.dds"),b"changed").unwrap();assert!(integrated_gfx_files(&root,&drafts).is_err());assert_eq!(fs::read_to_string(root.join(path)).unwrap(),raw);fs::remove_dir_all(root).unwrap();}
}

#[cfg(test)]
mod malformed_generic_gfx_tests{use super::*;
 #[test]fn unrelated_malformed_gfx_does_not_prevent_exact_replacement(){let root=std::env::temp_dir().join(format!("hoi4-malformed-gfx-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();fs::write(root.join("gfx/a.dds"),b"a").unwrap();fs::write(root.join("gfx/b.dds"),b"b").unwrap();let root=fs::canonicalize(root).unwrap();let path="interface/a.gfx";let raw="spriteTypes={spriteType={name=GFX_A texturefile=\"gfx/a.dds\"}}";fs::write(root.join(path),raw).unwrap();let malformed=root.join("interface/malformed.gfx");fs::write(&malformed,"spriteTypes={spriteType={name=GFX_other texturefile=\"unclosed").unwrap();assert!(prepare_generic_replacement(&root,"GFX_A","gfx/b.dds",path,raw).is_ok());fs::write(&malformed,"spriteTypes={spriteType={name=GFX_A texturefile=\"unclosed").unwrap();assert!(prepare_generic_replacement(&root,"GFX_A","gfx/b.dds",path,raw).is_err());fs::remove_dir_all(root).unwrap();}
}

#[cfg(test)]
mod content_package_conflict_tests{
 use super::*;
 fn file(path:&str,raw:&str)->(String,Vec<u8>){(path.into(),raw.as_bytes().to_vec())}

 #[test]fn mixed_case_sprite_declarations_resolve_and_preserve_replacement_spans(){
  let root=std::env::temp_dir().join(format!("hoi4-mixed-case-sprite-{}-{}",std::process::id(),SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("gfx")).unwrap();fs::create_dir_all(root.join("interface")).unwrap();
  let raw="SpriteTypes={ SpriteType={ name=\"GFX_focus_example\" texturefile=\"gfx/a.dds\" } }";
  fs::write(root.join("gfx/a.dds"),b"a").unwrap();fs::write(root.join("interface/mixed.gfx"),raw).unwrap();
  let root=fs::canonicalize(root).unwrap();
  let (a,b)=generic_replacement_span(raw,"GFX_focus_example").unwrap().unwrap();assert_eq!(&raw[a..b],"\"gfx/a.dds\"");
  let names=HashSet::from(["GFX_focus_example".to_owned()]);verify_content_sprites(&root,&names).unwrap();
  fs::write(root.join("interface/duplicate.gfx"),"spriteTypes={spriteType={name=GFX_focus_example texturefile=\"gfx/a.dds\"}}").unwrap();
  assert!(verify_content_sprites(&root,&names).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn content_package_conflicts_are_scoped_to_changed_keys_and_generated_sprites(){
  let loc="localisation/english/test_focus_l_english.yml";
  let other="localisation/english/replace/editor_l_english.yml";
  let gfx="interface/editor.gfx";
  let keys=vec![("english".into(),"new_focus".into(),loc.into())];
  let sprites=HashSet::from(["GFX_new".into()]);
  let files=vec![file(loc,"\u{feff}l_english:\n new_focus:0 \"New\"\n unrelated:0 \"Old\"\n"),file(other,"l_english:\n unrelated:0 \"Other\"\n"),file(gfx,"spriteTypes={spriteType={name=\"GFX_new\" texturefile=\"gfx/a.dds\"}}")];
  assert!(validate_content_package_conflicts(&files,&keys,&sprites).is_ok());
  let mut bad=files.clone();bad[1]=file(other,"l_english:\n NEW_FOCUS:0 \"Collision\"\n");
  assert!(validate_content_package_conflicts(&bad,&keys,&sprites).is_err());
  let mut bad=files.clone();bad.push(file("interface/other.gfx","spriteTypes={spriteType={name=\"gfx_NEW\" texturefile=\"gfx/b.dds\"}}"));
  assert!(validate_content_package_conflicts(&bad,&keys,&sprites).is_err());
  let mut bad=files.clone();bad.pop();assert!(validate_content_package_conflicts(&bad,&keys,&sprites).is_err());
  let mut bad=files.clone();bad[0]=file(loc,"l_english:\n unrelated:0 \"Old\"\n");assert!(validate_content_package_conflicts(&bad,&keys,&sprites).is_err());
  let mut other_language=files.clone();other_language.push(file("localisation/korean/test_l_korean.yml","l_korean:\n new_focus:0 \"새로운 중점\"\n"));
  assert!(validate_content_package_conflicts(&other_language,&keys,&sprites).is_ok());
 }
}
