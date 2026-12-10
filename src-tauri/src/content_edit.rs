//! Independent, bounded replay of existing numeric content properties.
use serde::Deserialize;
// Matches the frontend resource guard; not a game-engine limit.
const FOCUS_NODE_LIMIT:usize=2048;
use std::{collections::{BTreeMap,HashSet},fs,path::Path};
#[derive(Clone,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ContentChange{kind:String,container:String,id:String,field:String,value:String}
#[derive(Clone,Deserialize)]
#[serde(deny_unknown_fields)]
pub struct ContentDraft{path:String,original:String,modified:String,changes:Vec<ContentChange>}
#[derive(Clone,Copy)]
struct Node<'a>{key:&'a str,assigned:bool,span:(usize,usize),body:Option<(usize,usize)>,literal:bool}
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn direct(raw:&str)->Result<Vec<Node<'_>>,String>{
 let ts=crate::province_create::spans(raw)?;let token=|i:usize|ts.get(i).map(|&(a,b)|&raw[a..b]);let mut i=0;let mut out=Vec::new();
 let close=|start:usize|->Result<usize,String>{let mut depth=0usize;for j in start..ts.len(){match token(j){Some("{")=>depth+=1,Some("}")=>{depth=depth.checked_sub(1).ok_or("Unbalanced content script")?;if depth==0{return Ok(j);}},_=>{}}}Err("Unclosed content block".into())};
 while i<ts.len(){
  let key=token(i).ok_or("Missing token")?;
  if matches!(key,"}"|"="){return Err("Unexpected content token".into());}
  if key=="{"{i=close(i)?+1;continue;}
  if token(i+1)!=Some("="){out.push(Node{key,assigned:false,span:ts[i],body:None,literal:false});i+=1;continue;}
  let j=i+2;let v=token(j).ok_or("Missing content value")?;
  if matches!(v,"}"|"="){return Err("Missing content value".into());}
  if v=="{"{let end=close(j)?;out.push(Node{key,assigned:true,span:(ts[j].0,ts[end].1),body:Some((ts[j].1,ts[end].0)),literal:false});i=end+1;}
  else if token(j+1)==Some("{"){let end=close(j+1)?;out.push(Node{key,assigned:true,span:(ts[j].0,ts[end].1),body:None,literal:false});i=end+1;}
  else{out.push(Node{key,assigned:true,span:ts[j],body:None,literal:true});i=j+1;}
 }
 Ok(out)
}
fn matches<'a>(raw:&'a str,key:&str)->Result<Vec<Node<'a>>,String>{Ok(direct(raw)?.into_iter().filter(|n|n.key.eq_ignore_ascii_case(key)).collect())}
fn unique<'a>(raw:&'a str,key:&str)->Result<Node<'a>,String>{let rows=matches(raw,key)?;if rows.len()!=1||rows[0].key!=key||!rows[0].assigned{return Err(format!("Unique exact content field required: {key}"));}Ok(rows[0])}
fn body<'a>(raw:&'a str,n:Node<'_>)->Result<(&'a str,usize),String>{let(a,b)=n.body.filter(|_|n.assigned).ok_or("Expected plain content block")?;Ok((&raw[a..b],a))}
fn scalar<'a>(raw:&'a str,n:Node<'_>)->Result<&'a str,String>{if !n.assigned||!n.literal{return Err("Expected literal content value".into());}Ok(&raw[n.span.0..n.span.1])}
fn id(raw:&str)->Result<&str,String>{scalar(raw,unique(raw,"id")?)}
fn identified<'a>(raw:&'a str,key:&str,target:&str)->Result<Node<'a>,String>{
 let mut found=Vec::new();for n in matches(raw,key)?{if n.key!=key||!n.assigned{return Err("Unsupported content definition".into());}if id(body(raw,n)?.0)?.eq_ignore_ascii_case(target){found.push(n);}}
 if found.len()!=1||id(body(raw,found[0])?.0)?!=target{return Err("Unique exact content identity required".into());}Ok(found[0])
}
fn symbol(s:&str)->bool{s.len()<=128&&s.as_bytes().first().is_some_and(|b|b.is_ascii_alphanumeric()||*b==b'_')&&s.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b':'|b'-'))}
fn numeric(v:&str,limit:f64,allow_minus:bool,positive:bool)->bool{
 if v.is_empty()||v.len()>32{return false;}let t=v.strip_prefix('+').or_else(||if allow_minus{v.strip_prefix('-')}else{None}).unwrap_or(v);
 if t.is_empty()||!t.bytes().any(|b|b.is_ascii_digit())||!t.bytes().all(|b|b.is_ascii_digit()||b==b'.')||t.bytes().filter(|b|*b==b'.').count()>1||t.ends_with('.') {return false;}
 v.parse::<f64>().is_ok_and(|n|n.is_finite()&&n.abs()<=limit&&(!positive||n>0.0)&&(allow_minus||n>=0.0))
}
fn metadata(s:&str)->bool{matches!(s,"allowed"|"available"|"visible"|"modifier"|"ai_will_do"|"cancel"|"on_add"|"on_remove"|"allowed_civil_war"|"allowed_to_remove")}
fn coordinate(v:&str)->Result<i32,String>{
 let digits=v.strip_prefix('+').or_else(||v.strip_prefix('-')).unwrap_or(v);
 if digits.is_empty()||!digits.bytes().all(|b|b.is_ascii_digit()){return Err("Invalid focus coordinate".into());}
 v.parse::<i32>().ok().filter(|n|(-10000..=10000).contains(n)).ok_or("Invalid focus coordinate".into())
}
fn layout(tree:&str)->Result<(),String>{
 let mut nodes=BTreeMap::new();let mut folded=HashSet::new();
 for n in matches(tree,"focus")?{
  if n.key!="focus"{return Err("Unsupported focus definition".into());}
  let(f,_)=body(tree,n)?;let name=id(f)?;
  if !symbol(name)||!folded.insert(name.to_ascii_lowercase()){return Err("Ambiguous focus layout".into());}
  let x=coordinate(scalar(f,unique(f,"x")?)?)?;let y=coordinate(scalar(f,unique(f,"y")?)?)?;
  let relative=if matches(f,"relative_position_id")?.is_empty(){None}else{let v=scalar(f,unique(f,"relative_position_id")?)?;if !symbol(v){return Err("Invalid relative focus identity".into());}Some(v)};
  nodes.insert(name,(x,y,relative));
 }
 if nodes.is_empty()||nodes.len()>FOCUS_NODE_LIMIT{return Err("Invalid focus layout size".into());}
 fn resolve<'a>(name:&'a str,nodes:&BTreeMap<&'a str,(i32,i32,Option<&'a str>)>,done:&mut BTreeMap<&'a str,(i32,i32)>,active:&mut HashSet<&'a str>,depth:usize)->Result<(i32,i32),String>{
  if let Some(p)=done.get(name){return Ok(*p);}
  if depth>128||!active.insert(name){return Err("Cyclic or excessive relative focus chain".into());}
  let (mut x,mut y,relative)=*nodes.get(name).ok_or("Missing relative focus")?;
  if let Some(parent)=relative{let(px,py)=resolve(parent,nodes,done,active,depth+1)?;x+=px;y+=py;}
  if !(-10000..=10000).contains(&x)||!(-10000..=10000).contains(&y){return Err("Resolved coordinate out of range".into());}
  active.remove(name);done.insert(name,(x,y));Ok((x,y))
 }
 let mut done=BTreeMap::new();let mut active=HashSet::new();let mut occupied=HashSet::new();
 for name in nodes.keys(){if !occupied.insert(resolve(name,&nodes,&mut done,&mut active,0)?){return Err("Overlapping focus coordinates".into());}}
 Ok(())
}
fn patch_position(raw:&str,c:&ContentChange)->Result<String,String>{
 let (x,y)=c.value.split_once(',').ok_or("Invalid coordinate pair")?;coordinate(x)?;coordinate(y)?;
 let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;layout(tree)?;
 let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;
 let xn=unique(f,"x")?;let yn=unique(f,"y")?;coordinate(scalar(f,xn)?)?;coordinate(scalar(f,yn)?)?;
 let mut edits=[(a+b+xn.span.0,a+b+xn.span.1,x),(a+b+yn.span.0,a+b+yn.span.1,y)];edits.sort_by_key(|e|std::cmp::Reverse(e.0));
 let mut next=raw.to_owned();for (start,end,v) in edits{next.replace_range(start..end,v);}
 if next==raw{return Err("Unchanged content field".into());}
 layout(body(&next,identified(&next,"focus_tree",&c.container)?)?.0)?;Ok(next)
}
fn sprite(kind:&str,v:&str)->Result<String,String>{
 if v.is_empty()||v.len()>124||!v.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Unsupported literal sprite reference".into());}
 if let Some(suffix)=v.strip_prefix("GFX_"){if suffix.is_empty(){return Err("Invalid sprite name".into());}return Ok(v.into());}
 if kind=="idea"&&v.len()<=115{return Ok(format!("GFX_idea_{v}"));}
 Err("Focus icon requires GFX reference".into())
}
fn patch_icon(raw:&str,c:&ContentChange)->Result<String,String>{
 let(inner,offset,key)=if c.kind=="focus"{let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;(f,a+b,"icon")}
 else{if metadata(&c.id){return Err("Unsupported idea identity".into());}let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,&c.container)?)?;let(idea,d)=body(group,unique(group,&c.id)?)?;(idea,a+b+d,"picture")};
 let n=unique(inner,key)?;let old=scalar(inner,n)?;sprite(&c.kind,old)?;sprite(&c.kind,&c.value)?;
 if c.kind=="idea"&&old.starts_with("GFX_")!=c.value.starts_with("GFX_"){return Err("Preserve idea picture convention".into());}
 if old==c.value{return Err("Unchanged content field".into());}
 let mut next=raw.to_owned();next.replace_range(offset+n.span.0..offset+n.span.1,&c.value);Ok(next)
}
fn is_loc(field:&str)->bool{matches!(field,"name"|"description")}
fn loc_key(c:&ContentChange)->Result<String,String>{
 if !symbol(&c.id)||c.id.contains(':')||!is_loc(&c.field)||!matches!(c.container.as_str(),"english"|"korean"){return Err("Invalid content localisation identity".into());}
 Ok(if c.field=="description"{format!("{}_desc",c.id)}else{c.id.clone()})
}
fn loc_path(path:&str,kind:&str,lang:&str)->bool{
 if !matches!(lang,"english"|"korean")||!path.starts_with(&format!("localisation/{lang}/"))||path.split('/').any(|p|p.is_empty()||p=="."||p==".."||p.ends_with(['.',' '])||!p.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b' '|b'-'))){return false;}
 let suffix=format!("_l_{lang}.yml");
 let Some(stem)=path.rsplit('/').next().and_then(|n|n.strip_suffix(suffix.as_str()))else{return false;};
 let tokens:Vec<_>=stem.split('_').collect();
 if kind=="focus"{tokens.iter().any(|t|t.eq_ignore_ascii_case("focus")||t.eq_ignore_ascii_case("focuses"))}else if kind=="idea"{tokens.iter().any(|t|t.eq_ignore_ascii_case("ideas"))||tokens.windows(2).any(|w|w[0].eq_ignore_ascii_case("national")&&w[1].eq_ignore_ascii_case("spirits"))}else{false}
}
fn plain_loc(s:&str)->bool{!s.is_empty()&&s.trim()==s&&s.chars().count()<=1000&&!s.chars().any(|c|c.is_control()||matches!(c,'"'|'\\'|'$'|'['|']'|'§'))}
fn loc_slot(raw:&str,lang:&str,key:&str)->Result<Option<(usize,usize)>,String>{
 let header=raw.trim_start_matches('\u{feff}').lines().find(|l|!l.trim().is_empty()&&!l.trim_start().starts_with('#')).map(str::trim);
 if header!=Some(format!("l_{lang}:").as_str()){return Err("Unexpected localisation header".into());}
 let mut found=None;let mut offset=0usize;
 for line in raw.split_inclusive('\n'){
  let trimmed=line.trim_start();
  if let Some((k,rest))=trimmed.split_once(':'){
   if k.trim_end().eq_ignore_ascii_case(key){
    if found.is_some()||k!=key{return Err("Ambiguous localisation key".into());}
    let value=rest.trim_start_matches(|c:char|c.is_ascii_digit()).trim_start().strip_prefix('"').ok_or("Unsupported localisation value")?;
    let (text,tail)=value.split_once('"').ok_or("Unclosed localisation value")?;
    if !plain_loc(text)||!(tail.trim().is_empty()||tail.trim_start().starts_with('#')){return Err("Scripted localisation cannot be edited".into());}
    let start=offset+line.len()-value.len();found=Some((start,start+text.len()));
   }
  }
  offset+=line.len();
 }
 Ok(found)
}
fn patch_loc(raw:&str,c:&ContentChange)->Result<String,String>{
 let key=loc_key(c)?;let slot=loc_slot(raw,&c.container,&key)?;
 if !plain_loc(&c.value){return Err("Invalid localisation".into());}
 let mut next=raw.to_owned();
 if let Some((a,b))=slot{if &raw[a..b]==c.value.as_str(){return Err("Unchanged localisation".into());}next.replace_range(a..b,&c.value);}
 else{let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};if !raw.ends_with('\n'){next.push_str(nl);}next.push_str(&format!(" {key}:0 \"{}\"{nl}",c.value));}
 Ok(next)
}
fn read_loc(source:&Path,folder:&Path,lang:&str,out:&mut BTreeMap<String,String>,bytes:&mut u64,depth:usize)->Result<(),String>{
 if depth>16{return Err("Localisation depth limit".into());}
 for item in fs::read_dir(folder).map_err(err)?{
  let item=item.map_err(err)?;let ty=item.file_type().map_err(err)?;let path=item.path();
  if ty.is_symlink(){return Err("Linked localisation unsupported".into());}
  if ty.is_dir(){read_loc(source,&path,lang,out,bytes,depth+1)?;continue;}
  let suffix=format!("_l_{lang}.yml");if !path.file_name().and_then(|n|n.to_str()).is_some_and(|n|n.to_ascii_lowercase().ends_with(suffix.as_str())){continue;}
  let size=item.metadata().map_err(err)?.len();*bytes=bytes.saturating_add(size);
  if !ty.is_file()||size>16*1024*1024||out.len()>=2000||*bytes>160*1024*1024||!fs::canonicalize(&path).map_err(err)?.starts_with(source){return Err("Localisation inventory limit".into());}
  let rel=path.strip_prefix(source).map_err(err)?.to_str().ok_or("Non-UTF8 localisation path")?.replace('\\',"/");out.insert(rel,fs::read_to_string(path).map_err(err)?);
 }
 Ok(())
}
fn verify_loc(files:&BTreeMap<String,String>,path:&str,c:&ContentChange)->Result<(),String>{
 let key=loc_key(c)?;let mut count=0usize;
 for (p,raw) in files{
  for line in raw.lines(){if line.trim_start_matches('\u{feff}').trim_start().split_once(':').is_some_and(|(k,_)|k.trim_end().eq_ignore_ascii_case(&key)){count+=1;if p!=path{return Err("Localisation key exists in another file".into());}}}
 }
 if count>1{return Err("Duplicate localisation key".into());}
 Ok(())
}

fn trait_kind(kind:&str)->bool{matches!(kind,"country_trait"|"unit_trait")}
fn nested_trait_integer(key:&str)->Option<bool>{match key{
  "modifier.planning_speed"=>Some(false),
  "modifier.wounded_chance_factor"=>Some(false),
  "modifier.out_of_supply_factor"=>Some(false),
  "modifier.equipment_capture"=>Some(false),
  "modifier.max_dig_in"=>Some(false),
  "modifier.recon_factor"=>Some(false),
  "modifier.army_morale_factor"=>Some(false),
  "modifier.terrain_penalty_reduction"=>Some(false),
  "modifier.winter_attrition_factor"=>Some(false),
  "modifier.army_artillery_attack_factor"=>Some(false),
  "modifier.army_armor_attack_factor"=>Some(false),
  "modifier.army_armor_speed_factor"=>Some(false),
  "modifier.army_infantry_defence_factor"=>Some(false),
  "modifier.acclimatization_cold_climate_gain_factor"=>Some(false),
  "modifier.acclimatization_hot_climate_gain_factor"=>Some(false),
  "modifier.naval_retreat_chance"=>Some(false),
  "modifier.naval_damage_factor"=>Some(false),
  "modifier.navy_submarine_attack_factor"=>Some(false),
  "modifier.spotting_chance"=>Some(false),
  "modifier.sortie_efficiency"=>Some(false),
  "modifier.navy_capital_ship_attack_factor"=>Some(false),
  "modifier.critical_receive_chance"=>Some(false),
  "modifier.navy_anti_air_attack_factor"=>Some(false),
  "modifier.shore_bombardment_bonus"=>Some(false),
  "modifier.experience_gain_factor"=>Some(false),
  "non_shared_modifier.promote_cost_factor"=>Some(false),
  "non_shared_modifier.reassignment_duration_factor"=>Some(false),
  "non_shared_modifier.experience_gain_factor"=>Some(false),
  "non_shared_modifier.army_morale_factor"=>Some(false),
  "field_marshal_modifier.supply_consumption_factor"=>Some(false),
  "field_marshal_modifier.org_loss_when_moving"=>Some(false),
  "field_marshal_modifier.max_dig_in_factor"=>Some(false),
  "field_marshal_modifier.planning_speed"=>Some(false),
  "field_marshal_modifier.max_planning"=>Some(false),
  "field_marshal_modifier.defence"=>Some(false),
  "field_marshal_modifier.breakthrough_factor"=>Some(false),
  "field_marshal_modifier.land_reinforce_rate"=>Some(false),
  "field_marshal_modifier.army_morale_factor"=>Some(false),
  "field_marshal_modifier.max_army_group_size"=>Some(true),
  "corps_commander_modifier.max_commander_army_size"=>Some(true),
  _=>None
}}
fn trait_number(kind:&str,key:&str,v:&str)->bool{
 let nested=if kind=="unit_trait"&&key.contains('.') {let Some(integer)=nested_trait_integer(key)else{return false;};if integer{let digits=v.strip_prefix('-').unwrap_or(v);if digits.is_empty()||!digits.bytes().all(|b|b.is_ascii_digit()){return false;}}true}else{false};
 let skill=key.strip_suffix("_factor").unwrap_or(key);
 if kind=="country_trait"&&!matches!(key,"political_power_factor"|"political_power_gain"|"stability_factor"|"war_support_factor"|"research_speed_factor"|"consumer_goods_factor"|"conscription_factor"|"industrial_capacity_factory"|"production_speed_buildings_factor"|"political_advisor_cost_factor"|"drift_defence_factor"|"justify_war_goal_time"){return false;}
 if kind=="unit_trait"&&!nested&&!matches!(skill,"attack_skill"|"defense_skill"|"planning_skill"|"logistics_skill"|"maneuvering_skill"|"coordination_skill"){return false;}
 if kind=="unit_trait"&&!nested&&!key.ends_with("_factor"){let t=v.strip_prefix('-').unwrap_or(v);return !t.is_empty()&&t.len()<=3&&t.bytes().all(|b|b.is_ascii_digit())&&v.parse::<i32>().is_ok_and(|n|(-100..=100).contains(&n));}
 let t=v.strip_prefix('-').unwrap_or(v);let (whole,fraction)=t.split_once('.').map_or((t,None),|(a,b)|(a,Some(b)));
 whole.len()<=5&&whole.bytes().all(|b|b.is_ascii_digit())&&fraction.map_or(!whole.is_empty(),|f|!f.is_empty()&&f.len()<=6&&f.bytes().all(|b|b.is_ascii_digit()))&&v.parse::<f64>().is_ok_and(|n|n.is_finite()&&n.abs()<=10000.0)
}
fn patch_trait(raw:&str,c:&ContentChange)->Result<String,String>{
 if c.container!="leader_traits"||!symbol(&c.id){return Err("Invalid trait identity".into());}
 let(root,a)=body(raw,unique(raw,"leader_traits")?)?;let(tr,b)=body(root,unique(root,&c.id)?)?;
 let(inner,offset,key)=if c.kind=="unit_trait"&&c.field.contains('.') {if nested_trait_integer(&c.field).is_none(){return Err("Unsupported nested trait modifier".into());}let (block,key)=c.field.split_once('.').ok_or("Missing nested trait key")?;let(inner,d)=body(tr,unique(tr,block)?)?;(inner,a+b+d,key)}else{(tr,a+b,c.field.as_str())};
 let n=unique(inner,key)?;let old=scalar(inner,n)?;
 if !trait_number(&c.kind,&c.field,old)||!trait_number(&c.kind,&c.field,&c.value)||old==c.value{return Err("Unsupported or unchanged trait value".into());}
 let mut next=raw.to_owned();next.replace_range(offset+n.span.0..offset+n.span.1,&c.value);Ok(next)
}

fn relation_groups<'a>(focus:&'a str,kind:&str)->Result<Vec<Vec<&'a str>>,String>{
 let mut out=Vec::new();for n in matches(focus,kind)?{
  if n.key!=kind||!n.assigned{return Err("Unsupported focus relation".into());}
  let(group,_)=body(focus,n)?;let mut targets=Vec::new();let mut seen=HashSet::new();
  for row in direct(group)?{if row.key!="focus"{return Err("Unsupported relation member".into());}let v=scalar(group,row)?;if !symbol(v)||!seen.insert(v){return Err("Invalid or duplicate relation target".into());}targets.push(v);}
  if targets.is_empty()||targets.len()>64{return Err("Invalid relation group size".into());}out.push(targets);
 }
 if out.len()>64{return Err("Too many relation groups".into());}Ok(out)
}
fn relation_imports(tree:&str)->Result<Vec<(&str,&str)>,String>{
 let mut names=Vec::new();let mut folded=HashSet::new();
 for kind in ["shared_focus","joint_focus"]{for n in matches(tree,kind)?{if n.key!=kind{return Err("Unsupported focus import".into());}let v=scalar(tree,n)?;if !symbol(v)||!folded.insert(v.to_ascii_lowercase()){return Err("Invalid or duplicate focus import".into());}names.push((v,kind));}}
 Ok(names)
}
fn validate_relations(tree:&str)->Result<(),String>{
 if !relation_imports(tree)?.is_empty(){return Err("Imported focus insertion requires separate validation".into());}
 validate_relation_graph(tree,&BTreeMap::new(),false)
}
// Local span replay uses explicit imports as placeholders, never as proof of native validity.
fn validate_relation_replay(tree:&str)->Result<(),String>{validate_relation_graph(tree,&BTreeMap::new(),true)}
fn validate_relation_graph<'a>(tree:&'a str,external:&BTreeMap<String,&'a str>,placeholder:bool)->Result<(),String>{
 let imports=relation_imports(tree)?;
 let mut nodes=BTreeMap::new();let mut folded=HashSet::new();
 for n in matches(tree,"focus")?{
  if n.key!="focus"||!n.assigned{return Err("Unsupported focus definition".into());}
  let(f,_)=body(tree,n)?;let name=id(f)?;
  if !symbol(name)||!folded.insert(name.to_ascii_lowercase()){return Err("Invalid or duplicate focus identity".into());}
  nodes.insert(name,(relation_groups(f,"prerequisite")?,relation_groups(f,"mutually_exclusive")?));
 }
 if nodes.is_empty(){return Err("Unsupported focus tree size".into());}
 if placeholder{
  let mut extras:Vec<&str>=imports.iter().map(|(name,_)|*name).collect();
  for name in &extras{if !folded.insert(name.to_ascii_lowercase()){return Err("Import collides with local focus".into());}}
  if !imports.is_empty(){
   for (p,e) in nodes.values(){for &name in p.iter().chain(e).flatten(){if nodes.contains_key(name)||extras.contains(&name){continue;}if !folded.insert(name.to_ascii_lowercase()){return Err("Ambiguous external focus identity".into());}extras.push(name);}}
  }
  for name in extras{nodes.insert(name,(Vec::new(),Vec::new()));}
 }else{
  for (name,_) in imports{if !external.contains_key(name){return Err("Missing imported focus definition".into());}}
  for f in external.values(){let name=id(f)?;if !symbol(name)||!folded.insert(name.to_ascii_lowercase()){return Err("Imported focus collides with local identity".into());}
   nodes.insert(name,(relation_groups(f,"prerequisite")?,relation_groups(f,"mutually_exclusive")?));
  }
 }
 if nodes.len()>FOCUS_NODE_LIMIT{return Err("Unsupported focus tree size".into());}
 for (&name,(p,e)) in &nodes{
  let exclusive:HashSet<_>=e.iter().flatten().copied().collect();
  if p.iter().chain(e).flatten().any(|&v|v==name||!nodes.contains_key(v))||p.iter().flatten().any(|&v|exclusive.contains(v)){return Err("External, self or conflicting focus relation".into());}
 }
 fn visit<'a>(name:&'a str,nodes:&BTreeMap<&'a str,(Vec<Vec<&'a str>>,Vec<Vec<&'a str>>)>,done:&mut HashSet<&'a str>,active:&mut HashSet<&'a str>,depth:usize)->Result<(),String>{
  if done.contains(name){return Ok(());}if depth>128||!active.insert(name){return Err("Cyclic or excessive prerequisite chain".into());}
  for &parent in nodes.get(name).ok_or("Missing focus relation")?.0.iter().flatten(){visit(parent,nodes,done,active,depth+1)?;}
  active.remove(name);done.insert(name);Ok(())
 }
 let mut done=HashSet::new();let mut active=HashSet::new();for &name in nodes.keys(){visit(name,&nodes,&mut done,&mut active,0)?;}Ok(())
}
fn relation_index(v:&str)->Result<usize,String>{
 if v.is_empty()||v.len()>2||!v.bytes().all(|b|b.is_ascii_digit())||(v.len()>1&&v.starts_with('0')){return Err("Invalid relation slot".into());}
 v.parse::<usize>().ok().filter(|n|*n<64).ok_or("Invalid relation slot".into())
}
fn patch_relation(raw:&str,c:&ContentChange)->Result<String,String>{
 let parts:Vec<_>=c.field.split('.').collect();if parts.len()!=4||parts[0]!="relation"||!matches!(parts[1],"prerequisite"|"mutually_exclusive")||!symbol(&c.value){return Err("Invalid focus relation edit".into());}
 let gi=relation_index(parts[2])?;let ri=relation_index(parts[3])?;
 let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;validate_relation_replay(tree)?;
 let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;
 let groups=matches(f,parts[1])?;let(group,d)=body(f,*groups.get(gi).ok_or("Missing relation group")?)?;
 let refs=direct(group)?;let n=*refs.get(ri).ok_or("Missing relation member")?;
 if n.key!="focus"||scalar(group,n)?==c.value.as_str(){return Err("Unsupported or unchanged relation".into());}
 let mut next=raw.to_owned();next.replace_range(a+b+d+n.span.0..a+b+d+n.span.1,&c.value);
 validate_relation_replay(body(&next,identified(&next,"focus_tree",&c.container)?)?.0)?;Ok(next)
}

fn patch_relation_structure(raw:&str,c:&ContentChange)->Result<String,String>{
 let mut parts=c.field.splitn(3,'.');if parts.next()!=Some("relation_structure"){return Err("Invalid structural relation".into());}
 let kind=parts.next().ok_or("Missing relation kind")?;let target=parts.next().ok_or("Missing relation target")?;
 if !matches!(kind,"prerequisite"|"mutually_exclusive")||!symbol(target)||target==c.id{return Err("Invalid structural relation".into());}
 let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;validate_relation_replay(tree)?;if relation_imports(tree)?.is_empty(){identified(tree,"focus",target)?;}
 let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;
 let mut hits=Vec::new();for group in matches(f,kind)?{let(g,d)=body(f,group)?;let refs=direct(g)?;for row in &refs{if scalar(g,*row)?==target{hits.push((group,d,*row,refs.len()));}}}
 let mut next=raw.to_owned();
 if c.value=="add"{if !hits.is_empty(){return Err("Relation already exists".into());}next.insert_str(a+b+f.len(),&format!(" {kind} = {{ focus = {target} }} "));}
 else if let Some(anchor)=c.value.strip_prefix("add_or:"){
  if kind!="prerequisite"||!symbol(anchor)||!hits.is_empty(){return Err("Invalid or duplicate alternative prerequisite".into());}
  let mut groups=Vec::new();for n in matches(f,kind)?{let(g,_)=body(f,n)?;if direct(g)?.iter().any(|row|scalar(g,*row).is_ok_and(|v|v==anchor)){groups.push(n);}}
  if groups.len()!=1{return Err("Unique existing prerequisite group required".into());}
  let(g,d)=body(f,groups[0])?;next.insert_str(a+b+d+g.len(),&format!(" focus = {target} "));
 }
 else if c.value=="remove"{if hits.len()!=1{return Err("Unique relation target required".into());}let(group,d,row,count)=hits[0];let(start,end)=if count==1{(a+b+(group.key.as_ptr() as usize-f.as_ptr() as usize),a+b+group.span.1)}else{let(g,_)=body(f,group)?;(a+b+d+(row.key.as_ptr() as usize-g.as_ptr() as usize),a+b+d+row.span.1)};if raw[start..end].contains('#'){return Err("Cannot remove a relation containing comments".into());}next.replace_range(start..end,"");}
 else{return Err("Unsupported relation operation".into());}
 validate_relation_replay(body(&next,identified(&next,"focus_tree",&c.container)?)?.0)?;Ok(next)
}
// Build a static shared/joint import closure from exact source definitions. No runtime
// conditions are executed. All potential edges in the closure must validate.
fn validate_source_relations(tree:&str,files:&BTreeMap<String,String>)->Result<(),String>{
 let imports=relation_imports(tree)?;
 if imports.is_empty(){return validate_relations(tree);}
 let mut counts=Counts::new();
 let mut definitions:BTreeMap<String,(&str,&str,Vec<&str>)>=BTreeMap::new();
 let mut uncertain:Vec<(&str,&str)>=Vec::new();
 for (path,raw) in files{
  let rows=match direct(raw){Ok(v)=>v,Err(_)=>{uncertain.push((path,raw));continue;}};
  let mut local=Counts::new();let mut found=Vec::new();let mut invalid=Vec::new();
  let result=(||->Result<(),String>{
   for n in rows{
    if n.key.eq_ignore_ascii_case("focus_tree"){
     if n.key!="focus_tree"{return Err("Unsupported tree root".into());}
     let (t,_)=body(raw,n)?;for node in matches(t,"focus")?{add(&mut local,id(body(t,node)?.0)?);}
    }else if n.key.eq_ignore_ascii_case("shared_focus")||n.key.eq_ignore_ascii_case("joint_focus"){
     let (definition,_)=body(raw,n)?;let key=id(definition)?;add(&mut local,key);
     if !symbol(key)||!matches!(n.key,"shared_focus"|"joint_focus"){invalid.push(definition);continue;}
     match relation_groups(definition,"prerequisite"){
      Ok(groups)=>found.push((key.to_owned(),n.key,definition,groups.into_iter().flatten().collect::<Vec<_>>())),
      Err(_)=>invalid.push(definition),
     }
    }
   }Ok(())
  })();
  if result.is_err(){uncertain.push((path,raw));continue;}
  for (id,n) in local{*counts.entry(id).or_default()+=n;}
  for (key,kind,definition,parents) in found{definitions.insert(key,(kind,definition,parents));}
  for raw in invalid{uncertain.push((path,raw));}
 }
 let mut external:BTreeMap<String,&str>=BTreeMap::new();
 let mut queue:Vec<String>=Vec::new();
 for (name,kind) in imports{
  let (actual,definition,_)=definitions.get(name).ok_or_else(||format!("Missing exact imported focus: {name}"))?;
  if (kind=="joint_focus"&&*actual!="joint_focus")||counts.get(&name.to_ascii_lowercase())!=Some(&1){return Err(format!("Ambiguous or wrong-kind import: {name}"));}
  external.insert(name.to_owned(),*definition);queue.push(name.to_owned());
 }
 let mut children:BTreeMap<String,Vec<&String>>=BTreeMap::new();
 for (name,(_,_,parents)) in &definitions{for parent in parents{children.entry(parent.to_ascii_lowercase()).or_default().push(name);}}
 let mut cursor=0;
 while cursor<queue.len(){
  let parent=queue[cursor].clone();cursor+=1;
  let folded=parent.to_ascii_lowercase();
  for &name in children.get(&folded).into_iter().flatten(){
   let (_,definition,parents)=&definitions[name];
   if external.contains_key(name){continue;}
   if !parents.contains(&parent.as_str())||counts.get(&name.to_ascii_lowercase())!=Some(&1){return Err(format!("Ambiguous focus descendant: {name}"));}
   external.insert(name.clone(),*definition);queue.push(name.clone());
   if external.len()>FOCUS_NODE_LIMIT{return Err("Imported focus limit".into());}
  }
 }
 let wanted:Vec<_>=external.keys().map(|s|s.to_ascii_lowercase()).collect();
 for (path,raw) in uncertain{let lower=raw.to_ascii_lowercase();if wanted.iter().any(|id|lower.contains(id)){return Err(format!("Unresolved imported focus source: {path}"));}}
 validate_relation_graph(tree,&external,false)
}
fn relation_family(c:&ContentChange)->Option<((String,String,String),bool)>{
 if c.kind!="focus"{return None;}let mut parts=c.field.splitn(3,'.');let mode=match parts.next()?{"relation"=>false,"relation_structure"=>true,_=>return None};let kind=parts.next()?;if !matches!(kind,"prerequisite"|"mutually_exclusive"){return None;}
 Some(((c.container.to_ascii_lowercase(),c.id.to_ascii_lowercase(),kind.to_owned()),mode))
}

fn focus_insertion(c:&ContentChange)->bool{c.kind=="focus"&&matches!(c.field.as_str(),"focus_create"|"focus_duplicate")}
fn focus_literal_icon(raw:&str,tree_id:&str,focus_id:&str)->Result<String,String>{
 let(tree,_)=body(raw,identified(raw,"focus_tree",tree_id)?)?;
 let(f,_)=body(tree,identified(tree,"focus",focus_id)?)?;
 sprite("focus",scalar(f,unique(f,"icon")?)?)
}
fn focus_id_reference(text:&str,target:&str)->bool{
 text.split(|c:char|!c.is_ascii_alphanumeric()&&!matches!(c,'_'|'.'|':'|'-')).any(|v|v.eq_ignore_ascii_case(target))
}
fn patch_focus_insertion(raw:&str,c:&ContentChange)->Result<String,String>{
 if !symbol(&c.container)||!symbol(&c.id)||c.value.len()>320{return Err("Invalid structural focus identity".into());}
 let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;
 layout(tree)?;validate_relations(tree)?;
 for n in direct(raw)?{
  if n.key.eq_ignore_ascii_case("focus_tree"){
   let(t,_)=body(raw,n)?;
   for f in matches(t,"focus")?{if id(body(t,f)?.0)?.eq_ignore_ascii_case(&c.id){return Err("Focus ID already exists".into());}}
  }else if n.key.eq_ignore_ascii_case("shared_focus")||n.key.eq_ignore_ascii_case("joint_focus"){
   if id(body(raw,n)?.0)?.eq_ignore_ascii_case(&c.id){return Err("Focus ID already exists".into());}
  }
 }
 let p:Vec<_>=c.value.split(',').collect();
 let new=match (c.field.as_str(),p.as_slice()){
  ("focus_create",[x,y,cost,icon])=>{
   let x=coordinate(x)?;let y=coordinate(y)?;
   if !numeric(cost,10000.0,false,true){return Err("Invalid focus cost".into());}
   sprite("focus",icon)?;
   format!("focus = {{ id = {} icon = {icon} x = {x} y = {y} cost = {cost} completion_reward = {{ }} }}",c.id)
  },
  ("focus_duplicate",[source,x,y])=>{
   if !symbol(source){return Err("Invalid source focus identity".into());}
   let x=coordinate(x)?.to_string();let y=coordinate(y)?.to_string();
   focus_literal_icon(raw,&c.container,source)?;
   let node=identified(tree,"focus",source)?;let(f,b)=body(tree,node)?;
   if !matches(f,"relative_position_id")?.is_empty(){return Err("Relative source focus requires explicit migration".into());}
   let id_field=unique(f,"id")?;
   let start=node.key.as_ptr() as usize-tree.as_ptr() as usize;let end=node.span.1;
   let remainder=format!("{}{}",&tree[start..b+id_field.span.0],&tree[b+id_field.span.1..end]);
   if focus_id_reference(&remainder,source){return Err("Source focus contains a self reference".into());}
   let mut copy=tree[start..end].to_owned();
   let mut edits=[(id_field,c.id.as_str()),(unique(f,"x")?,x.as_str()),(unique(f,"y")?,y.as_str())];
   edits.sort_by_key(|(n,_)|std::cmp::Reverse(n.span.0));
   for(n,v)in edits{copy.replace_range(b+n.span.0-start..b+n.span.1-start,v);}
   copy
  },
  _=>return Err("Invalid structural focus operation".into())
 };
 let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};
 let mut next=raw.to_owned();next.insert_str(a+tree.len(),&format!("{nl}\t{new}{nl}"));
 let(t,_)=body(&next,identified(&next,"focus_tree",&c.container)?)?;layout(t)?;validate_relations(t)?;
 Ok(next)
}
fn idea_insertion(c:&ContentChange)->bool{c.kind=="idea"&&matches!(c.field.as_str(),"idea_create"|"idea_duplicate")}
fn content_insertion(c:&ContentChange)->bool{focus_insertion(c)||idea_insertion(c)}
fn idea_identity(s:&str)->bool{symbol(s)&&!metadata(&s.to_ascii_lowercase())}
fn idea_literal_sprite(raw:&str,id:&str)->Result<String,String>{
 let(root,_)=body(raw,unique(raw,"ideas")?)?;let(group,_)=body(root,unique(root,"country")?)?;
 let(n,_)=body(group,unique(group,id)?)?;sprite("idea",scalar(n,unique(n,"picture")?)?)
}
fn patch_idea_insertion(raw:&str,c:&ContentChange)->Result<String,String>{
 if c.container!="country"||!idea_identity(&c.id)||c.value.len()>128{return Err("Unsupported national spirit operation".into());}
 let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,"country")?)?;
 for g in direct(root)?{if g.assigned&&g.body.is_some(){let(inner,_)=body(root,g)?;if direct(inner)?.iter().any(|n|n.key.eq_ignore_ascii_case(&c.id)){return Err("Idea ID already exists".into());}}}
 let new=if c.field=="idea_create"{
  sprite("idea",&c.value)?;
  format!("{} = {{ picture = {} allowed = {{ always = yes }} cost = 0 removal_cost = 0 modifier = {{ }} }}",c.id,c.value)
 }else{
  if !idea_identity(&c.value){return Err("Invalid source idea ID".into());}
  idea_literal_sprite(raw,&c.value)?;
  let node=unique(group,&c.value)?;body(group,node)?;
  let start=node.key.as_ptr() as usize-group.as_ptr() as usize;
  let remainder=&group[start+node.key.len()..node.span.1];
  if focus_id_reference(remainder,&c.value){return Err("Source idea contains a self reference".into());}
  format!("{}{remainder}",c.id)
 };
 let nl=if raw.contains("\r\n"){"\r\n"}else{"\n"};
 let mut next=raw.to_owned();next.insert_str(a+b+group.len(),&format!("{nl}\t{new}{nl}"));
 idea_literal_sprite(&next,&c.id)?;Ok(next)
}
fn structural_modifier(key:&str)->bool{matches!(key,"political_power_factor"|"political_power_gain"|"stability_factor"|"war_support_factor"|"research_speed_factor"|"consumer_goods_factor"|"conscription_factor"|"industrial_capacity_factory"|"production_speed_buildings_factor"|"political_advisor_cost_factor"|"drift_defence_factor"|"justify_war_goal_time")}
fn script_value(kind:&str,block:&str,key:&str,v:&str)->bool{
 if kind=="idea"&&block=="modifier"{return structural_modifier(key)&&numeric(v,1000000.0,true,false);}
 let condition=match kind{"focus"=>matches!(block,"available"|"bypass"|"allow_branch"),"idea"=>matches!(block,"allowed"|"available"|"visible"|"cancel"),_=>false};
 if condition{return matches!(key,"always"|"has_war"|"is_puppet"|"has_capitulated"|"is_ai")&&matches!(v,"yes"|"no");}
 let effect=match kind{"focus"=>matches!(block,"completion_reward"|"select_effect"),"idea"=>matches!(block,"on_add"|"on_remove"),_=>false};
 if !effect{return false;}
 let limit=match key{"add_political_power"=>100000.0,"add_stability"|"add_war_support"=>1.0,"add_manpower"=>100000000.0,"add_command_power"=>10000.0,_=>return false};
 if key=="add_manpower"{let digits=v.strip_prefix('+').or_else(||v.strip_prefix('-')).unwrap_or(v);if digits.is_empty()||!digits.bytes().all(|b|b.is_ascii_digit()){return false;}}
 numeric(v,limit,true,false)
}
fn patch_content_script(raw:&str,c:&ContentChange)->Result<String,String>{
 let mut parts:Vec<_>=c.field.split('.').collect();
 if c.kind=="idea"&&parts.len()==2&&parts[0]=="modifier"{parts.insert(0,"script");}
 if !(3..=6).contains(&parts.len())||parts[0]!="script"||!symbol(&c.container)||!symbol(&c.id){return Err("Unsupported script field".into());}
 let(block,key)=(parts[1],parts[parts.len()-1]);
 let logic=&parts[2..parts.len()-1];
 let removal=c.kind=="idea"&&block=="modifier"&&structural_modifier(key)&&c.value=="remove";
 if !removal&&!script_value(&c.kind,block,key,&c.value){return Err("Unsupported script field or value".into());}
 if logic.iter().any(|g|!matches!(*g,"AND"|"OR"|"NOT")||!script_value(&c.kind,block,key,"yes")){return Err("Unsupported logical group".into());}
 let(inner,offset)=if c.kind=="focus"{let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;(f,a+b)}
 else{if c.kind!="idea"||c.container!="country"||!idea_identity(&c.id){return Err("Only country national spirits are supported".into());}let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,"country")?)?;let(n,d)=body(group,unique(group,&c.id)?)?;(n,a+b+d)};
 let mut next=raw.to_owned();
 if matches(inner,block)?.is_empty(){
  if !logic.is_empty()||removal{return Err("Missing existing script field".into());}
  next.insert_str(offset+inner.len(),&format!(" {block} = {{ {key} = {} }} ",c.value));
 }else{
  let(outer,a)=body(inner,unique(inner,block)?)?;
  let(mut group,mut b)=(outer,0);
  for g in logic{let(n,delta)=body(group,unique(group,g)?)?;group=n;b+=delta;}
  if matches(group,key)?.is_empty(){if removal{return Err("Missing modifier".into());}next.insert_str(offset+a+b+group.len(),&format!(" {key} = {} ",c.value));}
  else{
   let n=unique(group,key)?;let old=scalar(group,n)?;
   if !script_value(&c.kind,block,key,old)||old==c.value{return Err("Existing dynamic, unsupported or unchanged script value".into());}
   if removal{let start=n.key.as_ptr() as usize-group.as_ptr() as usize;if group[start..n.span.1].contains('#'){return Err("Cannot remove a field containing comments".into());}next.replace_range(offset+a+b+start..offset+a+b+n.span.1,"");}
   else{next.replace_range(offset+a+b+n.span.0..offset+a+b+n.span.1,&c.value);}
  }
 }
 Ok(next)
}
fn logic_name(s:&str)->bool{matches!(s,"AND"|"OR"|"NOT")}
fn bounded_logic_group(raw:&str,kind:&str,block:&str,depth:usize)->Result<(),String>{
 if depth>3||raw.contains('#'){return Err("Group contains unsupported syntax or comments".into());}
 // The native direct parser skips bare anonymous blocks. Explicitly reject them:
 // all tokens must belong to one of the parsed named assignment spans.
 let rows=direct(raw)?;let mut seen=HashSet::new();let mut end=0;
 for n in rows{
  let start=n.key.as_ptr() as usize-raw.as_ptr() as usize;
  if !raw[end..start].trim().is_empty()||!seen.insert(n.key.to_ascii_lowercase())||!n.assigned{return Err("Unsupported logical group content".into());}
  if logic_name(n.key){bounded_logic_group(body(raw,n)?.0,kind,block,depth+1)?;}
  else if !script_value(kind,block,n.key,scalar(raw,n)?){return Err("Unsupported logical condition".into());}
  end=n.span.1;
 }
 if !raw[end..].trim().is_empty(){return Err("Unsupported logical group content".into());}Ok(())
}
fn patch_content_group(raw:&str,c:&ContentChange)->Result<String,String>{
 let p:Vec<_>=c.field.split('.').collect();
 if !(3..=5).contains(&p.len())||p[0]!="script_group"||!symbol(&c.container)||!symbol(&c.id)||!script_value(&c.kind,p[1],"always","yes")||p[2..].iter().any(|g|!logic_name(g)){return Err("Invalid logical group path".into());}
 let block=p[1];let path=&p[2..];let name=path[path.len()-1];
 let(inner,offset)=if c.kind=="focus"{let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;(f,a+b)}
 else{if c.kind!="idea"||c.container!="country"||!idea_identity(&c.id){return Err("Only country national spirits are supported".into());}let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,"country")?)?;let(n,d)=body(group,unique(group,&c.id)?)?;(n,a+b+d)};
 let seed=if c.value=="remove"{None}else{let(k,v)=c.value.split_once('=').ok_or("Missing initial condition")?;if !script_value(&c.kind,block,k,v){return Err("Invalid initial condition".into());}Some(format!("{name} = {{ {k} = {v} }}"))};
 let mut next=raw.to_owned();
 if matches(inner,block)?.is_empty(){
  if path.len()!=1{return Err("Missing parent logical group".into());}
  let text=seed.ok_or("Missing logical group")?;next.insert_str(offset+inner.len(),&format!(" {block} = {{ {text} }} "));return Ok(next)
 }
 let(mut parent,mut a)=body(inner,unique(inner,block)?)?;
 for g in &path[..path.len()-1]{let(n,b)=body(parent,unique(parent,g)?)?;parent=n;a+=b;}
 if matches(parent,name)?.is_empty(){
  let text=seed.ok_or("Missing logical group")?;next.insert_str(offset+a+parent.len(),&format!(" {text} "));
 }else{
  if seed.is_some(){return Err("Logical group already exists".into());}
  let n=unique(parent,name)?;let start=n.key.as_ptr() as usize-parent.as_ptr() as usize;
  if parent[start..n.span.1].contains('#'){return Err("Group contains comments".into());}
  bounded_logic_group(body(parent,n)?.0,&c.kind,block,path.len())?;
  next.replace_range(offset+a+start..offset+a+n.span.1,"");
 }
 Ok(next)
}
fn conditional_block(kind:&str,block:&str)->bool{match kind{"focus"=>matches!(block,"completion_reward"|"select_effect"),"idea"=>matches!(block,"on_add"|"on_remove"),_=>false}}
fn conditional_trigger(key:&str,v:&str)->bool{script_value("focus","available",key,v)}
fn conditional_body<'a>(raw:&'a str,c:&ContentChange)->Result<(&'a str,usize),String>{
 if !symbol(&c.container)||!symbol(&c.id){return Err("Invalid content identity".into());}
 if c.kind=="focus"{let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;let(f,b)=body(tree,identified(tree,"focus",&c.id)?)?;Ok((f,a+b))}
 else{if c.kind!="idea"||c.container!="country"||!idea_identity(&c.id){return Err("Only country national spirits are supported".into());}let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,"country")?)?;let(n,d)=body(group,unique(group,&c.id)?)?;Ok((n,a+b+d))}
}
fn if_chain_safe(raw:&str)->Result<(),String>{
 if direct(raw)?.iter().any(|n|n.key.eq_ignore_ascii_case("else")||n.key.eq_ignore_ascii_case("else_if")){return Err("Conditional chain with else or else_if is read only".into());}Ok(())
}
fn conditional_parent<'a>(inner:&'a str,block:&str,depth:&str)->Result<Option<(&'a str,usize)>,String>{
 if !matches!(depth,"1"|"2"){return Err("Invalid conditional depth".into());}
 if matches(inner,block)?.is_empty(){return if depth=="1"{Ok(None)}else{Err("Missing parent conditional effect".into())};}
 let(mut parent,mut a)=body(inner,unique(inner,block)?)?;if_chain_safe(parent)?;
 if depth=="2"{let(n,b)=body(parent,unique(parent,"if")?)?;parent=n;a+=b;if_chain_safe(parent)?;}
 Ok(Some((parent,a)))
}
fn patch_conditional_effect(raw:&str,c:&ContentChange)->Result<String,String>{
 let p:Vec<_>=c.field.split('.').collect();
 if p.len()!=5||p[0]!="script_if"||!conditional_block(&c.kind,p[1])||!matches!(p[3],"limit"|"effect"){return Err("Invalid conditional field".into());}
 let check=|v:&str|if p[3]=="limit"{conditional_trigger(p[4],v)}else{script_value(&c.kind,p[1],p[4],v)};
 if !check(&c.value){return Err("Invalid conditional value".into());}
 let(inner,offset)=conditional_body(raw,c)?;let(parent,a)=conditional_parent(inner,p[1],p[2])?.ok_or("Missing conditional effect")?;
 let(group,b)=body(parent,unique(parent,"if")?)?;let(limit,l)=body(group,unique(group,"limit")?)?;
 let(target,d)=if p[3]=="limit"{(limit,l)}else{(group,0)};
 let mut next=raw.to_owned();let base=offset+a+b+d;
 if matches(target,p[4])?.is_empty(){next.insert_str(base+target.len(),&format!(" {} = {} ",p[4],c.value));}
 else{let n=unique(target,p[4])?;let old=scalar(target,n)?;if !check(old)||old==c.value{return Err("Unsupported or unchanged conditional value".into());}next.replace_range(base+n.span.0..base+n.span.1,&c.value);}
 Ok(next)
}
fn removable_conditional(raw:&str,kind:&str,block:&str)->Result<(),String>{
 if raw.contains('#'){return Err("Conditional group contains comments".into());}
 let limit=unique(raw,"limit")?;bounded_logic_group(body(raw,limit)?.0,"focus","available",0)?;
 let mut end=0;let mut seen=HashSet::new();
 for n in direct(raw)?{
  let start=n.key.as_ptr() as usize-raw.as_ptr() as usize;
  if !raw[end..start].trim().is_empty()||!seen.insert(n.key.to_ascii_lowercase())||!n.assigned{return Err("Unsupported conditional group".into());}
  if n.key!="limit"&&!script_value(kind,block,n.key,scalar(raw,n)?){return Err("Unsupported conditional effect".into());}
  end=n.span.1;
 }
 if !raw[end..].trim().is_empty(){return Err("Unsupported conditional group".into());}Ok(())
}
fn patch_conditional_group(raw:&str,c:&ContentChange)->Result<String,String>{
 let p:Vec<_>=c.field.split('.').collect();
 if p.len()!=3||p[0]!="script_if_group"||!conditional_block(&c.kind,p[1]){return Err("Invalid conditional group identity".into());}
 let(inner,offset)=conditional_body(raw,c)?;let parent=conditional_parent(inner,p[1],p[2])?;
 let seed=if c.value=="remove"{None}else{
  let(a,b)=c.value.split_once(';').ok_or("Missing condition and effect")?;
  let(k,v)=a.split_once('=').ok_or("Missing condition")?;let(e,n)=b.split_once('=').ok_or("Missing effect")?;
  if !conditional_trigger(k,v)||!script_value(&c.kind,p[1],e,n){return Err("Invalid initial condition or effect".into());}
  Some(format!("if = {{ limit = {{ {k} = {v} }} {e} = {n} }}"))
 };
 let mut next=raw.to_owned();
 if let Some((parent,a))=parent{
  if matches(parent,"if")?.is_empty(){let text=seed.ok_or("Missing conditional group")?;next.insert_str(offset+a+parent.len(),&format!(" {text} "));}
  else{if seed.is_some(){return Err("Conditional group already exists".into());}let n=unique(parent,"if")?;let start=n.key.as_ptr() as usize-parent.as_ptr() as usize;
   if parent[start..n.span.1].contains('#'){return Err("Conditional group contains comments".into());}
   removable_conditional(body(parent,n)?.0,&c.kind,p[1])?;next.replace_range(offset+a+start..offset+a+n.span.1,"");}
 }else{let text=seed.ok_or("Missing conditional group")?;next.insert_str(offset+inner.len(),&format!(" {} = {{ {text} }} ",p[1]));}
 Ok(next)
}
fn transition_value(value:&str)->Result<(&str,&str),String>{
 let (tree,mode)=value.split_once(',').ok_or("Invalid transition value")?;
 if !symbol(tree)||!matches!(mode,"scalar"|"default"|"yes"|"no"){return Err("Invalid transition value".into());}Ok((tree,mode))
}
fn read_transition<'a>(raw:&'a str,n:Node<'a>)->Result<(&'a str,&'a str),String>{
 if n.body.is_none(){let tree=scalar(raw,n)?;if !symbol(tree){return Err("Dynamic tree reference".into());}return Ok((tree,"scalar"));}
 let (group,_)=body(raw,n)?;let tree=scalar(group,unique(group,"tree")?)?;
 let keep=matches(group,"keep_completed")?;
 let mode=if keep.is_empty(){"default"}else{let mode=scalar(group,unique(group,"keep_completed")?)?;if !matches!(mode,"yes"|"no"){return Err("Unsupported keep_completed".into());}mode};
 if !symbol(tree)||direct(group)?.len()!=(if keep.is_empty(){1}else{2}){return Err("Unsupported tree transition block".into());}
 Ok((tree,mode))
}
fn transition_optional<'a>(raw:&'a str,key:&str)->Result<Option<Node<'a>>,String>{
 let rows=matches(raw,key)?;if rows.is_empty(){Ok(None)}else{Ok(Some(unique(raw,key)?))}
}
fn patch_focus_transition(raw:&str,c:&ContentChange)->Result<String,String>{
 let block=c.field.strip_prefix("transition.").ok_or("Invalid transition field")?;
 if !symbol(&c.container)||!symbol(&c.id)||!matches!(block,"completion_reward"|"select_effect"){return Err("Invalid transition identity".into());}
 let (dest,mode)=transition_value(&c.value)?;
 let (tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;
 let (focus,b)=body(tree,identified(tree,"focus",&c.id)?)?;
 let formatted=if mode=="scalar"{dest.to_owned()}else if mode=="default"{format!("{{ tree = {dest} }}")}else{format!("{{ tree = {dest} keep_completed = {mode} }}")};
 let mut next=raw.to_owned();
 if let Some(group)=transition_optional(focus,block)?{
  let (effect,d)=body(focus,group)?;
  if let Some(row)=transition_optional(effect,"load_focus_tree")?{
   if read_transition(effect,row)?==(dest,mode){return Err("Unchanged transition".into());}
   if effect[row.span.0..row.span.1].contains('#'){return Err("Transition contains comments".into());}
   next.replace_range(a+b+d+row.span.0..a+b+d+row.span.1,&formatted);
  }else{next.insert_str(a+b+d+effect.len(),&format!(" load_focus_tree = {formatted} "));}
 }else{next.insert_str(a+b+focus.len(),&format!(" {block} = {{ load_focus_tree = {formatted} }} "));}
 direct(&next)?;Ok(next)
}
fn verify_transition_target(dest:&str,files:&BTreeMap<String,String>)->Result<(),String>{
 let mut count=0;let mut exact=false;
 for (path,raw) in files{
  let result=(||->Result<(usize,bool),String>{
   let mut n=0;let mut hit=false;
   for root in matches(raw,"focus_tree")?{let name=id(body(raw,root)?.0)?;if name.eq_ignore_ascii_case(dest){n+=1;if root.key=="focus_tree"&&name==dest{hit=true;}}}
   Ok((n,hit))
  })();
  match result{Ok((n,hit))=>{count+=n;exact|=hit;},Err(e)=>{if raw.to_ascii_lowercase().contains(&dest.to_ascii_lowercase()){return Err(format!("Unresolved destination tree in {path}: {e}"));}}}
 }
 if count!=1||!exact{return Err("Unique exact destination focus tree required".into());}Ok(())
}
fn patch(raw:&str,c:&ContentChange)->Result<String,String>{
 if c.kind=="focus"&&c.field.starts_with("transition."){return patch_focus_transition(raw,c);}
 if c.field.starts_with("script_if_group."){return patch_conditional_group(raw,c);}
 if c.field.starts_with("script_if."){return patch_conditional_effect(raw,c);}
 if c.field.starts_with("script_group."){return patch_content_group(raw,c);}
 if c.field.starts_with("script.modifier."){return Err("Use canonical modifier field identity".into());}
 if c.kind=="idea"&&c.container=="country"&&c.field.strip_prefix("modifier.").is_some_and(structural_modifier){return patch_content_script(raw,c);}
 if c.field.starts_with("script."){return patch_content_script(raw,c);}
 if idea_insertion(c){return patch_idea_insertion(raw,c);}
 if focus_insertion(c){return patch_focus_insertion(raw,c);}
 if trait_kind(&c.kind){return patch_trait(raw,c);}
 if is_loc(&c.field){return patch_loc(raw,c);}
 if !symbol(&c.container)||!symbol(&c.id){return Err("Invalid content identity".into());}
 if c.kind=="focus"&&c.field.starts_with("relation_structure."){return patch_relation_structure(raw,c);}
 if c.kind=="focus"&&c.field.starts_with("relation."){return patch_relation(raw,c);}
 if c.kind=="focus"&&c.field=="position"{return patch_position(raw,c); }
 if (c.kind=="focus"&&c.field=="icon")||(c.kind=="idea"&&c.field=="picture"){return patch_icon(raw,c);}
 let (inner,offset,key,limit,minus,positive)=match c.kind.as_str(){
 "focus" if c.field=="cost"=>{let(tree,a)=body(raw,identified(raw,"focus_tree",&c.container)?)?;let(focus,b)=body(tree,identified(tree,"focus",&c.id)?)?;(focus,a+b,"cost",10000.0,false,true)},
 "idea" if !metadata(&c.id)=>{let(root,a)=body(raw,unique(raw,"ideas")?)?;let(group,b)=body(root,unique(root,&c.container)?)?;let(idea,d)=body(group,unique(group,&c.id)?)?;
  if let Some(key)=c.field.strip_prefix("modifier."){if key.is_empty()||!key.bytes().all(|b|b.is_ascii_alphanumeric()||b==b'_'){return Err("Invalid modifier key".into());}let(m,e)=body(idea,unique(idea,"modifier")?)?;(m,a+b+d+e,key,1000000.0,true,false)}
  else if matches!(c.field.as_str(),"cost"|"removal_cost"){(idea,a+b+d,c.field.as_str(),1000000.0,true,false)}
  else{return Err("Unsupported idea field".into());}},
 _=>return Err("Unsupported content edit".into())
 };
 let n=unique(inner,key)?;let old=scalar(inner,n)?;
 if !numeric(old,limit,minus,positive)||!numeric(&c.value,limit,minus,positive)||c.kind=="idea"&&!c.field.starts_with("modifier.")&&(old.parse::<f64>().unwrap_or(-1.0)<0.0||c.value.parse::<f64>().unwrap_or(-1.0)<0.0){return Err("Invalid existing or replacement content number".into());}
 if old==c.value{return Err("Unchanged content field".into());}
 let mut next=raw.to_owned();next.replace_range(offset+n.span.0..offset+n.span.1,&c.value);Ok(next)
}
fn folder(kind:&str)->Result<&'static str,String>{match kind{"focus"=>Ok("common/national_focus"),"idea"=>Ok("common/ideas"),"country_trait"=>Ok("common/country_leader"),"unit_trait"=>Ok("common/unit_leader"),_=>Err("Unsupported content domain".into())}}
fn filename<'a>(path:&'a str,kind:&str)->Result<&'a str,String>{
 let name=path.strip_prefix(folder(kind)?).and_then(|s|s.strip_prefix('/')).ok_or("Wrong content folder")?;
 if !name.ends_with(".txt")||!name.bytes().all(|b|b.is_ascii_alphanumeric()||matches!(b,b'_'|b'.'|b' '|b'-')){return Err("Invalid content filename".into());}Ok(name)
}
type Counts=BTreeMap<String,usize>;
fn add(counts:&mut Counts,key:&str){*counts.entry(key.to_lowercase()).or_default()+=1;}
fn catalog(kind:&str,files:&BTreeMap<String,String>)->Result<(Counts,Counts),String>{
 let(mut ids,mut roots)=(Counts::new(),Counts::new());
 for raw in files.values(){
  if kind=="focus"{for n in direct(raw)?{if n.key.eq_ignore_ascii_case("focus_tree"){if n.key!="focus_tree"{return Err("Unsupported focus tree root".into());}let(tree,_)=body(raw,n)?;add(&mut roots,id(tree)?);for f in matches(tree,"focus")?{if f.key!="focus"{return Err("Unsupported focus root".into());}add(&mut ids,id(body(tree,f)?.0)?);}}
   else if n.key.eq_ignore_ascii_case("shared_focus")||n.key.eq_ignore_ascii_case("joint_focus"){add(&mut ids,id(body(raw,n)?.0)?);}}}
  else if trait_kind(kind){if matches(raw,"leader_traits")?.is_empty(){continue;}let(root,_)=body(raw,unique(raw,"leader_traits")?)?;for n in direct(root)?{if !n.assigned||n.body.is_none()||!symbol(n.key){return Err("Unsupported trait definition".into());}add(&mut ids,n.key);}}
  else{if matches(raw,"ideas")?.is_empty(){continue;}let(root,_)=body(raw,unique(raw,"ideas")?)?;for g in direct(root)?{if !g.assigned||g.body.is_none(){continue;}let(group,_)=body(root,g)?;for n in direct(group)?{if n.assigned&&n.body.is_some()&&!metadata(n.key){add(&mut ids,n.key);}}}}
 }
 Ok((ids,roots))
}

// Keep complete reads mandatory. A malformed unrelated file is not evidence of
// an absent identity unless its entire original text lacks every requested ID.
// Case-folded substring checks deliberately over-block comments/references.
// Never skip the file that will be patched, or relax trait catalog validation.
fn scoped_catalog(kind:&str,files:&BTreeMap<String,String>,drafts:&[ContentDraft])->Result<(Counts,Counts),String>{
 if !matches!(kind,"focus"|"idea"){return catalog(kind,files);}
 let mut requested=HashSet::new();let mut edited=HashSet::new();
 for d in drafts{for c in d.changes.iter().filter(|c|c.kind==kind){
  if !symbol(&c.id){return Err("Invalid requested content identity".into());}
  requested.insert(c.id.to_lowercase());
  if !is_loc(&c.field){
   edited.insert(filename(&d.path,kind)?.to_ascii_lowercase());
   if kind=="focus"{if !symbol(&c.container){return Err("Invalid requested focus tree identity".into());}requested.insert(c.container.to_lowercase());}
   if kind=="focus"&&c.field.starts_with("transition."){let (dest,_)=transition_value(&c.value)?;requested.insert(dest.to_lowercase());}
   if c.field=="focus_duplicate"{let id=c.value.split(',').next().ok_or("Missing clone source")?;if !symbol(id){return Err("Invalid clone source".into());}requested.insert(id.to_lowercase());}
   if c.field=="idea_duplicate"{if !symbol(&c.value){return Err("Invalid clone source".into());}requested.insert(c.value.to_lowercase());}
   if c.field.starts_with("relation."){if !symbol(&c.value){return Err("Invalid relation target".into());}requested.insert(c.value.to_lowercase());}
   if let Some(target)=c.field.strip_prefix("relation_structure.").and_then(|s|s.split_once('.').map(|(_,t)|t)){if !symbol(target){return Err("Invalid relation target".into());}requested.insert(target.to_lowercase());if let Some(anchor)=c.value.strip_prefix("add_or:"){if !symbol(anchor){return Err("Invalid prerequisite anchor".into());}requested.insert(anchor.to_lowercase());}}
  }
 }}
 let(mut ids,mut roots)=(Counts::new(),Counts::new());
 for(path,raw)in files{
  match catalog(kind,&BTreeMap::from([(path.clone(),raw.clone())])){
   Ok((local_ids,local_roots))=>{for(k,n)in local_ids{*ids.entry(k).or_default()+=n;}for(k,n)in local_roots{*roots.entry(k).or_default()+=n;}},
   Err(e)=>{let folded=raw.to_lowercase();if edited.contains(&path.to_ascii_lowercase())||requested.iter().any(|key|folded.contains(key)){return Err(format!("Unresolved content identity in {path}: {e}"));}}
  }
 }
 Ok((ids,roots))
}

#[cfg(test)]
fn prepare(source:&Path,drafts:&[ContentDraft])->Result<Vec<(String,Vec<u8>)>,String>{prepare_with_gfx(source,drafts,&HashSet::new())}
// Cross-domain export checks use only explicitly authored localisation keys,
// not every untouched key copied from a vanilla source file.
pub(crate) fn authored_loc_keys(drafts:&[ContentDraft])->Result<Vec<(String,String,String)>,String>{
 let mut keys=Vec::new();
 for d in drafts{for c in &d.changes{if is_loc(&c.field){keys.push((c.container.clone(),loc_key(c)?.to_ascii_lowercase(),d.path.clone()));}}}
 Ok(keys)
}
pub(crate) fn prepare_with_gfx(source:&Path,drafts:&[ContentDraft],generated:&HashSet<String>)->Result<Vec<(String,Vec<u8>)>,String>{
 if drafts.len()>32{return Err("Too many content files".into());}let mut seen=HashSet::new();let mut total=0usize;let mut domains=BTreeMap::new();let mut out=Vec::new();let mut sprites=HashSet::new();let mut locales:BTreeMap<String,BTreeMap<String,String>>=BTreeMap::new();let mut loc_keys=HashSet::new();
 let mut new_focus_ids=HashSet::new();
 for d in drafts{for c in &d.changes{if content_insertion(c)&&!new_focus_ids.insert((c.kind.clone(),c.id.to_ascii_lowercase())){return Err("Duplicate project content ID".into());}}}
 for d in drafts{
  if d.changes.is_empty()||d.changes.len()>128||d.original==d.modified||!seen.insert(d.path.to_ascii_lowercase()){return Err("Invalid content draft".into());}
  total=total.saturating_add(d.original.len()).saturating_add(d.modified.len());if total>32*1024*1024{return Err("Content draft size limit".into());}
  let kind=d.changes[0].kind.as_str();let loc=is_loc(&d.changes[0].field);let lang=d.changes[0].container.as_str();
  if !domains.contains_key(kind){let dir=source.join(folder(kind)?);if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected content source".into());}let files=crate::mod_export::flat_country_texts(source,folder(kind)?)?;if files.is_empty()||files.len()>2000||files.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Invalid content catalog size".into());}let counts=scoped_catalog(kind,&files,drafts)?;domains.insert(kind.to_owned(),(files,counts));}
  let(files,(ids,roots))=domains.get(kind).ok_or("Content catalog unavailable")?;
  if loc{
   if !loc_path(&d.path,kind,lang){return Err("Invalid localisation path".into());}
   if !locales.contains_key(lang){let dir=source.join("localisation").join(lang);if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected localisation folder".into());}let mut files=BTreeMap::new();read_loc(source,&dir,lang,&mut files,&mut 0,0)?;let mut folded=HashSet::new();if files.keys().any(|p|!folded.insert(p.to_ascii_lowercase())){return Err("Ambiguous localisation path".into());}locales.insert(lang.into(),files);}
   if locales[lang].get(&d.path)!=Some(&d.original){return Err("Stale localisation source".into());}
  }else if files.get(filename(&d.path,kind)?)!=Some(&d.original){return Err("Stale or missing content source".into());}
  let mut raw=d.original.clone();let mut fields=HashSet::new();let mut relation_modes=BTreeMap::new();
  for c in &d.changes{
   let folded=c.id.to_ascii_lowercase();
   let original_count=ids.get(&c.id.to_lowercase());
   let valid_id=if content_insertion(c){original_count.is_none()&&!loc}else{original_count==Some(&1)||new_focus_ids.contains(&(c.kind.clone(),folded))&&original_count.is_none()};
   if c.kind!=kind||is_loc(&c.field)!=loc||!valid_id||!loc&&kind=="focus"&&roots.get(&c.container.to_lowercase())!=Some(&1)||!fields.insert((c.container.to_lowercase(),c.id.to_lowercase(),c.field.to_lowercase())){return Err("Ambiguous or duplicate content identity".into());}
   if (c.kind=="focus"&&c.field=="icon")||(c.kind=="idea"&&c.field=="picture"){sprites.insert(sprite(&c.kind,&c.value)?);}
   if loc{if c.container!=lang||!loc_keys.insert((lang.to_owned(),loc_key(c)?.to_ascii_lowercase())){return Err("Mixed languages or duplicate localisation key".into());}verify_loc(&locales[lang],&d.path,c)?;}
   if let Some((key,mode))=relation_family(c){if relation_modes.insert(key,mode).is_some_and(|prior|prior!=mode){return Err("Restore slot edits before structural relation changes".into());}}
   if c.kind=="focus"&&c.field.starts_with("transition."){let(dest,_)=transition_value(&c.value)?;if roots.get(&dest.to_lowercase())!=Some(&1){return Err("Missing or ambiguous transition tree".into());}verify_transition_target(dest,files)?;}
   let relation=relation_family(c).is_some();
   if relation{validate_source_relations(body(&raw,identified(&raw,"focus_tree",&c.container)?)?.0,files)?;}
   raw=patch(&raw,c)?;
   if relation{validate_source_relations(body(&raw,identified(&raw,"focus_tree",&c.container)?)?.0,files)?;}
   if focus_insertion(c){sprites.insert(focus_literal_icon(&raw,&c.container,&c.id)?);}
   if idea_insertion(c){sprites.insert(idea_literal_sprite(&raw,&c.id)?);}
  }
  if raw!=d.modified{return Err("Content replay mismatch".into());}out.push((d.path.clone(),raw.into_bytes()));
 }
 sprites.retain(|name|!generated.contains(name));crate::mod_export::verify_content_sprites(source,&sprites)?;Ok(out)
}
#[tauri::command]
pub async fn preflight_content_edits(drafts:Vec<ContentDraft>,gfx_edits:Option<Vec<crate::mod_export::GenericGfxDraft>>)->Result<(),String>{
 tauri::async_runtime::spawn_blocking(move||{let source=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(err)?;let generated=crate::mod_export::validated_generated_sprites(&source,gfx_edits.as_deref().unwrap_or(&[]))?;prepare_with_gfx(&source,&drafts,&generated).map(|_|())}).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 fn change(kind:&str,container:&str,id:&str,field:&str,value:&str)->ContentChange{ContentChange{kind:kind.into(),container:container.into(),id:id.into(),field:field.into(),value:value.into()}}
 #[test]fn preserves_bytes_and_rejects_ambiguous_or_dynamic(){let raw="\u{feff}# header\r\nfocus_tree={id=t focus={id=a cost=5 x=@x completion_reward={foo=1}}}";let c=change("focus","t","a","cost","7.5");assert_eq!(patch(raw,&c).unwrap(),raw.replace("cost=5","cost=7.5"));assert!(patch(&raw.replace("cost=5","cost=@x"),&c).is_err());assert!(patch(&raw.replace("cost=5","cost=5 COST=6"),&c).is_err());let idea="ideas={country={s={cost=10 modifier={a=-0.1 b=2 b=3}} other={cost=5}}}";assert_eq!(patch(idea,&change("idea","country","s","modifier.a","0.2")).unwrap(),idea.replace("-0.1","0.2"));assert!(patch(idea,&change("idea","country","s","modifier.b","2")).is_err());assert!(patch(idea,&change("idea","country","s","cost","-1")).is_err());}

 #[test]fn scoped_catalog_requires_complete_requested_identity_evidence(){
  let good="focus_tree={id=tree_good focus={id=GOOD_focus cost=5}}";
  let edit=change("focus","tree_good","GOOD_focus","cost","7");
  let d=ContentDraft{path:"common/national_focus/good.txt".into(),original:good.into(),modified:patch(good,&edit).unwrap(),changes:vec![edit]};
  let mut files=BTreeMap::from([("good.txt".into(),good.into()),("broken.txt".into(),"focus_tree={id=other_tree focus={id=OTHER_focus}".into())]);
  let (ids,roots)=scoped_catalog("focus",&files,std::slice::from_ref(&d)).unwrap();assert_eq!(ids["good_focus"],1);assert_eq!(roots["tree_good"],1);
  files.insert("broken.txt".into(),"focus_tree={id=other_tree focus={id=good_FOCUS}".into());assert!(scoped_catalog("focus",&files,std::slice::from_ref(&d)).is_err());
  files.insert("broken.txt".into(),"focus_tree={id=TREE_GOOD".into());assert!(scoped_catalog("focus",&files,std::slice::from_ref(&d)).is_err());
  files.insert("broken.txt".into(),"focus_tree={id=other".into());files.insert("good.txt".into(),"focus_tree={id=unrelated".into());assert!(scoped_catalog("focus",&files,std::slice::from_ref(&d)).is_err());
 }
 #[test]fn scoped_idea_catalog_blocks_hidden_new_identity_and_preserves_other_counts(){
  let good="ideas={country={GOOD_spirit={picture=example}}}";
  let c=change("idea","country","NEW_spirit","idea_create","example");
  let d=ContentDraft{path:"common/ideas/good.txt".into(),original:good.into(),modified:patch(good,&c).unwrap(),changes:vec![c]};
  let mut files=BTreeMap::from([("good.txt".into(),good.into()),("broken.txt".into(),"ideas={country={OTHER_spirit={}".into())]);
  assert_eq!(scoped_catalog("idea",&files,std::slice::from_ref(&d)).unwrap().0["good_spirit"],1);
  files.insert("broken.txt".into(),"ideas={country={new_SPIRIT={}".into());assert!(scoped_catalog("idea",&files,std::slice::from_ref(&d)).is_err());
 }

 #[test]fn alternative_prerequisite_extends_existing_unique_group(){
  let raw="focus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a} prerequisite={focus=b}}}";
  let c=change("focus","t","d","relation_structure.prerequisite.c","add_or:a");
  assert_eq!(patch(raw,&c).unwrap(),raw.replace("prerequisite={focus=a}","prerequisite={focus=a focus = c }"));
  assert!(patch(&raw.replace("prerequisite={focus=b}","prerequisite={focus=a}"),&c).is_err());
  assert!(patch(raw,&change("focus","t","d","relation_structure.prerequisite.c","add_or:missing")).is_err());
 }
 #[test]fn literal_icon_references_preserve_convention(){let f="focus_tree={id=t focus={id=a icon=GFX_old}}";assert_eq!(patch(f,&change("focus","t","a","icon","GFX_new")).unwrap(),f.replace("GFX_old","GFX_new"));assert!(patch(f,&change("focus","t","a","icon","bad")).is_err());let i="ideas={country={s={picture=old}}}";assert_eq!(patch(i,&change("idea","country","s","picture","new")).unwrap(),i.replace("old","new"));assert!(patch(i,&change("idea","country","s","picture","GFX_new")).is_err());assert_eq!(sprite("idea","new").unwrap(),"GFX_idea_new");}
 #[test]fn localisation_preserves_bom_comments_and_other_lines(){let raw="\u{feff}l_english:\r\n a:0 \"Old\" # keep\r\n a_desc:0 \"Description\"\r\n";let c=change("focus","english","a","name","New");assert_eq!(patch(raw,&c).unwrap(),raw.replace("\"Old\"","\"New\""));assert!(patch(&format!("{raw} A:0 \"Duplicate\"\n"),&c).is_err());assert!(patch(raw,&change("focus","english","a","name","$OTHER$")).is_err());}
 #[test]fn inserts_missing_localisation_and_checks_global_conflicts(){
  let raw="\u{feff}l_english:\r\n a:0 \"Old\"\r\n";
  let c=change("focus","english","new_focus","name","New");
  assert_eq!(patch(raw,&c).unwrap(),format!("{raw} new_focus:0 \"New\"\r\n"));
  let mut files=BTreeMap::new();files.insert("a".into(),raw.into());assert!(verify_loc(&files,"a",&c).is_ok());
  files.insert("b".into(),"l_english:\n NEW_FOCUS:0 \"Other\"\n".into());assert!(verify_loc(&files,"a",&c).is_err());
 }
 #[test]fn original_unit_nested_modifier_spans(){let raw="leader_traits={a={modifier={planning_speed=0.1} field_marshal_modifier={max_army_group_size=2}}}";assert_eq!(patch(raw,&change("unit_trait","leader_traits","a","modifier.planning_speed","0.3")).unwrap(),raw.replace("0.1","0.3"));assert!(patch(raw,&change("unit_trait","leader_traits","a","field_marshal_modifier.max_army_group_size","1.5")).is_err());assert!(patch(raw,&change("unit_trait","leader_traits","a","modifier.unknown","2")).is_err());}
 #[test]fn original_trait_numeric_spans(){let raw="leader_traits={a={attack_skill=1 attack_skill_factor=0.1 modifier={x=2}}}";assert_eq!(patch(raw,&change("unit_trait","leader_traits","a","attack_skill","-2")).unwrap(),raw.replace("attack_skill=1","attack_skill=-2"));assert!(patch(raw,&change("unit_trait","leader_traits","a","attack_skill","1.5")).is_err());assert!(patch(raw,&change("unit_trait","leader_traits","a","modifier","5")).is_err());let c="leader_traits={a={stability_factor=0.1}}";assert_eq!(patch(c,&change("country_trait","leader_traits","a","stability_factor","0.25")).unwrap(),c.replace("0.1","0.25"));}
 #[test]fn transition_export_preflight_preserves_vanilla_and_rejects_missing_destination(){
  let root=std::env::temp_dir().join(format!("hoi4-transition-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("common/national_focus")).unwrap();let root=fs::canonicalize(root).unwrap();let dir=root.join("common/national_focus");
  let raw="focus_tree={id=t focus={id=a completion_reward={load_focus_tree=old}} focus={id=b}}";
  let dest="focus_tree={id=new focus={id=n}}";fs::write(dir.join("a.txt"),raw).unwrap();fs::write(dir.join("b.txt"),dest).unwrap();
  let changes=vec![change("focus","t","a","transition.completion_reward","new,no"),change("focus","t","b","relation_structure.prerequisite.a","add")];
  let modified=changes.iter().try_fold(raw.to_owned(),|s,c|patch(&s,c)).unwrap();
  let draft=ContentDraft{path:"common/national_focus/a.txt".into(),original:raw.into(),modified:modified.clone(),changes};
  let prepared=prepare(&root,&[draft.clone()]).unwrap();assert_eq!(prepared.len(),1);assert_eq!(prepared[0].1,modified.as_bytes());
  assert_eq!(fs::read_to_string(dir.join("a.txt")).unwrap(),raw);assert_eq!(fs::read_to_string(dir.join("b.txt")).unwrap(),dest);
  let mut forged=draft.clone();forged.modified.push_str(" injected=yes");assert!(prepare(&root,&[forged]).is_err());
  fs::remove_file(dir.join("b.txt")).unwrap();assert!(prepare(&root,&[draft]).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn transition_native_replay_and_destination_validation(){
  let raw="focus_tree={id=t focus={id=a completion_reward={load_focus_tree=old add_political_power=5}}}";
  let c=change("focus","t","a","transition.completion_reward","new,no");
  let next=patch(raw,&c).unwrap();assert_eq!(next,raw.replace("load_focus_tree=old","load_focus_tree={ tree = new keep_completed = no }"));
  assert!(patch(&raw.replace("load_focus_tree=old","load_focus_tree={tree=old extra=yes}"),&c).is_err());
  assert!(patch(&raw.replace("load_focus_tree=old","load_focus_tree={tree=old # keep\n keep_completed=yes}"),&c).is_err());
  let mut files=BTreeMap::from([("source.txt".into(),raw.to_owned()),("dest.txt".into(),"focus_tree={id=new}".into())]);
  assert!(verify_transition_target("new",&files).is_ok());assert!(verify_transition_target("NEW",&files).is_err());
  files.insert("duplicate.txt".into(),"focus_tree={id=NEW}".into());assert!(verify_transition_target("new",&files).is_err());
  files.remove("duplicate.txt");files.insert("broken.txt".into(),"focus_tree={id=new".into());assert!(verify_transition_target("new",&files).is_err());
 }
 #[test]fn shared_and_joint_descendant_relation_closure_validates_native_replay(){
  let raw="focus_tree={id=t shared_focus=ROOT_S joint_focus=ROOT_J focus={id=LOCAL_A prerequisite={focus=DESC_S}} focus={id=LOCAL_B}}";
  let edit=change("focus","t","LOCAL_B","relation_structure.prerequisite.DESC_J","add");
  let next=patch(raw,&edit).unwrap();
  let mut files=BTreeMap::from([("local.txt".into(),raw.to_owned()),("shared.txt".into(),"shared_focus={id=ROOT_S} shared_focus={id=DESC_S prerequisite={focus=ROOT_S}} joint_focus={id=ROOT_J} joint_focus={id=DESC_J prerequisite={focus=ROOT_J}}".into())]);
  let check=|raw:&str,files:&BTreeMap<String,String>|->Result<(),String>{validate_source_relations(body(raw,identified(raw,"focus_tree","t")?)?.0,files)};
  assert!(check(&next,&files).is_ok());
  let old=files["shared.txt"].clone();files.insert("shared.txt".into(),old.replace("focus=ROOT_J","focus=ROOT_J} prerequisite={focus=LOCAL_B"));assert!(check(&next,&files).is_err());
  files.insert("shared.txt".into(),old.clone());assert!(check(&next.replace("focus = DESC_J","focus = UNKNOWN"),&files).is_err());
  files.insert("other.txt".into(),"shared_focus={id=desc_s}".into());assert!(check(&next,&files).is_err());
 }
 #[test]fn shared_relation_source_preflight_blocks_unknown_ambiguous_and_cross_file_cycles(){
  let raw="focus_tree={id=t shared_focus=S_ROOT focus={id=LOCAL_A} focus={id=LOCAL_B prerequisite={focus=S_ROOT}}}";
  let edit=change("focus","t","LOCAL_A","relation_structure.prerequisite.S_ROOT","add");
  let next=patch(raw,&edit).unwrap();
  let mut files=BTreeMap::from([("local.txt".into(),raw.to_owned()),("shared.txt".into(),"shared_focus={id=S_ROOT}".into())]);
  let check=|raw:&str,files:&BTreeMap<String,String>|->Result<(),String>{validate_source_relations(body(raw,identified(raw,"focus_tree","t")?)?.0,files)};
  assert!(check(&next,&files).is_ok());
  files.insert("shared.txt".into(),"shared_focus={id=S_ROOT prerequisite={focus=LOCAL_A}}".into());
  assert!(check(raw,&files).is_ok());assert!(check(&next,&files).is_err());
  files.insert("shared.txt".into(),"shared_focus={id=S_ROOT prerequisite={focus=UNKNOWN}}".into());assert!(check(&next,&files).is_err());
  files.insert("shared.txt".into(),"shared_focus={id=S_ROOT} shared_focus={id=s_root}".into());assert!(check(&next,&files).is_err());
  files.insert("shared.txt".into(),"joint_focus={id=S_ROOT}".into());assert!(check(&next,&files).is_ok());
  files.insert("shared.txt".into(),"shared_focus={id=S_ROOT} joint_focus={id=DESC prerequisite={focus=S_ROOT}}".into());assert!(check(&next,&files).is_ok());
  assert!(check(&next.replace("shared_focus=S_ROOT","joint_focus=S_ROOT"),&files).is_err());
  files.insert("shared.txt".into(),"shared_focus={id=S_ROOT}".into());files.insert("broken.txt".into(),"shared_focus={id=s_root".into());assert!(check(&next,&files).is_err());
 }
 #[test]fn structural_relations_preserve_other_group_members(){let raw="focus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a # keep\n focus=b}}}";let removed=patch(raw,&change("focus","t","d","relation_structure.prerequisite.b","remove")).unwrap();assert_eq!(removed,raw.replace("focus=b",""));assert_eq!(patch(raw,&change("focus","t","d","relation_structure.prerequisite.c","add")).unwrap(),raw.replace("focus=b}}","focus=b} prerequisite = { focus = c } }"));assert!(patch(raw,&change("focus","t","d","relation_structure.prerequisite.a","add")).is_err());}
 #[test]fn focus_relation_replay_preserves_group_structure(){let raw="focus_tree={id=t focus={id=a} focus={id=b} focus={id=c} focus={id=d prerequisite={focus=a # OR\n focus=b} prerequisite={focus=c}} focus={id=e}}";let c=change("focus","t","d","relation.prerequisite.0.1","e");assert_eq!(patch(raw,&c).unwrap(),raw.replace("focus=b}","focus=e}"));assert!(patch(raw,&change("focus","t","d","relation.prerequisite.0.1","a")).is_err());assert!(patch(&raw.replace("focus={id=e}","focus={id=e prerequisite={focus=d}}"),&c).is_err());}
 #[test]fn coordinate_pair_is_atomic_and_relative_children_move(){let raw="focus_tree={id=t focus={id=a x=0 y=0} focus={id=b x=1 y=1 relative_position_id=a} focus={id=c x=3 y=1}}";assert_eq!(patch(raw,&change("focus","t","a","position","1,0")).unwrap(),raw.replace("x=0 y=0","x=1 y=0"));assert!(patch(raw,&change("focus","t","a","position","2,0")).is_err());assert!(patch(&raw.replace("relative_position_id=a","relative_position_id=b"),&change("focus","t","a","position","1,0")).is_err());}
 #[test]fn conditional_effect_lifecycle(){
 let raw="focus_tree={id=t focus={id=a completion_reward={custom_effect=yes}}}";
 let c=change("focus","t","a","script_if_group.completion_reward.1","has_war=yes;add_political_power=50");
 let next=patch(raw,&c).unwrap();assert!(next.contains("if = { limit = { has_war = yes } add_political_power = 50 }"));
 let next=patch(&next,&change("focus","t","a","script_if_group.completion_reward.2","is_ai=no;add_stability=0.1")).unwrap();
 assert!(patch(&next,&change("focus","t","a","script_if.completion_reward.2.effect.add_stability","0.2")).unwrap().contains("add_stability = 0.2"));
 assert!(patch(&next,&change("focus","t","a","script_if_group.completion_reward.1","remove")).is_err());
 assert!(patch(&next,&change("focus","t","a","script_if.completion_reward.2.effect.add_stability","2")).is_err());
 }
 #[test]fn nested_logical_group_lifecycle(){
 let raw="focus_tree={id=t focus={id=a available={custom=yes}}}";
 let outer=change("focus","t","a","script_group.available.OR","has_war=yes");let next=patch(raw,&outer).unwrap();
 let inner=change("focus","t","a","script_group.available.OR.NOT","is_ai=yes");let next=patch(&next,&inner).unwrap();
 assert!(patch(&next,&change("focus","t","a","script.available.OR.NOT.is_ai","no")).unwrap().contains("is_ai = no"));
 assert!(patch(&next,&change("focus","t","a","script_group.available.OR","remove")).unwrap().contains("custom=yes"));
 assert!(patch(&raw.replace("custom=yes","OR={custom=yes}"),&change("focus","t","a","script_group.available.OR","remove")).is_err());
 assert!(patch(&raw.replace("custom=yes","OR={{} has_war=yes}"),&change("focus","t","a","script_group.available.OR","remove")).is_err());
 }
 #[test]fn modifier_lifecycle_and_existing_logic_groups(){
 let idea="ideas={country={s={picture=old modifier={stability_factor=0.1 # keep\n unknown=2}}}}";
 let add=change("idea","country","s","modifier.research_speed_factor","0.2");
 let next=patch(idea,&add).unwrap();assert!(next.contains("unknown=2 research_speed_factor = 0.2 "));
 let remove=change("idea","country","s","modifier.stability_factor","remove");
 assert_eq!(patch(idea,&remove).unwrap(),idea.replace("stability_factor=0.1",""));
 assert!(patch(&idea.replace("stability_factor=0.1","stability_factor # inline\n=0.1"),&remove).is_err());
 let raw="focus_tree={id=t focus={id=a available={OR={has_war=no is_ai=yes} custom=yes}}}";
 let c=change("focus","t","a","script.available.OR.has_war","yes");assert_eq!(patch(raw,&c).unwrap(),raw.replace("has_war=no","has_war=yes"));
 assert!(patch(raw,&change("focus","t","a","script.available.NOT.has_war","yes")).is_err());
 }
 #[test]fn direct_script_condition_and_effect_spans(){
 let raw="\u{feff}# keep\r\nfocus_tree={id=t focus={id=a available={has_war=no # keep\n custom_trigger=yes} completion_reward={add_political_power=10}}}";
 let c=change("focus","t","a","script.available.has_war","yes");assert_eq!(patch(raw,&c).unwrap(),raw.replace("has_war=no","has_war=yes"));
 let effect=change("focus","t","a","script.completion_reward.add_stability","-0.1");assert_eq!(patch(raw,&effect).unwrap(),raw.replace("add_political_power=10}","add_political_power=10 add_stability = -0.1 }"));
 assert!(patch(raw,&change("focus","t","a","script.completion_reward.add_stability","2")).is_err());
 assert!(patch(&raw.replace("has_war=no","has_war=no has_war=yes"),&c).is_err());
 let idea="ideas={country={s={picture=old}}}";assert_eq!(patch(idea,&change("idea","country","s","script.on_add.add_manpower","500")).unwrap(),idea.replace("picture=old","picture=old on_add = { add_manpower = 500 } "));
 }
 #[test]fn structural_idea_insertion_replays_exact_spans(){
  let raw="\u{feff}# keep\r\nideas={country={old={picture=old_pic cost=5 modifier={stability_factor=0.1}}}}\r\n";
  let created=patch(raw,&change("idea","country","new","idea_create","new_pic")).unwrap();
  assert_eq!(created,format!("{}\r\n\tnew = {{ picture = new_pic allowed = {{ always = yes }} cost = 0 removal_cost = 0 modifier = {{ }} }}\r\n}}}}\r\n",&raw[..raw.len()-4]));
  let copied=patch(raw,&change("idea","country","new","idea_duplicate","old")).unwrap();
  assert!(copied.contains("new={picture=old_pic cost=5 modifier={stability_factor=0.1}}"));
  assert!(patch(raw,&change("idea","country","OLD","idea_create","new_pic")).is_err());
  assert!(patch(raw,&change("idea","country","modifier","idea_create","new_pic")).is_err());
  assert!(patch(raw,&change("idea","country","new","idea_create","bad path")).is_err());
 }
 #[test]fn structural_focus_insertion_replays_exact_spans(){
  let raw="\u{feff}# keep\r\nfocus_tree={id=t focus={id=a x=0 y=0 icon=GFX_old cost=5} focus={id=b x=1 y=1 icon=GFX_old cost=3 prerequisite={focus=a}}}\r\n";
  let c=change("focus","t","c","focus_create","2,2,7.5,GFX_new");
  assert_eq!(patch(raw,&c).unwrap(),format!("{}\r\n\tfocus = {{ id = c icon = GFX_new x = 2 y = 2 cost = 7.5 completion_reward = {{ }} }}\r\n}}\r\n",&raw[..raw.len()-3]));
  let duplicate=change("focus","t","c","focus_duplicate","b,2,2");let next=patch(raw,&duplicate).unwrap();
  assert!(next.contains("focus={id=c x=2 y=2 icon=GFX_old cost=3 prerequisite={focus=a}}"));
  assert!(patch(raw,&change("focus","t","A","focus_create","2,2,5,GFX_old")).is_err());
  assert!(patch(raw,&change("focus","t","c","focus_create","1,1,5,GFX_old")).is_err());
  assert!(patch(&raw.replace("cost=3","cost=3 available={has_completed_focus=b}"),&duplicate).is_err());
 }
 #[test]fn mixed_structural_content_native_preflight(){
  let root=std::env::temp_dir().join(format!("hoi4-content-mixed-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
  fs::create_dir_all(root.join("common/national_focus")).unwrap();fs::create_dir_all(root.join("common/ideas")).unwrap();fs::create_dir_all(root.join("localisation/english")).unwrap();let root=fs::canonicalize(root).unwrap();
  let focus="focus_tree={id=t focus={id=a x=0 y=0 icon=GFX_old cost=5}}";let idea="ideas={country={old={picture=old_pic cost=5}}}";let loc="\u{feff}l_english:\r\n";
  let make=|path:&str,raw:&str,changes:Vec<ContentChange>|{fs::write(root.join(path),raw).unwrap();let modified=changes.iter().fold(raw.to_owned(),|s,c|patch(&s,c).unwrap());ContentDraft{path:path.into(),original:raw.into(),modified,changes}};
  let a=make("common/national_focus/a.txt",focus,vec![change("focus","t","new_focus","focus_create","2,2,5,GFX_new"),change("focus","t","new_focus","script_if_group.completion_reward.1","has_war=yes;add_political_power=50"),change("focus","t","new_focus","script_if.completion_reward.1.effect.add_stability","0.1")]);
  let b=make("common/ideas/b.txt",idea,vec![change("idea","country","new_spirit","idea_create","new_pic"),change("idea","country","new_spirit","modifier.stability_factor","0.2")]);
  let c=make("localisation/english/test_focus_l_english.yml",loc,vec![change("focus","english","new_focus","name","New focus")]);
  let generated=HashSet::from(["GFX_new".to_owned(),"GFX_idea_new_pic".to_owned()]);
  let drafts=vec![c.clone(),b.clone(),a.clone()];let output=prepare_with_gfx(&root,&drafts,&generated).unwrap();
  assert_eq!(output.len(),3);for d in &drafts{assert_eq!(output.iter().find(|(p,_)|p==&d.path).unwrap().1.as_slice(),d.modified.as_bytes());}
  assert!(prepare_with_gfx(&root,&drafts,&HashSet::new()).is_err());
  assert!(prepare_with_gfx(&root,&[c.clone()],&generated).is_err());
  let mut bad=a.clone();bad.changes.reverse();assert!(prepare_with_gfx(&root,&[bad,b.clone(),c.clone()],&generated).is_err());
  fs::write(root.join("localisation/english/other_l_english.yml"),"l_english:\n NEW_FOCUS:0 \"Collision\"\n").unwrap();assert!(prepare_with_gfx(&root,&drafts,&generated).is_err());fs::remove_dir_all(root).unwrap();
 }
 #[test]fn validates_catalog_baseline_and_replay(){let root=std::env::temp_dir().join(format!("hoi4-content-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));let dir=root.join("common/national_focus");fs::create_dir_all(&dir).unwrap();let root=fs::canonicalize(root).unwrap();let dir=root.join("common/national_focus");let raw="focus_tree={id=t focus={id=a cost=5}}";fs::write(dir.join("a.txt"),raw).unwrap();let mut d=ContentDraft{path:"common/national_focus/a.txt".into(),original:raw.into(),modified:raw.replace("cost=5","cost=6"),changes:vec![change("focus","t","a","cost","6")]};assert_eq!(prepare(&root,&[d.clone()]).unwrap()[0].1,d.modified.as_bytes());d.modified.push_str(" injected=yes");assert!(prepare(&root,&[d.clone()]).is_err());d.modified=raw.replace("cost=5","cost=6");fs::write(dir.join("b.txt"),"shared_focus={id=A cost=3}").unwrap();assert!(prepare(&root,&[d.clone()]).is_err());fs::remove_file(dir.join("b.txt")).unwrap();fs::write(dir.join("a.txt"),format!("{raw} # changed")).unwrap();assert!(prepare(&root,&[d]).is_err());fs::remove_dir_all(root).unwrap();}
}
