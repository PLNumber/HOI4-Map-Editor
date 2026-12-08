//! Independent, bounded replay of existing numeric content properties.
use serde::Deserialize;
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
 if nodes.is_empty()||nodes.len()>500{return Err("Invalid focus layout size".into());}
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
fn plain_loc(s:&str)->bool{!s.is_empty()&&s.trim()==s&&s.chars().count()<=1000&&!s.chars().any(|c|c.is_control()||matches!(c,'"'|'\\'|'
 if !symbol(&c.container)||!symbol(&c.id){return Err("Invalid content identity".into());}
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
pub(crate) fn prepare(source:&Path,drafts:&[ContentDraft])->Result<Vec<(String,Vec<u8>)>,String>{
 if drafts.len()>32{return Err("Too many content files".into());}let mut seen=HashSet::new();let mut total=0usize;let mut domains=BTreeMap::new();let mut out=Vec::new();let mut sprites=HashSet::new();let mut locales:BTreeMap<String,BTreeMap<String,String>>=BTreeMap::new();let mut loc_keys=HashSet::new();
 for d in drafts{
  if d.changes.is_empty()||d.changes.len()>128||d.original==d.modified||!seen.insert(d.path.to_ascii_lowercase()){return Err("Invalid content draft".into());}
  total=total.saturating_add(d.original.len()).saturating_add(d.modified.len());if total>32*1024*1024{return Err("Content draft size limit".into());}
  let kind=d.changes[0].kind.as_str();let loc=is_loc(&d.changes[0].field);let lang=d.changes[0].container.as_str();
  if !domains.contains_key(kind){let dir=source.join(folder(kind)?);if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected content source".into());}let files=crate::mod_export::flat_country_texts(source,folder(kind)?)?;if files.is_empty()||files.len()>2000||files.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Invalid content catalog size".into());}let counts=catalog(kind,&files)?;domains.insert(kind.to_owned(),(files,counts));}
  let(files,(ids,roots))=domains.get(kind).ok_or("Content catalog unavailable")?;
  if loc{
   if !loc_path(&d.path,kind,lang){return Err("Invalid localisation path".into());}
   if !locales.contains_key(lang){let dir=source.join("localisation").join(lang);if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected localisation folder".into());}let mut files=BTreeMap::new();read_loc(source,&dir,lang,&mut files,&mut 0,0)?;let mut folded=HashSet::new();if files.keys().any(|p|!folded.insert(p.to_ascii_lowercase())){return Err("Ambiguous localisation path".into());}locales.insert(lang.into(),files);}
   if locales[lang].get(&d.path)!=Some(&d.original){return Err("Stale localisation source".into());}
  }else if files.get(filename(&d.path,kind)?)!=Some(&d.original){return Err("Stale or missing content source".into());}
  let mut raw=d.original.clone();let mut fields=HashSet::new();
  for c in &d.changes{
   if c.kind!=kind||is_loc(&c.field)!=loc||ids.get(&c.id.to_lowercase())!=Some(&1)||!loc&&kind=="focus"&&roots.get(&c.container.to_lowercase())!=Some(&1)||!fields.insert((c.container.to_lowercase(),c.id.to_lowercase(),c.field.to_lowercase())){return Err("Ambiguous or duplicate content identity".into());}
   if (c.kind=="focus"&&c.field=="icon")||(c.kind=="idea"&&c.field=="picture"){sprites.insert(sprite(&c.kind,&c.value)?);}
   if loc{if c.container!=lang||!loc_keys.insert((lang.to_owned(),loc_key(c)?.to_ascii_lowercase())){return Err("Mixed languages or duplicate localisation key".into());}verify_loc(&locales[lang],&d.path,c)?;}
   raw=patch(&raw,c)?;
  }
  if raw!=d.modified{return Err("Content replay mismatch".into());}out.push((d.path.clone(),raw.into_bytes()));
 }
 crate::mod_export::verify_content_sprites(source,&sprites)?;Ok(out)
}
#[tauri::command]
pub async fn preflight_content_edits(drafts:Vec<ContentDraft>)->Result<(),String>{
 tauri::async_runtime::spawn_blocking(move||{let source=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(err)?;prepare(&source,&drafts).map(|_|())}).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 fn change(kind:&str,container:&str,id:&str,field:&str,value:&str)->ContentChange{ContentChange{kind:kind.into(),container:container.into(),id:id.into(),field:field.into(),value:value.into()}}
 #[test]fn preserves_bytes_and_rejects_ambiguous_or_dynamic(){let raw="\u{feff}# header\r\nfocus_tree={id=t focus={id=a cost=5 x=@x completion_reward={foo=1}}}";let c=change("focus","t","a","cost","7.5");assert_eq!(patch(raw,&c).unwrap(),raw.replace("cost=5","cost=7.5"));assert!(patch(&raw.replace("cost=5","cost=@x"),&c).is_err());assert!(patch(&raw.replace("cost=5","cost=5 COST=6"),&c).is_err());let idea="ideas={country={s={cost=10 modifier={a=-0.1 b=2 b=3}} other={cost=5}}}";assert_eq!(patch(idea,&change("idea","country","s","modifier.a","0.2")).unwrap(),idea.replace("-0.1","0.2"));assert!(patch(idea,&change("idea","country","s","modifier.b","2")).is_err());assert!(patch(idea,&change("idea","country","s","cost","-1")).is_err());}
 #[test]fn literal_icon_references_preserve_convention(){let f="focus_tree={id=t focus={id=a icon=GFX_old}}";assert_eq!(patch(f,&change("focus","t","a","icon","GFX_new")).unwrap(),f.replace("GFX_old","GFX_new"));assert!(patch(f,&change("focus","t","a","icon","bad")).is_err());let i="ideas={country={s={picture=old}}}";assert_eq!(patch(i,&change("idea","country","s","picture","new")).unwrap(),i.replace("old","new"));assert!(patch(i,&change("idea","country","s","picture","GFX_new")).is_err());assert_eq!(sprite("idea","new").unwrap(),"GFX_idea_new");}
 #[test]fn localisation_preserves_bom_comments_and_other_lines(){let raw="\u{feff}l_english:\r\n a:0 \"Old\" # keep\r\n a_desc:0 \"Description\"\r\n";let c=change("focus","english","a","name","New");assert_eq!(patch(raw,&c).unwrap(),raw.replace("\"Old\"","\"New\""));assert!(patch(&format!("{raw} A:0 \"Duplicate\"\n"),&c).is_err());assert!(patch(raw,&change("focus","english","a","name","$OTHER$")).is_err());}
 #[test]fn original_trait_numeric_spans(){let raw="leader_traits={a={attack_skill=1 attack_skill_factor=0.1 modifier={x=2}}}";assert_eq!(patch(raw,&change("unit_trait","leader_traits","a","attack_skill","-2")).unwrap(),raw.replace("attack_skill=1","attack_skill=-2"));assert!(patch(raw,&change("unit_trait","leader_traits","a","attack_skill","1.5")).is_err());assert!(patch(raw,&change("unit_trait","leader_traits","a","modifier","5")).is_err());let c="leader_traits={a={stability_factor=0.1}}";assert_eq!(patch(c,&change("country_trait","leader_traits","a","stability_factor","0.25")).unwrap(),c.replace("0.1","0.25"));}
 #[test]fn coordinate_pair_is_atomic_and_relative_children_move(){let raw="focus_tree={id=t focus={id=a x=0 y=0} focus={id=b x=1 y=1 relative_position_id=a} focus={id=c x=3 y=1}}";assert_eq!(patch(raw,&change("focus","t","a","position","1,0")).unwrap(),raw.replace("x=0 y=0","x=1 y=0"));assert!(patch(raw,&change("focus","t","a","position","2,0")).is_err());assert!(patch(&raw.replace("relative_position_id=a","relative_position_id=b"),&change("focus","t","a","position","1,0")).is_err());}
 #[test]fn validates_catalog_baseline_and_replay(){let root=std::env::temp_dir().join(format!("hoi4-content-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));let dir=root.join("common/national_focus");fs::create_dir_all(&dir).unwrap();let root=fs::canonicalize(root).unwrap();let dir=root.join("common/national_focus");let raw="focus_tree={id=t focus={id=a cost=5}}";fs::write(dir.join("a.txt"),raw).unwrap();let mut d=ContentDraft{path:"common/national_focus/a.txt".into(),original:raw.into(),modified:raw.replace("cost=5","cost=6"),changes:vec![change("focus","t","a","cost","6")]};assert_eq!(prepare(&root,&[d.clone()]).unwrap()[0].1,d.modified.as_bytes());d.modified.push_str(" injected=yes");assert!(prepare(&root,&[d.clone()]).is_err());d.modified=raw.replace("cost=5","cost=6");fs::write(dir.join("b.txt"),"shared_focus={id=A cost=3}").unwrap();assert!(prepare(&root,&[d.clone()]).is_err());fs::remove_file(dir.join("b.txt")).unwrap();fs::write(dir.join("a.txt"),format!("{raw} # changed")).unwrap();assert!(prepare(&root,&[d]).is_err());fs::remove_dir_all(root).unwrap();}
}
|'['|']'|'§'))}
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
 let key=loc_key(c)?;let(a,b)=loc_slot(raw,&c.container,&key)?.ok_or("Missing localisation slot")?;
 if !plain_loc(&c.value)||&raw[a..b]==c.value.as_str(){return Err("Invalid or unchanged localisation".into());}
 let mut next=raw.to_owned();next.replace_range(a..b,&c.value);Ok(next)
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
 if count!=1{return Err("Missing or duplicate localisation key".into());}
 Ok(())
}

fn trait_kind(kind:&str)->bool{matches!(kind,"country_trait"|"unit_trait")}
fn trait_number(kind:&str,key:&str,v:&str)->bool{
 let skill=key.strip_suffix("_factor").unwrap_or(key);
 if kind=="country_trait"&&!matches!(key,"political_power_factor"|"political_power_gain"|"stability_factor"|"war_support_factor"|"research_speed_factor"|"consumer_goods_factor"|"conscription_factor"|"industrial_capacity_factory"|"production_speed_buildings_factor"|"political_advisor_cost_factor"|"drift_defence_factor"|"justify_war_goal_time"){return false;}
 if kind=="unit_trait"&&!matches!(skill,"attack_skill"|"defense_skill"|"planning_skill"|"logistics_skill"|"maneuvering_skill"|"coordination_skill"){return false;}
 if kind=="unit_trait"&&!key.ends_with("_factor"){let t=v.strip_prefix('-').unwrap_or(v);return !t.is_empty()&&t.len()<=3&&t.bytes().all(|b|b.is_ascii_digit())&&v.parse::<i32>().is_ok_and(|n|(-100..=100).contains(&n));}
 let t=v.strip_prefix('-').unwrap_or(v);let (whole,fraction)=t.split_once('.').map_or((t,None),|(a,b)|(a,Some(b)));
 whole.len()<=5&&whole.bytes().all(|b|b.is_ascii_digit())&&fraction.map_or(!whole.is_empty(),|f|!f.is_empty()&&f.len()<=6&&f.bytes().all(|b|b.is_ascii_digit()))&&v.parse::<f64>().is_ok_and(|n|n.is_finite()&&n.abs()<=10000.0)
}
fn patch_trait(raw:&str,c:&ContentChange)->Result<String,String>{
 if c.container!="leader_traits"||!symbol(&c.id){return Err("Invalid trait identity".into());}
 let(root,a)=body(raw,unique(raw,"leader_traits")?)?;let(tr,b)=body(root,unique(root,&c.id)?)?;
 let n=unique(tr,&c.field)?;let old=scalar(tr,n)?;
 if !trait_number(&c.kind,&c.field,old)||!trait_number(&c.kind,&c.field,&c.value)||old==c.value{return Err("Unsupported or unchanged trait value".into());}
 let mut next=raw.to_owned();next.replace_range(a+b+n.span.0..a+b+n.span.1,&c.value);Ok(next)
}

fn patch(raw:&str,c:&ContentChange)->Result<String,String>{
 if trait_kind(&c.kind){return patch_trait(raw,c);}
 if is_loc(&c.field){return patch_loc(raw,c);}
 if !symbol(&c.container)||!symbol(&c.id){return Err("Invalid content identity".into());}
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
fn folder(kind:&str)->Result<&'static str,String>{match kind{"focus"=>Ok("common/national_focus"),"idea"=>Ok("common/ideas"),_=>Err("Unsupported content domain".into())}}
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
  else{if matches(raw,"ideas")?.is_empty(){continue;}let(root,_)=body(raw,unique(raw,"ideas")?)?;for g in direct(root)?{if !g.assigned||g.body.is_none(){continue;}let(group,_)=body(root,g)?;for n in direct(group)?{if n.assigned&&n.body.is_some()&&!metadata(n.key){add(&mut ids,n.key);}}}}
 }
 Ok((ids,roots))
}
pub(crate) fn prepare(source:&Path,drafts:&[ContentDraft])->Result<Vec<(String,Vec<u8>)>,String>{
 if drafts.len()>32{return Err("Too many content files".into());}let mut seen=HashSet::new();let mut total=0usize;let mut domains=BTreeMap::new();let mut out=Vec::new();let mut sprites=HashSet::new();
 for d in drafts{
  if d.changes.is_empty()||d.changes.len()>128||d.original==d.modified||!seen.insert(d.path.to_ascii_lowercase()){return Err("Invalid content draft".into());}
  total=total.saturating_add(d.original.len()).saturating_add(d.modified.len());if total>32*1024*1024{return Err("Content draft size limit".into());}
  let kind=d.changes[0].kind.as_str();let name=filename(&d.path,kind)?;
  if !domains.contains_key(kind){let dir=source.join(folder(kind)?);if fs::canonicalize(&dir).map_err(err)?!=dir{return Err("Redirected content source".into());}let files=crate::mod_export::flat_country_texts(source,folder(kind)?)?;if files.is_empty()||files.len()>2000||files.values().map(String::len).sum::<usize>()>160*1024*1024{return Err("Invalid content catalog size".into());}let counts=catalog(kind,&files)?;domains.insert(kind.to_owned(),(files,counts));}
  let(files,(ids,roots))=domains.get(kind).ok_or("Content catalog unavailable")?;
  if files.get(name)!=Some(&d.original){return Err("Stale or missing content source".into());}
  let mut raw=d.original.clone();let mut fields=HashSet::new();
  for c in &d.changes{
   if c.kind!=kind||ids.get(&c.id.to_lowercase())!=Some(&1)||kind=="focus"&&roots.get(&c.container.to_lowercase())!=Some(&1)||!fields.insert((c.container.to_lowercase(),c.id.to_lowercase(),c.field.to_lowercase())){return Err("Ambiguous or duplicate content identity".into());}
   if (c.kind=="focus"&&c.field=="icon")||(c.kind=="idea"&&c.field=="picture"){sprites.insert(sprite(&c.kind,&c.value)?);}
   raw=patch(&raw,c)?;
  }
  if raw!=d.modified{return Err("Content replay mismatch".into());}out.push((d.path.clone(),raw.into_bytes()));
 }
 crate::mod_export::verify_content_sprites(source,&sprites)?;Ok(out)
}
#[tauri::command]
pub async fn preflight_content_edits(drafts:Vec<ContentDraft>)->Result<(),String>{
 tauri::async_runtime::spawn_blocking(move||{let source=fs::canonicalize(crate::vanilla_loader::source_root()?).map_err(err)?;prepare(&source,&drafts).map(|_|())}).await.map_err(err)?
}
#[cfg(test)]
mod tests{
 use super::*;
 fn change(kind:&str,container:&str,id:&str,field:&str,value:&str)->ContentChange{ContentChange{kind:kind.into(),container:container.into(),id:id.into(),field:field.into(),value:value.into()}}
 #[test]fn preserves_bytes_and_rejects_ambiguous_or_dynamic(){let raw="\u{feff}# header\r\nfocus_tree={id=t focus={id=a cost=5 x=@x completion_reward={foo=1}}}";let c=change("focus","t","a","cost","7.5");assert_eq!(patch(raw,&c).unwrap(),raw.replace("cost=5","cost=7.5"));assert!(patch(&raw.replace("cost=5","cost=@x"),&c).is_err());assert!(patch(&raw.replace("cost=5","cost=5 COST=6"),&c).is_err());let idea="ideas={country={s={cost=10 modifier={a=-0.1 b=2 b=3}} other={cost=5}}}";assert_eq!(patch(idea,&change("idea","country","s","modifier.a","0.2")).unwrap(),idea.replace("-0.1","0.2"));assert!(patch(idea,&change("idea","country","s","modifier.b","2")).is_err());assert!(patch(idea,&change("idea","country","s","cost","-1")).is_err());}
 #[test]fn literal_icon_references_preserve_convention(){let f="focus_tree={id=t focus={id=a icon=GFX_old}}";assert_eq!(patch(f,&change("focus","t","a","icon","GFX_new")).unwrap(),f.replace("GFX_old","GFX_new"));assert!(patch(f,&change("focus","t","a","icon","bad")).is_err());let i="ideas={country={s={picture=old}}}";assert_eq!(patch(i,&change("idea","country","s","picture","new")).unwrap(),i.replace("old","new"));assert!(patch(i,&change("idea","country","s","picture","GFX_new")).is_err());assert_eq!(sprite("idea","new").unwrap(),"GFX_idea_new");}
 #[test]fn coordinate_pair_is_atomic_and_relative_children_move(){let raw="focus_tree={id=t focus={id=a x=0 y=0} focus={id=b x=1 y=1 relative_position_id=a} focus={id=c x=3 y=1}}";assert_eq!(patch(raw,&change("focus","t","a","position","1,0")).unwrap(),raw.replace("x=0 y=0","x=1 y=0"));assert!(patch(raw,&change("focus","t","a","position","2,0")).is_err());assert!(patch(&raw.replace("relative_position_id=a","relative_position_id=b"),&change("focus","t","a","position","1,0")).is_err());}
 #[test]fn validates_catalog_baseline_and_replay(){let root=std::env::temp_dir().join(format!("hoi4-content-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));let dir=root.join("common/national_focus");fs::create_dir_all(&dir).unwrap();let root=fs::canonicalize(root).unwrap();let dir=root.join("common/national_focus");let raw="focus_tree={id=t focus={id=a cost=5}}";fs::write(dir.join("a.txt"),raw).unwrap();let mut d=ContentDraft{path:"common/national_focus/a.txt".into(),original:raw.into(),modified:raw.replace("cost=5","cost=6"),changes:vec![change("focus","t","a","cost","6")]};assert_eq!(prepare(&root,&[d.clone()]).unwrap()[0].1,d.modified.as_bytes());d.modified.push_str(" injected=yes");assert!(prepare(&root,&[d.clone()]).is_err());d.modified=raw.replace("cost=5","cost=6");fs::write(dir.join("b.txt"),"shared_focus={id=A cost=3}").unwrap();assert!(prepare(&root,&[d.clone()]).is_err());fs::remove_file(dir.join("b.txt")).unwrap();fs::write(dir.join("a.txt"),format!("{raw} # changed")).unwrap();assert!(prepare(&root,&[d]).is_err());fs::remove_dir_all(root).unwrap();}
}
