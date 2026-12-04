//! Independent, bounded land OOB reconstruction for newly created countries.
use std::{collections::{HashSet,BTreeMap},fs,path::Path};
use crate::mod_export::{clone_fields,clone_label,direct_plain_block,reference_children,reference_id,oob_catalog,oob_id};

fn unit_catalog(source:&Path)->Result<HashSet<String>,String>{
 // The equipment subdirectory is not a sub-unit definition directory.
 let requested=source.join("common/units");let folder=fs::canonicalize(&requested).map_err(|e|e.to_string())?;
 if !folder.starts_with(source)||!folder.is_dir()||fs::symlink_metadata(&requested).map_err(|e|e.to_string())?.file_type().is_symlink(){return Err("Invalid sub-unit source directory".into());}
 let mut ids:BTreeMap<String,Vec<String>>=BTreeMap::new();let mut filenames=HashSet::new();let mut total=0u64;
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let entry=entry.map_err(|e|e.to_string())?;let path=entry.path();let ty=entry.file_type().map_err(|e|e.to_string())?;
  if ty.is_symlink(){return Err("Linked sub-unit source unsupported".into());}if ty.is_dir(){continue;}
  if !path.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
  let filename=entry.file_name().into_string().map_err(|_|"Non-UTF8 sub-unit filename")?;
  let bytes=entry.metadata().map_err(|e|e.to_string())?.len();total=total.saturating_add(bytes);
  if !ty.is_file()||!filenames.insert(filename.to_ascii_lowercase())||filenames.len()>5000||bytes>16*1024*1024||total>128*1024*1024{return Err("Invalid or excessive sub-unit sources".into());}
  let raw=fs::read_to_string(path).map_err(|e|e.to_string())?;
  let raw=raw.as_str();if let Some((a,b))=direct_plain_block(raw,"sub_units")?{
  for(key,_)in reference_children(&raw[a..b])?{ids.entry(key.to_ascii_lowercase()).or_default().push(key.to_owned());}
 }}
 Ok(ids.into_values().filter(|v|v.len()==1).flatten().collect())
}
fn grid(raw:&str,known:&HashSet<String>,allow_empty:bool)->Result<(),String>{
 let fields=clone_fields(raw)?;
 if fields.len()>1000||(!allow_empty&&fields.is_empty()){return Err("Invalid division template grid size".into());}
 let mut cells=HashSet::new();
 for(key,body,block)in fields{
  if !block||!known.contains(key){return Err(format!("Unknown or ambiguous sub-unit: {key}"));}
  let(mut x,mut y)=(None,None);
  for(k,v,nested)in clone_fields(body)?{
   let n=v.parse::<u32>().ok().filter(|n|*n<=99).ok_or("Unsupported grid coordinate")?;
   if nested{return Err("Nested grid coordinate".into());}
   match k{"x" if x.is_none()=>x=Some(n),"y" if y.is_none()=>y=Some(n),_=>return Err("Unsupported grid field".into())}
  }
  if !cells.insert((x.ok_or("Missing grid x")?,y.ok_or("Missing grid y")?)){return Err("Overlapping division template cells".into());}
 }
 Ok(())
}
fn name(s:&str)->bool{clone_label(s)&&s.starts_with('"')&&s.ends_with('"')&&s.len()>2&&!s.contains(['$','[',']','§'])}
fn template<'a>(body:&'a str,known:&HashSet<String>)->Result<(&'a str,String),String>{
 let mut seen=HashSet::new();let mut label=None;let mut regiments=false;let mut out=String::from("division_template = {\n");
 for(k,v,block)in clone_fields(body)?{
  if !seen.insert(k){return Err(format!("Duplicate template field: {k}"));}
  match k{
   "name" if !block&&name(v)=>label=Some(v),
   "regiments" if block=>{grid(v,known,false)?;regiments=true;},
   "support" if block=>grid(v,known,true)?,
   "priority" if !block&&matches!(v,"0"|"1"|"2")=>{},
   "is_locked" if !block&&matches!(v,"yes"|"no")=>{},
   // Do not inherit the original country's naming group.
   "division_names_group" if !block&&reference_id(v)=>continue,
   _=>return Err(format!("Unsupported division template field: {k}"))
  }
  if block{out.push_str(&format!("\t{k} = {{{v}\n\t}}\n"));}else{out.push_str(&format!("\t{k} = {v}\n"));}
 }
 if !regiments{return Err("Division template regiments missing".into());}
 out.push_str("}\n");Ok((label.ok_or("Division template name missing")?,out))
}
fn division(body:&str,templates:&HashSet<&str>,tag:&str,index:usize,destination:u32)->Result<String,String>{
 let mut seen=HashSet::new();let mut template=None;let mut location=false;let mut factors=String::new();
 for(k,v,block)in clone_fields(body)?{
  if !seen.insert(k){return Err(format!("Duplicate division field: {k}"));}
  match k{
   "name" if !block&&name(v)=>{},
   "division_name" if block=>{
    let mut naming=HashSet::new();for(n,val,nested)in clone_fields(v)?{
     if nested||!naming.insert(n)||!(n=="is_name_ordered"&&matches!(val,"yes"|"no")||n=="name_order"&&val.parse::<u32>().is_ok()||n=="name"&&name(val)){return Err("Unsupported ordered division name".into());}
    }
   },
   "location" if !block&&v.parse::<u32>().is_ok_and(|n|n>0)=>location=true,
   "division_template" if !block&&name(v)&&templates.contains(v)=>template=Some(v),
   "start_experience_factor"|"start_equipment_factor"|"start_manpower_factor" if !block&&v.len()<=20&&v.parse::<f64>().is_ok_and(|n|(0.0..=1.0).contains(&n))=>factors.push_str(&format!("\t\t{k} = {v}\n")),
   _=>return Err(format!("Unsupported or unresolved division field: {k}"))
  }
 }
 if !location{return Err("Original division location missing".into());}
 let template=template.ok_or("Division template reference missing")?;
 Ok(format!("\tdivision = {{\n\t\tname = \"{tag} Division {index}\"\n\t\tlocation = {destination}\n\t\tdivision_template = {template}\n{factors}\t}}\n"))
}
fn reconstruct(raw:&str,known:&HashSet<String>,tag:&str,destination:Option<u32>)->Result<String,String>{
 let mut templates=HashSet::new();let mut out=String::new();let mut units=None;
 for(k,v,block)in clone_fields(raw)?{
  match k{
   "division_template" if block=>{let(label,script)=template(v,known)?;if !templates.insert(label)||templates.len()>500{return Err("Duplicate or excessive division templates".into());}out.push_str(&script);},
   "units" if block&&units.is_none()=>units=Some(v),
   // Template-only mode deliberately omits all other content.
   _ if destination.is_none()=>{},
   _=>return Err(format!("Unsupported OOB root field: {k}"))
  }
 }
 if templates.is_empty(){return Err("No supported land division templates".into());}
 if let Some(province)=destination{
  let fields=clone_fields(units.ok_or("Selected OOB has no units block")?)?;
  if fields.is_empty()||fields.len()>5000{return Err("Invalid deployed division count".into());}
  out.push_str("units = {\n");
  for(i,(k,v,block))in fields.into_iter().enumerate(){
   if k!="division"||!block{return Err("Only land divisions can be relocated".into());}
   out.push_str(&division(v,&templates,tag,i+1,province)?);
  }
  out.push_str("}\n");
 }
 Ok(out)
}
fn validate_destination(source:&Path,province:u32,transfers:&[(u32,&str,&str,&str)])->Result<(),String>{
 if province==0||province>2147483647{return Err("Invalid deployment province".into());}
 let mut occurrences=0;
 for &(_,_,raw,_)in transfers{let(_,members)=crate::vanilla_loader::export_state_membership(raw)?;occurrences+=members.iter().filter(|&&id|id==province).count();}
 if occurrences!=1{return Err("Deployment province must belong to exactly one transferred state".into());}
 let path=fs::canonicalize(source.join("map/definition.csv")).map_err(|e|e.to_string())?;
 if !path.starts_with(source)||!path.is_file()||fs::metadata(&path).map_err(|e|e.to_string())?.len()>32*1024*1024{return Err("Invalid province definitions source".into());}
 let raw=fs::read_to_string(path).map_err(|e|e.to_string())?;let mut count=0;
 for line in raw.lines(){let mut fields=line.trim_start_matches('\u{feff}').split(';');if fields.next().and_then(|v|v.trim().parse::<u32>().ok())!=Some(province){continue;}
  count+=1;if fields.nth(3).map(str::trim)!=Some("land"){return Err("Deployment province is not land".into());}
 }
 if count!=1{return Err("Missing or ambiguous province definition".into());}Ok(())
}
pub(crate) fn prepare(source:&Path,tag:&str,template:&str,stem:&str,destination:Option<u32>,transfers:&[(u32,&str,&str,&str)])->Result<String,String>{
 if !oob_id(stem)||!(stem==template||stem.starts_with(&format!("{template}_")))||!oob_catalog(source)?.contains(stem){return Err("Missing or ambiguous template OOB file".into());}
 let path=fs::canonicalize(source.join("history/units").join(format!("{stem}.txt"))).map_err(|e|e.to_string())?;
 if !path.starts_with(source)||!path.is_file()||fs::metadata(&path).map_err(|e|e.to_string())?.len()>16*1024*1024{return Err("Invalid original OOB file".into());}
 if let Some(province)=destination{validate_destination(source,province,transfers)?;}
 let raw=fs::read_to_string(path).map_err(|e|e.to_string())?;
 reconstruct(&raw,&unit_catalog(source)?,tag,destination)
}
#[cfg(test)]
mod tests{
 use super::*;
 #[test]fn reconstruct_templates_and_relocate_divisions(){
  let raw="division_template={name=\"Infantry\" division_names_group=AAA_INF regiments={infantry={x=0 y=0} infantry={x=0 y=1}}} units={division={division_name={is_name_ordered=yes name_order=1} location=9 division_template=\"Infantry\" start_equipment_factor=0.5}}";
  let known=HashSet::from(["infantry".to_owned()]);
  let only=reconstruct(raw,&known,"XYZ",None).unwrap();assert!(only.contains("regiments"));assert!(!only.contains("units ="));assert!(!only.contains("AAA_INF"));
  let deployed=reconstruct(raw,&known,"XYZ",Some(123)).unwrap();assert!(deployed.contains("location = 123"));assert!(deployed.contains("XYZ Division 1"));assert!(deployed.contains("start_equipment_factor = 0.5"));assert!(!deployed.contains("location=9"));
  assert!(reconstruct(&raw.replace("x=0 y=1","x=0 y=0"),&known,"XYZ",None).is_err());
  assert!(reconstruct(&raw.replace("division_template=\"Infantry\"","division_template=\"Unknown\""),&known,"XYZ",Some(123)).is_err());
  assert!(reconstruct(&format!("{raw} air_wings={{}}"),&known,"XYZ",Some(123)).is_err());
 }
}
