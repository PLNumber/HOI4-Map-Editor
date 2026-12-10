//! Immutable local draft checkpoints. Reading a checkpoint is not authorizing restoration.
use serde::{Serialize,Deserialize};
use serde_json::Value;
use sha2::{Digest,Sha256};
use std::{fs,io::{Read,Write},path::Path,sync::Mutex,time::{SystemTime,UNIX_EPOCH}};
const MAX_BYTES:usize=128*1024*1024;
const SCHEMA:&str="hoi4-project-checkpoint/1";
static LOCK:Mutex<()>=Mutex::new(());
#[derive(Serialize,Deserialize)]
#[serde(deny_unknown_fields)]
struct Envelope{schema:String,map_fingerprint:String,payload:String}
#[derive(Serialize)]
pub struct SavedCheckpoint{id:String,bytes:usize}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn hex(bytes:&[u8])->String{bytes.iter().map(|b|format!("{b:02x}")).collect()}
fn digest(bytes:&[u8])->String{hex(&Sha256::digest(bytes))}
fn validate_payload(payload:&str)->Result<(),String>{
 if payload.len()>MAX_BYTES{return Err("Checkpoint exceeds size limit".into());}
 let value:Value=serde_json::from_str(payload).map_err(err)?;
 let map=value.as_object().ok_or("Checkpoint payload must be an object")?;
 // Same payload as the native export request, including explicitly empty domains.
 let arrays=["changes","definitionChanges","pixelChanges","regionChanges","transportChanges","environmentChanges","placementChanges","countryChanges","countryNames","countryCultures","countryFlags","countryPolitics","countryReferences","newCountry","ideologyDrafts","ideologyColorEdits","ideologyLocEdits","ideologyTypeExtensions","ideologyRuleEdits","ideologyModifierEdits","ideologyIcons","ideologyAttributeEdits","ideologyFactionNames","characterDrafts","countryTraitDrafts","unitTraitDrafts","originalCharacterDrafts"];
 let optional=["newProvince","mergedProvince","countryColor","advisorCategory"];
 let gfx=map.get("gfxEdits");if gfx.is_some_and(|v|!v.as_array().is_some_and(|a|!a.is_empty()&&a.len()<=16&&a.iter().all(Value::is_object))){return Err("Invalid GFX checkpoint shape".into());}
 let content=map.get("contentEdits");if content.is_some_and(|v|!v.as_array().is_some_and(|a|!a.is_empty()&&a.len()<=32&&a.iter().all(Value::is_object))){return Err("Invalid content checkpoint shape".into());}
 let scripts=map.get("sharedScriptEdits");if scripts.is_some_and(|v|!v.as_array().is_some_and(|a|!a.is_empty()&&a.len()<=16&&a.iter().all(Value::is_object))){return Err("Invalid shared script checkpoint shape".into());}
 if map.len()!=arrays.len()+optional.len()+(if gfx.is_some(){1}else{0})+(if content.is_some(){1}else{0})+(if scripts.is_some(){1}else{0})||arrays.iter().any(|k|!map.get(*k).is_some_and(Value::is_array))||optional.iter().any(|k|!map.get(*k).is_some_and(|v|v.is_null()||v.is_object())){return Err("Unsupported checkpoint payload shape".into());}
 Ok(())
}
fn valid_id(id:&str)->bool{
 let Some((stamp,hash))=id.split_once('-') else{return false;};
 stamp.len()==39&&stamp.bytes().all(|b|b.is_ascii_digit())&&hash.len()==64&&hash.bytes().all(|b|b.is_ascii_digit()||(b'a'..=b'f').contains(&b))
}
#[derive(Serialize)]
pub struct CheckpointEntry{id:String,bytes:u64,created_ms:u64}
#[derive(Serialize)]
pub struct CheckpointList{entries:Vec<CheckpointEntry>,skipped:usize,truncated:bool}
fn list_at(dir:&Path)->Result<CheckpointList,String>{
 let mut entries=Vec::new();let mut skipped=0usize;
 // Listing is metadata only. A matching filename is not proof of integrity.
 for (i,item) in fs::read_dir(dir).map_err(err)?.enumerate(){
  if i>=100_000{return Err("Checkpoint directory entry limit exceeded".into());}
  let item=item.map_err(err)?;let name=item.file_name();let Some(name)=name.to_str()else{skipped+=1;continue;};
  let Some(id)=name.strip_suffix(".json")else{continue;};
  if !valid_id(id){skipped+=1;continue;}
  let m=fs::symlink_metadata(item.path()).map_err(err)?;
  if !m.is_file()||m.file_type().is_symlink()||m.len()>MAX_BYTES as u64{skipped+=1;continue;}
  let Some(ms)=id.split_once('-').and_then(|(s,_)|s.parse::<u128>().ok()).and_then(|n|u64::try_from(n/1_000_000).ok()).filter(|n|*n<=8_640_000_000_000_000)else{skipped+=1;continue;};
  entries.push(CheckpointEntry{id:id.into(),bytes:m.len(),created_ms:ms});
 }
 entries.sort_unstable_by(|a,b|b.id.cmp(&a.id));let truncated=entries.len()>500;entries.truncate(500);
 Ok(CheckpointList{entries,skipped,truncated})
}
#[tauri::command]
pub async fn list_project_checkpoints()->Result<CheckpointList,String>{
 tauri::async_runtime::spawn_blocking(||{let _lock=LOCK.lock().map_err(err)?;let(data,source,_)=crate::vanilla_loader::checkpoint_roots()?;let dir=crate::vanilla_loader::output_dir(&data,&source,"project-checkpoints")?;list_at(&dir)}).await.map_err(err)?
}
fn save_at(dir:&Path,map_fingerprint:&str,payload:String)->Result<SavedCheckpoint,String>{
 validate_payload(&payload)?;
 let bytes=serde_json::to_vec(&Envelope{schema:SCHEMA.into(),map_fingerprint:map_fingerprint.into(),payload}).map_err(err)?;
 if bytes.len()>MAX_BYTES{return Err("Encoded checkpoint exceeds size limit".into());}
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_nanos();
 let id=format!("{stamp:039}-{}",digest(&bytes));let target=dir.join(format!("{id}.json"));
 let temp=dir.join(format!(".{id}.{}.tmp",std::process::id()));
 let mut file=fs::OpenOptions::new().create_new(true).write(true).open(&temp).map_err(err)?;
 let result=file.write_all(&bytes).and_then(|_|file.sync_all());drop(file);
 // Publish using a no-overwrite hard link. Unsupported filesystems fail without destroying earlier checkpoints.
 let result=result.and_then(|_|fs::hard_link(&temp,&target));let _=fs::remove_file(&temp);
 result.map_err(err)?;Ok(SavedCheckpoint{id,bytes:bytes.len()})
}
fn read_at(dir:&Path,map_fingerprint:&str,id:&str)->Result<String,String>{
 if !valid_id(id){return Err("Invalid checkpoint ID".into());}
 let p=dir.join(format!("{id}.json"));let metadata=fs::symlink_metadata(&p).map_err(err)?;
 if !metadata.is_file()||metadata.file_type().is_symlink()||metadata.len()>MAX_BYTES as u64||fs::canonicalize(&p).map_err(err)?!=p{return Err("Unsafe checkpoint file".into());}
 let mut bytes=Vec::new();fs::File::open(&p).map_err(err)?.take(MAX_BYTES as u64+1).read_to_end(&mut bytes).map_err(err)?;
 if bytes.len()>MAX_BYTES||!id.ends_with(&digest(&bytes)){return Err("Checkpoint checksum mismatch".into());}
 let env:Envelope=serde_json::from_slice(&bytes).map_err(err)?;
 if env.schema!=SCHEMA||env.map_fingerprint!=map_fingerprint{return Err("Checkpoint schema or map source mismatch".into());}
 validate_payload(&env.payload)?;Ok(env.payload)
}
#[tauri::command]
pub async fn save_project_checkpoint(payload:String)->Result<SavedCheckpoint,String>{
 tauri::async_runtime::spawn_blocking(move||{let _lock=LOCK.lock().map_err(err)?;let(data,source,fingerprint)=crate::vanilla_loader::checkpoint_roots()?;let dir=crate::vanilla_loader::output_dir(&data,&source,"project-checkpoints")?;save_at(&dir,&fingerprint,payload)}).await.map_err(err)?
}
#[tauri::command]
pub async fn read_project_checkpoint(id:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{let _lock=LOCK.lock().map_err(err)?;let(data,source,fingerprint)=crate::vanilla_loader::checkpoint_roots()?;let dir=crate::vanilla_loader::output_dir(&data,&source,"project-checkpoints")?;read_at(&dir,&fingerprint,&id)}).await.map_err(err)?
}
// Read-only native preflight for file domains whose authoring validation needs exact
// raster topology and baseline placement files. Never exports or writes a mod.
fn validate_restore_map_files(source:&Path,payload:&str)->Result<(),String>{
 let v:Value=serde_json::from_str(payload).map_err(err)?;
 if v.get("sharedScriptEdits").is_some(){let mut base=v.clone();base.as_object_mut().ok_or("Invalid checkpoint")?.remove("sharedScriptEdits");if base.as_object().unwrap().values().any(|v|!v.is_null()&&!v.as_array().is_some_and(|a|a.is_empty())){validate_restore_map_files(source,&base.to_string())?;}return crate::mod_export::validate_checkpoint_composite(source,&v);}
 if v.get("contentEdits").is_some(){let mut base=v.clone();base.as_object_mut().ok_or("Invalid checkpoint")?.remove("contentEdits");if base.as_object().unwrap().values().any(|v|!v.is_null()&&!v.as_array().is_some_and(|a|a.is_empty())){validate_restore_map_files(source,&base.to_string())?;}return crate::mod_export::validate_checkpoint_composite(source,&v);}
 if v.get("gfxEdits").is_some(){let mut base=v.clone();base.as_object_mut().ok_or("Invalid checkpoint")?.remove("gfxEdits");if base.as_object().unwrap().values().any(|v|!v.is_null()&&!v.as_array().is_some_and(|a|a.is_empty())){validate_restore_map_files(source,&base.to_string())?;}return crate::mod_export::validate_checkpoint_composite(source,&v);}
 let country_keys=["countryChanges","countryColor","countryNames","countryCultures","countryFlags","countryPolitics","countryReferences"];
 let active=|value:&Value|!value.is_null()&&!value.as_array().is_some_and(|a|a.is_empty());
 let trait_keys=["countryTraitDrafts","unitTraitDrafts","advisorCategory"];
 let ideology_group=["ideologyDrafts","ideologyColorEdits","ideologyLocEdits","ideologyTypeExtensions","ideologyRuleEdits","ideologyModifierEdits","ideologyAttributeEdits","ideologyIcons","ideologyFactionNames"];
 let map_group=["changes","definitionChanges","pixelChanges","newProvince","mergedProvince","regionChanges","transportChanges","environmentChanges","placementChanges"];
 let character_active=active(&v["characterDrafts"])||active(&v["originalCharacterDrafts"]);
 let country_active=country_keys.iter().any(|key|(*key!="countryReferences"||!character_active)&&active(&v[*key]));
 let creation_active=active(&v["newCountry"]);
 let map_active=map_group.iter().any(|key|(!creation_active||*key!="changes")&&active(&v[*key]))||(creation_active&&crate::mod_export::checkpoint_has_independent_states(&v)?);
 let domains=[country_active,character_active,trait_keys.iter().any(|key|active(&v[*key])),ideology_group.iter().any(|key|active(&v[*key])),map_active,creation_active].into_iter().filter(|x|*x).count();
 if domains>1{
  if active(&v["newProvince"])||active(&v["mergedProvince"]){
   // Keep the stricter isolated identity validator: exact single state and region
   // records, exact native split/merge plan, and no other map operations.
   let fields=v.as_object().ok_or("Invalid composite checkpoint")?;
   let isolated:serde_json::Map<String,Value>=fields.iter().map(|(k,val)|(k.clone(),if map_group.contains(&k.as_str()){val.clone()}else if val.is_array(){Value::Array(vec![])}else{Value::Null})).collect();
   validate_restore_map_files(source,&Value::Object(isolated).to_string())?;
  }
  return crate::mod_export::validate_checkpoint_composite(source,&v);
 }
 if trait_keys.iter().any(|key|active(&v[*key])){
  let fields=v.as_object().ok_or("Invalid trait checkpoint")?;
  if fields.iter().any(|(key,value)|!trait_keys.contains(&key.as_str())&&active(value)){return Err("Restore traits separately from unrelated edits".into());}
  return crate::mod_export::validate_checkpoint_traits(source,&v);
 }
 if active(&v["characterDrafts"])||active(&v["originalCharacterDrafts"]){
  let fields=v.as_object().ok_or("Invalid character checkpoint")?;
  if fields.iter().any(|(key,value)|!matches!(key.as_str(),"characterDrafts"|"originalCharacterDrafts"|"countryReferences")&&active(value)){return Err("Restore characters separately from unrelated edits".into());}
  return crate::mod_export::validate_checkpoint_characters(source,&v);
 }
 let ideology_keys=["ideologyDrafts","ideologyColorEdits","ideologyLocEdits","ideologyTypeExtensions","ideologyRuleEdits","ideologyModifierEdits","ideologyAttributeEdits","ideologyIcons","ideologyFactionNames"];
 if ideology_keys.iter().any(|key|active(&v[*key])){
  let fields=v.as_object().ok_or("Invalid ideology checkpoint")?;
  if fields.iter().any(|(key,value)|!ideology_keys.contains(&key.as_str())&&active(value)){return Err("Restore ideologies separately from unrelated edits".into());}
  return crate::mod_export::validate_checkpoint_ideologies(source,&v);
 }
 if active(&v["newCountry"]){
  let fields=v.as_object().ok_or("Invalid new country checkpoint")?;
  if fields.iter().any(|(key,value)|!matches!(key.as_str(),"newCountry"|"changes")&&active(value)){return Err("Restore new countries separately from unrelated edits".into());}
  let plans:Vec<crate::mod_export::NewCountryPlan>=serde_json::from_value(v["newCountry"].clone()).map_err(err)?;
  let changes:Vec<crate::mod_export::StateChange>=serde_json::from_value(v["changes"].clone()).map_err(err)?;
  return crate::mod_export::validate_checkpoint_new_countries(source,&plans,&changes);
 }
 if country_keys.iter().any(|key|active(&v[*key])){
  let fields=v.as_object().ok_or("Invalid country checkpoint")?;
  if fields.iter().any(|(key,value)|!country_keys.contains(&key.as_str())&&active(value)){return Err("Restore country properties separately from other domains".into());}
  use crate::mod_export::{CountryCapitalChange,CountryColorDraft,CountryNameEdit,CountryCultureDraft,country_capital_files,country_color_file,add_country_names,country_culture_files,CountryPoliticsDraft,CountryReferenceDraft,merge_country_politics,merge_country_references};
  let capitals:Vec<CountryCapitalChange>=serde_json::from_value(v["countryChanges"].clone()).map_err(err)?;
  let color:Option<CountryColorDraft>=serde_json::from_value(v["countryColor"].clone()).map_err(err)?;
  let names:Vec<CountryNameEdit>=serde_json::from_value(v["countryNames"].clone()).map_err(err)?;
  let cultures:Vec<CountryCultureDraft>=serde_json::from_value(v["countryCultures"].clone()).map_err(err)?;
  let flags:Vec<crate::country_flags::FlagSet>=serde_json::from_value(v["countryFlags"].clone()).map_err(err)?;
  let politics:Vec<CountryPoliticsDraft>=serde_json::from_value(v["countryPolitics"].clone()).map_err(err)?;
  let references:Vec<CountryReferenceDraft>=serde_json::from_value(v["countryReferences"].clone()).map_err(err)?;
  let mut histories=country_capital_files(source,&[],&capitals)?;
  merge_country_politics(source,&politics,&[],&mut histories)?;
  merge_country_references(source,&references,&mut histories,&[],&mut std::collections::BTreeMap::new())?;
  if let Some(draft)=color.as_ref(){country_color_file(source,draft)?;}
  add_country_names(source,&names,&mut std::collections::BTreeMap::new())?;
  country_culture_files(source,&cultures)?;
  crate::country_flags::prepare(source,&flags)?;
  return Ok(());
 }
 let transport:Vec<crate::transport_edit::TransportChange>=serde_json::from_value(v["transportChanges"].clone()).map_err(err)?;
 let placement:Vec<crate::placement_edit::PlacementChange>=serde_json::from_value(v["placementChanges"].clone()).map_err(err)?;
 let environment:Vec<crate::environment::EnvironmentChange>=serde_json::from_value(v["environmentChanges"].clone()).map_err(err)?;
 let pixels:Vec<crate::province_raster::PixelChange>=serde_json::from_value(v["pixelChanges"].clone()).map_err(err)?;
 if !v["newProvince"].is_null()||!v["mergedProvince"].is_null(){
  if !v["newProvince"].is_null()&&!v["mergedProvince"].is_null(){return Err("Multiple province identity changes unsupported".into());}
  let fields=v.as_object().ok_or("Invalid province identity checkpoint")?;
  for (key,value) in fields{if !matches!(key.as_str(),"newProvince"|"mergedProvince"|"changes"|"regionChanges")&&!(value.is_null()||value.as_array().is_some_and(|a|a.is_empty())){return Err("Restore province identity separately from other changes".into());}}
  if !v["changes"].as_array().is_some_and(|a|a.len()==1)||!v["regionChanges"].as_array().is_some_and(|a|a.len()==1){return Err("Expected exactly one state and region change".into());}
  if !v["newProvince"].is_null(){
   let plan:crate::province_create::SplitPlan=serde_json::from_value(v["newProvince"].clone()).map_err(err)?;
   let prepared=crate::province_create::prepare(source,plan.source,plan.state,plan.region,&plan.rect)?;
   if serde_json::to_value(&prepared.plan).map_err(err)?!=v["newProvince"]{return Err("Stale split plan".into());}
   if v["changes"][0]["source"].as_str()!=Some(prepared.state_file.0.as_str())||v["changes"][0]["modified"].as_str()!=Some(prepared.state_file.1.as_str())||v["regionChanges"][0]["source"].as_str()!=Some(prepared.region_file.0.as_str())||v["regionChanges"][0]["modified"].as_str()!=Some(prepared.region_file.1.as_str()){return Err("Split membership differs from native plan".into());}
  }else{
   let plan:crate::province_create::MergePlan=serde_json::from_value(v["mergedProvince"].clone()).map_err(err)?;
   let prepared=crate::province_create::prepare_merge(source,plan.source,plan.target,plan.state,plan.region)?;
   if serde_json::to_value(&prepared.plan).map_err(err)?!=v["mergedProvince"]{return Err("Stale merge plan".into());}
   if v["regionChanges"][0]["source"].as_str()!=Some(prepared.region_file.0.as_str())||v["regionChanges"][0]["modified"].as_str()!=Some(prepared.region_file.1.as_str()){return Err("Merge region differs from native plan".into());}
  }
  return Ok(());
 }
 if !pixels.is_empty()&&(!transport.is_empty()||!placement.is_empty()){return Err("Raster restore cannot coexist with transport or placement".into());}
 crate::province_raster::export_bytes(source,&pixels)?;
 crate::transport_edit::prepare(source,&transport)?;
 crate::placement_edit::prepare(source,&placement)?;
 crate::environment::prepare_edits(source,&environment)?;
 Ok(())
}
#[tauri::command]
pub async fn read_project_checkpoint_for_restore(id:String)->Result<String,String>{
 tauri::async_runtime::spawn_blocking(move||{
  let _lock=LOCK.lock().map_err(err)?;
  let(data,source,fingerprint)=crate::vanilla_loader::checkpoint_roots()?;
  let dir=crate::vanilla_loader::output_dir(&data,&source,"project-checkpoints")?;
  let payload=read_at(&dir,&fingerprint,&id)?;
  let value:Value=serde_json::from_str(&payload).map_err(err)?;
  if !value.as_object().is_some_and(|m|m.values().any(|v|!v.is_null()&&!v.as_array().is_some_and(|a|a.is_empty()))){return Err("Empty checkpoint".into());}
  validate_restore_map_files(&source,&payload)?;
  let(_,source_after,fingerprint_after)=crate::vanilla_loader::checkpoint_roots()?;
  if source_after!=source||fingerprint_after!=fingerprint{return Err("Source changed during checkpoint verification".into());}
  Ok(payload)
 }).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 fn payload()->String{let mut map=serde_json::Map::new();for key in ["changes","definitionChanges","pixelChanges","regionChanges","transportChanges","environmentChanges","placementChanges","countryChanges","countryNames","countryCultures","countryFlags","countryPolitics","countryReferences","newCountry","ideologyDrafts","ideologyColorEdits","ideologyLocEdits","ideologyTypeExtensions","ideologyRuleEdits","ideologyModifierEdits","ideologyIcons","ideologyAttributeEdits","ideologyFactionNames","characterDrafts","countryTraitDrafts","unitTraitDrafts","originalCharacterDrafts"]{map.insert(key.into(),Value::Array(vec![]));}for key in ["newProvince","mergedProvince","countryColor","advisorCategory"]{map.insert(key.into(),Value::Null);}serde_json::to_string(&map).unwrap()}
 #[test]fn shared_script_checkpoint_shape_and_stale_guard(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let dir=std::env::temp_dir().join(format!("hoi4-checkpoint-shared-{}-{stamp}",std::process::id()));fs::create_dir(&dir).unwrap();let dir=fs::canonicalize(dir).unwrap();
  let mut v:Value=serde_json::from_str(&payload()).unwrap();
  v["sharedScriptEdits"]=serde_json::json!([{"kind":"replace","request":{"path":"common/scripted_effects/test.txt","id":"test_effect","original":"test_effect = {}","replacement":"test_effect = { x = yes }","expected":"test_effect = { x = yes }"}}]);
  let raw=v.to_string();assert!(validate_payload(&raw).is_ok());let saved=save_at(&dir,"test-source",raw.clone()).unwrap();assert_eq!(read_at(&dir,"test-source",&saved.id).unwrap(),raw);
  assert!(validate_restore_map_files(&dir,&raw).is_err());
  v["sharedScriptEdits"]=serde_json::json!([]);assert!(validate_payload(&v.to_string()).is_err());fs::remove_dir_all(dir).unwrap();
 }
 #[test]fn checkpoint_round_trip_rejects_tampering_and_wrong_source(){
  let stamp=SystemTime::now().duration_since(UNIX_EPOCH).unwrap().as_nanos();
  let dir=std::env::temp_dir().join(format!("hoi4-checkpoint-test-{}-{stamp}",std::process::id()));fs::create_dir(&dir).unwrap();let dir=fs::canonicalize(dir).unwrap();
  let raw=payload();assert!(validate_restore_map_files(&dir,&raw).is_ok());
  let mut invalid:Value=serde_json::from_str(&raw).unwrap();invalid["transportChanges"]=serde_json::json!([{"path":"../bad","original":"x","modified":"y"}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid=serde_json::from_str(&raw).unwrap();invalid["newProvince"]=serde_json::json!({});assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid=serde_json::from_str(&raw).unwrap();invalid["newCountry"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid["countryNames"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid=serde_json::from_str(&raw).unwrap();invalid["ideologyDrafts"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid["countryNames"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid=serde_json::from_str(&raw).unwrap();invalid["characterDrafts"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid["ideologyDrafts"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid=serde_json::from_str(&raw).unwrap();invalid["countryTraitDrafts"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  invalid["characterDrafts"]=serde_json::json!([{}]);assert!(validate_restore_map_files(&dir,&invalid.to_string()).is_err());
  let a=save_at(&dir,"source-a",raw.clone()).unwrap();let b=save_at(&dir,"source-a",raw.clone()).unwrap();
  assert_ne!(a.id,b.id);assert_eq!(read_at(&dir,"source-a",&a.id).unwrap(),raw);
  fs::write(dir.join("invalid.json"),b"bad").unwrap();fs::write(dir.join(".unfinished.tmp"),b"partial").unwrap();
  let listing=list_at(&dir).unwrap();assert_eq!(listing.entries.len(),2);assert_eq!(listing.skipped,1);assert_eq!(listing.entries[0].id,b.id);assert!(!listing.truncated);
  assert!(read_at(&dir,"source-b",&a.id).is_err());assert!(read_at(&dir,"source-a","../outside").is_err());assert!(save_at(&dir,"source-a","{}".into()).is_err());
  fs::write(dir.join(format!("{}.json",a.id)),b"damaged").unwrap();assert!(read_at(&dir,"source-a",&a.id).is_err());assert_eq!(read_at(&dir,"source-a",&b.id).unwrap(),raw);fs::remove_dir_all(dir).unwrap();
 }
}
