//! Read-only inland split planning and exact native raster output.
#[allow(dead_code)]
#[path="../examples/inspect_map.rs"]
mod loader;
use serde::{Deserialize,Serialize};
use std::{collections::{HashSet,VecDeque},fs,path::Path,time::{SystemTime,UNIX_EPOCH}};
#[derive(Clone,Deserialize,Serialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub struct SplitRect{x:usize,y:usize,width:usize,height:usize}
#[derive(Serialize)]
pub struct CreatedProvince{id:u32,rgb:String,pixels:usize,path:String}
#[derive(Clone,Deserialize,Serialize,PartialEq,Eq)]
#[serde(deny_unknown_fields)]
pub struct SplitPlan{pub id:u32,pub rgb:String,pub terrain:String,pub continent:String,pub source:u32,pub state:u32,pub region:u32,pub rect:SplitRect}
// Preserve legacy single-plan payloads without changing the checkpoint envelope.
#[derive(Clone,Deserialize,Serialize)]
#[serde(untagged)]
pub enum SplitPlans{Single(SplitPlan),Batch(SplitBatch)}
#[derive(Clone,Deserialize,Serialize)]
#[serde(deny_unknown_fields)]
pub struct SplitBatch{pub plans:Vec<SplitPlan>}
impl SplitPlans{pub(crate) fn plans(&self)->&[SplitPlan]{match self{Self::Single(p)=>std::slice::from_ref(p),Self::Batch(b)=>&b.plans}}}
#[derive(Clone)]
pub(crate) struct SplitRequest{pub source:u32,pub state:u32,pub region:u32,pub rect:SplitRect}
pub(crate) struct PreparedSplits{pub plans:Vec<SplitPlan>,pub csv:String,pub bmp:Vec<u8>,pub states:std::collections::BTreeMap<String,String>,pub regions:std::collections::BTreeMap<String,String>}
pub(crate) struct PreparedSplit{pub plan:SplitPlan,pub csv:String,pub bmp:Vec<u8>,pub state_file:(String,String),pub region_file:(String,String)}
// The property-only CSV editor must preserve every ID/RGB/type mapping, even
// for unused definitions. Reuse the exact native loader rather than a second parser.
pub(crate) fn definition_identity(raw:&str)->Result<std::collections::BTreeMap<u32,(u32,String)>,String>{
 Ok(loader::parse_definitions(raw)?.into_iter().map(|(rgb,p)|(p.id,(rgb,p.kind))).collect())
}
fn allocate(defs:&loader::Definitions)->Result<(u32,u32),String>{
 let max=defs.values().map(|p|p.id).max().ok_or("No definitions")?;
 let id=max.checked_add(1).ok_or("Province ID overflow")?;
 if id>20000{return Err("Experimental editor limit: 20000 province IDs".into());}
 // Preserve any original gaps; do not assign IDs based only on visible pixels.
 let start=id.wrapping_mul(2654435761)&0xffffff;
 let rgb=(0..0x1000000u32).map(|n|start.wrapping_add(n)&0xffffff).find(|c|*c!=0&&*c!=0xffffff&&!defs.contains_key(c)).ok_or("No unused RGB")?;
 Ok((id,rgb))
}
fn split_pixels(map:&loader::Map,defs:&loader::Definitions,source:u32,r:&SplitRect)->Result<Vec<usize>,String>{
 let (w,h)=(map.width,map.height);
 let end_x=r.x.checked_add(r.width).ok_or("Rectangle overflow")?;
 let end_y=r.y.checked_add(r.height).ok_or("Rectangle overflow")?;
 let area=r.width.checked_mul(r.height).ok_or("Rectangle overflow")?;
 if r.x==0||r.y==0||r.width<2||r.height<2||end_x>=w||end_y>=h||area>50_000{return Err("Invalid inland rectangle".into());}
 let land:HashSet<_>=defs.values().filter(|p|p.id!=0&&p.kind=="land").map(|p|p.id).collect();
 if !land.contains(&source){return Err("Source is not land".into());}
 let mut chosen=Vec::with_capacity(area);
 for y in r.y..end_y{for x in r.x..end_x{
  let i=y*w+x;
  if map.ids[i]!=source||[i-1,i+1,i-w,i+w].iter().any(|&j|!land.contains(&map.ids[j])){return Err("Rectangle crosses source or coast".into());}
  chosen.push(i);
 }}
 let remaining=map.ids.iter().filter(|&&id|id==source).count().checked_sub(area).ok_or("Invalid source area")?;
 if remaining==0{return Err("Source province would disappear".into());}
 let selected:HashSet<_>=chosen.iter().copied().collect();
 let start=map.ids.iter().enumerate().find(|(i,id)|**id==source&&!selected.contains(i)).map(|(i,_)|i).ok_or("Source empty")?;
 let mut seen=HashSet::new();let mut q=VecDeque::from([start]);seen.insert(start);
 while let Some(i)=q.pop_front(){
  let x=i%w;let y=i/w;
  // No horizontal wrap in this restricted inland operation.
  let mut ns=[None;4];if x>0{ns[0]=Some(i-1);}if x+1<w{ns[1]=Some(i+1);}if y>0{ns[2]=Some(i-w);}if y+1<h{ns[3]=Some(i+w);}
  for j in ns.into_iter().flatten(){if map.ids[j]==source&&!selected.contains(&j)&&seen.insert(j){q.push_back(j);}}
 }
 if seen.len()!=remaining{return Err("Remaining source pixels are not four-neighbor connected".into());}
 Ok(chosen)
}
fn patch_bmp(bytes:&[u8],map:&loader::Map,pixels:&[usize],rgb:u32)->Vec<u8>{
 let mut out=bytes.to_vec();let offset=u32::from_le_bytes(bytes[10..14].try_into().unwrap()) as usize;
 let top=i32::from_le_bytes(bytes[22..26].try_into().unwrap())<0;let stride=(map.width*3+3)&!3;
 for &i in pixels{let x=i%map.width;let y=i/map.width;let row=if top{y}else{map.height-1-y};let p=offset+row*stride+x*3;out[p]=rgb as u8;out[p+1]=(rgb>>8) as u8;out[p+2]=(rgb>>16) as u8;}
 out
}
// Token spans preserve every byte except the newly appended membership token.
pub(crate) fn spans(raw:&str)->Result<Vec<(usize,usize)>,String>{
 let b=raw.as_bytes();let mut i=if b.starts_with(&[0xef,0xbb,0xbf]){3}else{0};let mut out=Vec::new();
 while i<b.len(){
  if b[i].is_ascii_whitespace(){i+=1;continue;}
  if b[i]==b'#'{while i<b.len()&&!matches!(b[i],b'\n'|b'\r'){i+=1;}continue;}
  let start=i;
  if b[i]==b'"'{i+=1;let mut closed=false;while i<b.len(){if b[i]==b'\\'{i=(i+2).min(b.len());}else if b[i]==b'"'{i+=1;closed=true;break;}else{i+=1;}}if !closed{return Err("Unclosed quote".into());}}
  else if matches!(b[i],b'{'|b'}'|b'='){i+=1;}
  else{while i<b.len()&&!b[i].is_ascii_whitespace()&&!matches!(b[i],b'#'|b'{'|b'}'|b'='|b'"'){i+=1;}}
  if i==start{return Err("Unsupported token".into());}out.push((start,i));
 }
 Ok(out)
}
fn append_member(raw:&str,block:&str,source:u32,id:u32)->Result<String,String>{
 let (old_id,mut members)=crate::vanilla_loader::export_membership(raw,block)?;
 if !members.contains(&source)||members.contains(&id)||members.iter().copied().collect::<HashSet<_>>().len()!=members.len(){return Err("Invalid original membership".into());}
 let ts=spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);
 let mut depth=0i32;let mut close=None;
 for (i,&(a,b)) in ts.iter().enumerate(){
  match &raw[a..b]{
   "{"=>depth+=1,"}"=>depth-=1,
   "provinces" if depth==1=>{
    if close.is_some()||token(i+1)!=Some("=")||token(i+2)!=Some("{"){return Err("Ambiguous province list".into());}
    let mut j=i+3;while let Some(t)=token(j){if t=="}"{close=Some(ts[j].0);break;}if t.parse::<u32>().is_err(){return Err("Unsupported province list".into());}j+=1;}
   },_=>{}
  }
 }
 let at=close.ok_or("Missing province list")?;
 let result=format!("{} {} {}",&raw[..at],id,&raw[at..]);members.push(id);
 if crate::vanilla_loader::export_membership(&result,block)?!=(old_id,members){return Err("Membership round-trip failed".into());}
 Ok(result)
}
fn read_native(root:&Path,path:&Path,limit:u64)->Result<Vec<u8>,String>{
 let p=fs::canonicalize(path).map_err(|e|e.to_string())?;
 if !p.starts_with(root)||!p.is_file()||fs::metadata(&p).map_err(|e|e.to_string())?.len()>limit{return Err("Invalid native source".into());}
 fs::read(p).map_err(|e|e.to_string())
}
fn membership_file(root:&Path,dir:&str,block:&str,source:u32,id:u32,expected:u32)->Result<(String,String),String>{
 let folder=fs::canonicalize(root.join(dir)).map_err(|e|e.to_string())?;
 if !folder.starts_with(root){return Err("Invalid membership folder".into());}
 let mut found=None;
 for entry in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let path=entry.map_err(|e|e.to_string())?.path();if !path.extension().and_then(|s|s.to_str()).is_some_and(|s|s.eq_ignore_ascii_case("txt")){continue;}
  if fs::canonicalize(&path).map_err(|e|e.to_string())?.parent()!=Some(folder.as_path()){return Err("Invalid membership path".into());}
  let raw=String::from_utf8(read_native(root,&path,16*1024*1024)?).map_err(|e|e.to_string())?;
  let (owner,ids)=crate::vanilla_loader::export_membership(&raw,block)?;
  if ids.contains(&id){return Err("New province already referenced in membership".into());}
  if ids.contains(&source){
   if found.is_some()||owner!=expected{return Err("Ambiguous or stale source membership".into());}
   let name=path.file_name().and_then(|n|n.to_str()).ok_or("Invalid filename")?;
   found=Some((format!("{dir}/{name}"),append_member(&raw,block,source,id)?));
  }
 }
 found.ok_or("Source membership missing".into())
}

pub(crate) fn prepare(root:&Path,source:u32,state:u32,region:u32,rect:&SplitRect)->Result<PreparedSplit,String>{
 let mut batch=prepare_batch(root,&[SplitRequest{source,state,region,rect:rect.clone()}])?;
 Ok(PreparedSplit{plan:batch.plans.remove(0),csv:batch.csv,bmp:batch.bmp,state_file:batch.states.into_iter().next().ok_or("Missing state")?,region_file:batch.regions.into_iter().next().ok_or("Missing region")?})
}
pub(crate) fn prepare_plans(root:&Path,plans:&[SplitPlan])->Result<PreparedSplits,String>{
 let requests:Vec<_>=plans.iter().map(|p|SplitRequest{source:p.source,state:p.state,region:p.region,rect:p.rect.clone()}).collect();
 let batch=prepare_batch(root,&requests)?;
 if batch.plans!=plans{return Err("Stale province split plans".into());}Ok(batch)
}
pub(crate) fn prepare_batch(root:&Path,requests:&[SplitRequest])->Result<PreparedSplits,String>{
 if requests.is_empty()||requests.len()>32{return Err("Choose 1 to 32 inland splits".into());}
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let csv=String::from_utf8(read_native(&root,&root.join("map/definition.csv"),16*1024*1024)?).map_err(|e|e.to_string())?;
 let bytes=read_native(&root,&root.join("map/provinces.bmp"),64*1024*1024)?;
 let default=root.join("map/default.map");
 if default.exists(){
  let raw=String::from_utf8(read_native(&root,&default,1024*1024)?).map_err(|e|e.to_string())?;
  if spans(&raw)?.iter().any(|&(a,b)|&raw[a..b]=="max_provinces"){return Err("Explicit max_provinces requires separate default.map editing".into());}
 }
 let mut defs=loader::parse_definitions(&csv)?;let mut map=loader::decode_bmp(&bytes,&defs)?;
 if map.ids.len()>32_000_000{return Err("Map exceeds pixel limit".into());}
 let original_ids:HashSet<_>=defs.values().map(|p|p.id).collect();
 let mut bmp=bytes;let mut modified=csv.clone();let mut plans=Vec::new();let mut states=std::collections::BTreeMap::<String,String>::new();let mut regions=std::collections::BTreeMap::<String,String>::new();let mut total=0usize;
 for request in requests{
 let SplitRequest{source,state,region,rect}=request;let (source,state,region)=(*source,*state,*region);
 if !original_ids.contains(&source){return Err("Split source must be an original province".into());}
 let (id,rgb)=allocate(&defs)?;let pixels=split_pixels(&map,&defs,source,rect)?;
 total+=pixels.len();if total>50000{return Err("Split batch exceeds 50000 pixels".into());}
 let mut row=None;
 for line in csv.trim_start_matches('\u{feff}').lines(){
  let f=line.split(';').map(str::trim).collect::<Vec<_>>();
  if f.len()>=8&&f[0].parse::<u32>().ok()==Some(source){row=Some((f[6],f[7]));break;}
 }
 let (terrain,continent)=row.ok_or("Source province row missing")?;
 let nl=if csv.contains("\r\n"){"\r\n"}else{"\n"};
 if !modified.ends_with('\n'){modified.push_str(nl);}
 modified.push_str(&format!("{id};{};{};{};land;false;{terrain};{continent}{nl}",rgb>>16,(rgb>>8)&255,rgb&255));
 let new_defs=loader::parse_definitions(&modified)?;
 bmp=patch_bmp(&bmp,&map,&pixels,rgb);
 for &i in &pixels{map.ids[i]=id;}
 defs=new_defs;
 let (state_path,state_text)=membership_file(&root,"history/states","state",source,id,state)?;
 let (region_path,region_text)=membership_file(&root,"map/strategicregions","strategic_region",source,id,region)?;
 let state_text=if let Some(raw)=states.get(&state_path){append_member(raw,"state",source,id)?}else{state_text};states.insert(state_path,state_text);
 let region_text=if let Some(raw)=regions.get(&region_path){append_member(raw,"strategic_region",source,id)?}else{region_text};regions.insert(region_path,region_text);
 plans.push(SplitPlan{id,rgb:format!("#{rgb:06x}"),terrain:terrain.into(),continent:continent.into(),source,state,region,rect:rect.clone()});
 }
 let verified=loader::decode_bmp(&bmp,&defs)?;
 if verified.ids!=map.ids{return Err("BMP round-trip mismatch".into());}
 Ok(PreparedSplits{plans,csv:modified,bmp,states,regions})
}
#[tauri::command]
pub async fn plan_new_province(source:u32,state:u32,region:u32,rect:SplitRect,previous:Option<Vec<SplitPlan>>)->Result<SplitPlan,String>{
 tauri::async_runtime::spawn_blocking(move||{let (_,root)=crate::vanilla_loader::export_roots()?;
 let previous=previous.unwrap_or_default();if previous.len()>=32{return Err("Split limit reached".into());}
 let mut requests:Vec<_>=previous.iter().map(|p|SplitRequest{source:p.source,state:p.state,region:p.region,rect:p.rect.clone()}).collect();requests.push(SplitRequest{source,state,region,rect});
 let mut batch=prepare_batch(&root,&requests)?;let plan=batch.plans.pop().ok_or("Missing split")?;
 if batch.plans!=previous{return Err("Stale previous split plans".into());}Ok(plan)}).await.map_err(|e|e.to_string())?
}
fn export(data:&Path,root:&Path,source:u32,state:u32,region:u32,rect:&SplitRect)->Result<CreatedProvince,String>{
 let prepared=prepare(root,source,state,region,rect)?;
 let id=prepared.plan.id;let rgb=prepared.plan.rgb;let pixels=rect.width*rect.height;
 let modified=prepared.csv;let bmp=prepared.bmp;let (state_path,state_text)=prepared.state_file;let (region_path,region_text)=prepared.region_file;
 let dir=crate::vanilla_loader::output_dir(data,root,"exports")?;
 let stamp=SystemTime::now().duration_since(UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
 let slug=format!("hoi4_province_split_{}_{stamp}",std::process::id());
 let files=vec![("map/definition.csv".into(),modified.into_bytes()),("map/provinces.bmp".into(),bmp),(state_path,state_text.into_bytes()),(region_path,region_text.into_bytes())];
 let descriptor=format!("name=\"HOI4 Province Split {id}\"\ntags={{\n\t\"Map\"\n}}\n");
 let path=crate::export_package::publish(&dir,&slug,&descriptor,files,||crate::vanilla_loader::verify_export_roots(data,root))?;
 Ok(CreatedProvince{id,rgb,pixels,path})
}
#[tauri::command]
pub async fn export_new_province(source:u32,state:u32,region:u32,rect:SplitRect)->Result<CreatedProvince,String>{
 tauri::async_runtime::spawn_blocking(move||{let (data,root)=crate::vanilla_loader::export_roots()?;export(&data,&root,source,state,region,&rect)}).await.map_err(|e|e.to_string())?
}

#[derive(Clone,Deserialize,Serialize,PartialEq,Eq)]
pub struct MergePlan{pub source:u32,pub target:u32,pub state:u32,pub region:u32,pub pixels:usize}
pub(crate) struct PreparedMerge{pub plan:MergePlan,pub csv:String,pub bmp:Vec<u8>,pub region_file:(String,String)}
pub(crate) fn numeric_ref(raw:&str,id:u32)->bool{raw.split(|c:char|!c.is_ascii_digit()).any(|t|t.parse::<u32>().ok()==Some(id))}
fn remove_member(raw:&str,block:&str,source:u32,target:u32)->Result<String,String>{
 let (id,members)=crate::vanilla_loader::export_membership(raw,block)?;
 if source==target||!members.contains(&source)||!members.contains(&target)||members.iter().copied().collect::<HashSet<_>>().len()!=members.len(){return Err("Invalid merge membership".into());}
 let ts=spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut depth=0;let mut remove=None;
 for(i,&(a,b))in ts.iter().enumerate(){match &raw[a..b]{
  "{"=>depth+=1,"}"=>depth-=1,
  "provinces" if depth==1=>{
   if token(i+1)!=Some("=")||token(i+2)!=Some("{"){return Err("Invalid membership list".into());}
   let mut j=i+3;while let Some(t)=token(j){if t=="}"{break;}let n=t.parse::<u32>().map_err(|_|"Invalid member")?;if n==source&&remove.replace(ts[j]).is_some(){return Err("Duplicate member".into());}j+=1;}
  },_=>{}
 }}
 let(a,b)=remove.ok_or("Missing member")?;let result=format!("{}{}",&raw[..a],&raw[b..]);let expected:Vec<_>=members.into_iter().filter(|&p|p!=source).collect();
 if crate::vanilla_loader::export_membership(&result,block)?!=(id,expected){return Err("Membership round-trip failed".into());}Ok(result)
}
fn merge_membership(root:&Path,dir:&str,block:&str,plan:&MergePlan,expected:u32)->Result<(String,String),String>{
 let folder=fs::canonicalize(root.join(dir)).map_err(|e|e.to_string())?;
 if !folder.starts_with(root){return Err("Invalid membership folder".into());}let mut found=None;
 for e in fs::read_dir(&folder).map_err(|e|e.to_string())?{
  let p=e.map_err(|e|e.to_string())?.path();if !p.extension().and_then(|v|v.to_str()).is_some_and(|v|v.eq_ignore_ascii_case("txt")){continue;}
  if fs::canonicalize(&p).map_err(|e|e.to_string())?.parent()!=Some(folder.as_path()){return Err("Invalid membership path".into());}
  let raw=String::from_utf8(read_native(root,&p,16*1024*1024)?).map_err(|e|e.to_string())?;
  let(id,ids)=crate::vanilla_loader::export_membership(&raw,block)?;
  let candidate=if ids.contains(&plan.source){
   if found.is_some()||id!=expected{return Err("Ambiguous source membership".into());}
   let text=remove_member(&raw,block,plan.source,plan.target)?;let name=p.file_name().and_then(|v|v.to_str()).ok_or("Invalid filename")?;
   found=Some((format!("{dir}/{name}"),text.clone()));text
  }else{raw};
  if numeric_ref(&candidate,plan.source){return Err(format!("Possible remaining reference: {}",p.display()));}
 }
 found.ok_or("Missing merge membership".into())
}
fn merge_pixels(map:&loader::Map,defs:&loader::Definitions,source:u32,target:u32)->Result<Vec<usize>,String>{
 let land:HashSet<_>=defs.values().filter(|p|p.id!=0&&p.kind=="land").map(|p|p.id).collect();
 if source==target||!land.contains(&source)||!land.contains(&target)||defs.values().map(|p|p.id).max()!=Some(source){return Err("Only highest defined land ID can be removed".into());}
 let(w,h)=(map.width,map.height);let mut pixels=Vec::new();let mut adjacent=false;let mut total=0;let mut start=None;
 for(i,&id)in map.ids.iter().enumerate(){
  if id==source||id==target{total+=1;start=Some(i);}if id!=source{continue;}
  let x=i%w;let y=i/w;if x==0||x+1==w||y==0||y+1==h{return Err("Exterior merge unsupported".into());}
  let ns=[i-1,i+1,i-w,i+w];if ns.iter().any(|&j|!land.contains(&map.ids[j])){return Err("Coastal merge unsupported".into());}
  adjacent|=ns.iter().any(|&j|map.ids[j]==target);pixels.push(i);if pixels.len()>50000{return Err("Merge exceeds pixel limit".into());}
 }
 if !adjacent||pixels.is_empty(){return Err("Provinces must share inland edge".into());}
 let start=start.ok_or("No merged pixels")?;let mut seen=HashSet::from([start]);let mut q=VecDeque::from([start]);
 while let Some(i)=q.pop_front(){let x=i%w;let y=i/w;let mut ns=[None;4];if x>0{ns[0]=Some(i-1);}if x+1<w{ns[1]=Some(i+1);}if y>0{ns[2]=Some(i-w);}if y+1<h{ns[3]=Some(i+w);}
  for j in ns.into_iter().flatten(){if (map.ids[j]==source||map.ids[j]==target)&&seen.insert(j){q.push_back(j);}}
 }
 if seen.len()!=total{return Err("Merged province disconnected".into());}Ok(pixels)
}
pub(crate) fn prepare_merge(root:&Path,source:u32,target:u32,state:u32,region:u32)->Result<PreparedMerge,String>{
 let root=fs::canonicalize(root).map_err(|e|e.to_string())?;
 let csv=String::from_utf8(read_native(&root,&root.join("map/definition.csv"),16*1024*1024)?).map_err(|e|e.to_string())?;
 let bytes=read_native(&root,&root.join("map/provinces.bmp"),64*1024*1024)?;
 let defs=loader::parse_definitions(&csv)?;let map=loader::decode_bmp(&bytes,&defs)?;
 if map.ids.len()>32000000{return Err("Map exceeds pixel limit".into());}
 let pixels=merge_pixels(&map,&defs,source,target)?;let plan=MergePlan{source,target,state,region,pixels:pixels.len()};
 let _state=merge_membership(&root,"history/states","state",&plan,state)?;
 let region_file=merge_membership(&root,"map/strategicregions","strategic_region",&plan,region)?;
 for name in ["map/default.map","map/positions.txt","map/buildings.txt","map/railways.txt","map/supply_nodes.txt","map/adjacencies.csv","map/adjacency_rules.txt","map/airports.txt","map/rocketsites.txt","map/unitstacks.txt","map/ambient_object.txt"]{
  let p=root.join(name);if !p.exists(){continue;}
  let raw=String::from_utf8(read_native(&root,&p,32*1024*1024)?).map_err(|e|e.to_string())?;
  if numeric_ref(&raw,source)||name=="map/default.map"&&spans(&raw)?.iter().any(|&(a,b)|&raw[a..b]=="max_provinces"){return Err(format!("Possible dependency in {name}; remapping required"));}
 }
 let mut modified=String::with_capacity(csv.len());let mut removed=false;
 for line in csv.split_inclusive('\n'){let id=line.trim_start_matches('\u{feff}').split(';').next().and_then(|v|v.trim().parse::<u32>().ok());if id==Some(source){removed=true;}else{modified.push_str(line);}}
 if !removed{return Err("Missing source definition".into());}
 if csv.starts_with('\u{feff}')&&!modified.starts_with('\u{feff}'){modified.insert(0,'\u{feff}');}
 let rgb=defs.iter().find(|(_,p)|p.id==target).map(|(&rgb,_)|rgb).ok_or("Missing target definition")?;
 let bmp=patch_bmp(&bytes,&map,&pixels,rgb);let new_defs=loader::parse_definitions(&modified)?;let check=loader::decode_bmp(&bmp,&new_defs)?;
 if check.ids.len()!=map.ids.len()||check.ids.iter().zip(&map.ids).any(|(&a,&b)|a!=if b==source{target}else{b}){return Err("Merge BMP round-trip failed".into());}
 Ok(PreparedMerge{plan,csv:modified,bmp,region_file})
}
#[tauri::command]
pub async fn plan_merge_province(source:u32,target:u32,state:u32,region:u32)->Result<MergePlan,String>{
 tauri::async_runtime::spawn_blocking(move||{let(_,root)=crate::vanilla_loader::export_roots()?;Ok(prepare_merge(&root,source,target,state,region)?.plan)}).await.map_err(|e|e.to_string())?
}

#[cfg(test)]
mod tests{
 use super::*;
 #[test]
 #[ignore = "Requires explicit HOI4_GAME_ROOT; exports only to an OS temporary directory"]
 fn installed_vanilla_multi_split_regression(){
  let root=std::env::var_os("HOI4_GAME_ROOT").expect("Set HOI4_GAME_ROOT to the installed game");let root=fs::canonicalize(root).unwrap();
  let csv=fs::read_to_string(root.join("map/definition.csv")).unwrap();let bytes=fs::read(root.join("map/provinces.bmp")).unwrap();let defs=loader::parse_definitions(&csv).unwrap();let mut map=loader::decode_bmp(&bytes,&defs).unwrap();
  let mut states=std::collections::BTreeMap::new();let mut regions=std::collections::BTreeMap::new();
  for (folder,block,index) in [("history/states","state",&mut states),("map/strategicregions","strategic_region",&mut regions)]{for entry in fs::read_dir(root.join(folder)).unwrap(){let path=entry.unwrap().path();if path.extension().and_then(|v|v.to_str())!=Some("txt"){continue;}let raw=fs::read_to_string(path).unwrap();let(id,members)=crate::vanilla_loader::export_membership(&raw,block).unwrap();for p in members{assert!(index.insert(p,id).is_none());}}}
  let mut areas=std::collections::BTreeMap::<u32,usize>::new();for &id in &map.ids{*areas.entry(id).or_default()+=1;}
  let mut requests=Vec::new();let mut used_state=None;
  for (source,area) in areas{
   if !(100..=3000).contains(&area)||!defs.values().any(|p|p.id==source&&p.kind=="land"){continue;}
   let (Some(&state),Some(&region))=(states.get(&source),regions.get(&source))else{continue;};if used_state==Some(state){continue;}
   let desired=if requests.is_empty(){2}else{1};let mut found=0;
   for i in 0..map.ids.len(){
    if map.ids[i]!=source{continue;}let rect=SplitRect{x:i%map.width,y:i/map.width,width:2,height:2};
    if let Ok(pixels)=split_pixels(&map,&defs,source,&rect){
     // Reserve the cells in this test search, keeping subsequent selections separated.
     for i in pixels{map.ids[i]=u32::MAX;}
     requests.push(SplitRequest{source,state,region,rect});found+=1;if found==desired{break;}
    }
   }
   if found>0{used_state=Some(state);}if requests.len()>=3{break;}
  }
  assert_eq!(requests.len(),3);let prepared=prepare_batch(&root,&requests).unwrap();
  assert_eq!(prepared.plans.iter().map(|p|p.id).collect::<HashSet<_>>().len(),3);assert_eq!(prepared.plans.iter().map(|p|&p.rgb).collect::<HashSet<_>>().len(),3);
  crate::project_checkpoint::tests::verify_split_roundtrip(&root,&prepared);
  let single=prepare_batch(&root,&requests[..1]).unwrap();crate::project_checkpoint::tests::verify_split_roundtrip(&root,&single);
  println!("Installed map {}x{}: {} splits, {} state files, {} region files; legacy/batch checkpoint and native package verified",map.width,map.height,prepared.plans.len(),prepared.states.len(),prepared.regions.len());
  assert_eq!(fs::read(root.join("map/provinces.bmp")).unwrap(),bytes);assert_eq!(fs::read_to_string(root.join("map/definition.csv")).unwrap(),csv);
 }
 #[test]fn inland_merge_pixels(){
 let defs=loader::parse_definitions("1;1;2;3;land;false;plains;1\n2;3;4;5;land;false;plains;1").unwrap();
 let map=loader::Map{width:5,height:5,ids:(0..25).map(|i|if i==12{2}else{1}).collect()};
 assert_eq!(merge_pixels(&map,&defs,2,1).unwrap(),vec![12]);assert!(merge_pixels(&map,&defs,1,2).is_err());
 }
 #[test]fn allocation_and_selection(){
  let defs=loader::parse_definitions("0;0;0;0;land;false;unknown;0\n1;1;2;3;land;false;plains;1\n2;3;4;5;land;false;plains;1").unwrap();
  let (id,rgb)=allocate(&defs).unwrap();assert_eq!(id,3);assert!(!defs.contains_key(&rgb));
  let map=loader::Map{width:8,height:8,ids:(0..64).map(|i|if i%8<5{1}else{2}).collect()};
  assert_eq!(split_pixels(&map,&defs,1,&SplitRect{x:2,y:2,width:2,height:2}).unwrap(),vec![18,19,26,27]);
  assert!(split_pixels(&map,&defs,1,&SplitRect{x:4,y:2,width:2,height:2}).is_err());
 }
 #[test]fn append_only_direct_membership(){
  let raw="state={id=1 # provinces={99}\n provinces={10 11 # keep\n } history={ foo={provinces={99}} }}";
  assert_eq!(append_member(raw,"state",10,12).unwrap(),raw.replace("11 # keep\n }","11 # keep\n  12 }"));
  assert!(append_member(raw,"state",10,11).is_err());
 }
}
