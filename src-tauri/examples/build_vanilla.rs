//! Build one local, read-only vanilla map bundle. No game files are modified.
#[path = "audit_vanilla.rs"]
mod audit;
#[path = "../src/adjacency.rs"]
mod adjacency;
use audit::maps::{self, vector::{self, loader}};
use serde_json::{json, Value};
use std::{collections::{BTreeMap, HashMap, HashSet}, env, fmt::Write as _, fs, io::{BufWriter, Write as _}, path::{Path,PathBuf}};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

// Ordered direct assignments; a block value includes its braces and optional type prefix.
// This is an inspection helper, not a full PDXScript evaluator.
fn assignments(t:&[String])->Result<Vec<(&str,&[String])>> {
    let mut out=Vec::new(); let mut i=0;
    while i<t.len() {
        if t.get(i+1).map(String::as_str)!=Some("=") { i+=1; continue; }
        let key=t[i].as_str(); i+=2; let start=i;
        if i>=t.len(){return Err("Missing assignment value".into());}
        if t[i]!="{" && t.get(i+1).map(String::as_str)==Some("{") {i+=1;}
        if t[i]=="{" {
            let mut depth=0;
            loop {
                let x=t.get(i).ok_or("Unclosed assignment")?;
                if x=="{"{depth+=1;} else if x=="}"{depth-=1;}
                i+=1;if depth==0{break;}
            }
        }else{i+=1;}
        out.push((key,&t[start..i]));
    }
    Ok(out)
}
fn inside(t:&[String])->&[String] {
    if t.first().map(String::as_str)==Some("{")&&t.last().map(String::as_str)==Some("}") {&t[1..t.len()-1]}else{&[]}
}
fn direct<'a>(a:&[(&str,&'a [String])],key:&str)->Option<&'a [String]>{a.iter().rev().find(|(k,_)|*k==key).map(|(_,v)|*v)}
fn scalar(a:&[(&str,&[String])],key:&str)->Option<String>{direct(a,key).filter(|v|v.len()==1).map(|v|v[0].trim_matches('"').to_owned())}
fn files(dir:&Path)->Result<Vec<PathBuf>>{
    let mut p=fs::read_dir(dir)?.collect::<std::io::Result<Vec<_>>>()?.into_iter().map(|e|e.path()).filter(|p|p.is_file()&&p.extension().and_then(|s|s.to_str())==Some("txt")).collect::<Vec<_>>();
    p.sort();Ok(p)
}
pub(crate) fn export_state_membership(raw:&str)->std::result::Result<(u32,Vec<u32>),String>{maps::parse_membership(raw,"state").map_err(|e|e.to_string())}
pub(crate) fn export_membership(raw:&str,block:&str)->std::result::Result<(u32,Vec<u32>),String>{maps::parse_membership(raw,block).map_err(|e|e.to_string())}
fn metadata(root:&Path,dir:&str,block:&str)->Result<(BTreeMap<u32,Value>,Vec<(u32,Vec<u32>)>)>{
    let mut info=BTreeMap::new();let mut definitions=Vec::new();
    for path in files(&root.join(dir))? {
        let bytes=fs::read(&path)?;
        let raw=String::from_utf8_lossy(&bytes);
        let (id,members)=maps::parse_membership(&raw,block).map_err(|e|format!("{}: {e}",path.display()))?;
        let t=maps::tokens(&raw);let outer=assignments(&t)?;
        let body=assignments(inside(direct(&outer,block).ok_or("Missing entity block")?))?;
        let history=assignments(inside(direct(&body,"history").unwrap_or(&[])))?;
        let owners=history.iter().filter(|(k,_)|*k=="owner").collect::<Vec<_>>();
        let owner=if owners.len()==1{scalar(&history,"owner")}else{None};
        let all_fields=body.iter().map(|(k,v)|json!({"key":k,"value":v.join(" ")})).collect::<Vec<_>>();
        let history_fields=history.iter().map(|(k,v)|json!({"key":k,"value":v.join(" ")})).collect::<Vec<_>>();
        let record=json!({"id":id,"name":scalar(&body,"name"),"members":members,"base_owner":owner,
            "manpower":scalar(&body,"manpower"),"category":scalar(&body,"state_category"),
            "impassable":scalar(&body,"impassable"),"local_supplies":scalar(&body,"local_supplies"),
            "fields":all_fields,"history":history_fields,
            "source":format!("{dir}/{}",path.file_name().unwrap_or_default().to_string_lossy()),
            "raw":raw,"lossy_utf8":matches!(&raw,std::borrow::Cow::Owned(_))});
        if info.insert(id,record).is_some(){return Err(format!("Duplicate {block} {id}").into());}
        definitions.push((id,members));
    }
    Ok((info,definitions))
}
fn color(v:&[String])->Option<String>{
    if v.len()!=6||v[1]!="{"||v[5]!="}"{return None;}
    let nums=v[2..5].iter().map(|s|s.parse::<f64>().ok()).collect::<Option<Vec<_>>>()?;
    if nums.iter().any(|x|!x.is_finite()){return None;}
    let (r,g,b)=match v[0].to_ascii_lowercase().as_str(){
        "rgb" if nums.iter().all(|x|(0.0..=255.0).contains(x)) =>(nums[0],nums[1],nums[2]),
        "hsv" if nums.iter().all(|x|(0.0..=1.0).contains(x))=>{
            let h=nums[0]*6.0;let c=nums[2]*nums[1];let x=c*(1.0-((h%2.0)-1.0).abs());let m=nums[2]-c;
            let (r,g,b)=match (h.floor() as u32)%6{0=>(c,x,0.0),1=>(x,c,0.0),2=>(0.0,c,x),3=>(0.0,x,c),4=>(x,0.0,c),_=>(c,0.0,x)};
            ((r+m)*255.0,(g+m)*255.0,(b+m)*255.0)
        },
        _=>return None
    };
    Some(format!("#{:02x}{:02x}{:02x}",r.round() as u8,g.round() as u8,b.round() as u8))
}
fn colors(root:&Path)->Result<BTreeMap<String,String>>{
    let raw=fs::read_to_string(root.join("common/countries/colors.txt"))?;let t=maps::tokens(&raw);let mut out=BTreeMap::new();
    for (tag,v) in assignments(&t)?{
        let a=assignments(inside(v))?;
        if let Some(c)=direct(&a,"color").and_then(color){out.insert(tag.to_string(),c);}
    }
    // Missing central colors may be present in individual country definitions.
    // The tag paths are relative to common/; reject traversal outside that root.
    for path in files(&root.join("common/country_tags"))? {
        let raw=String::from_utf8_lossy(&fs::read(&path)?).into_owned();
        let t=maps::tokens(&raw);
        for (tag,value) in assignments(&t)? {
            if out.contains_key(tag)||value.len()!=1{continue;}
            let relative=Path::new(value[0].trim_matches('"'));
            if !relative.starts_with("countries")||relative.components().any(|c|!matches!(c,std::path::Component::Normal(_))){continue;}
            let candidate=root.join("common").join(relative);
            if !candidate.is_file(){continue;}
            let raw=String::from_utf8_lossy(&fs::read(candidate)?).into_owned();
            let t=maps::tokens(&raw);
            let a=assignments(&t)?;
            if let Some(c)=direct(&a,"color").and_then(color){out.insert(tag.to_string(),c);}
        }
    }
    Ok(out)
}
fn add_segment(out:&mut BTreeMap<(u32,u32),String>,a:u32,b:u32,x:usize,y:usize,xx:usize,yy:usize){
    if a==b{return;}
    let key=(a.min(b),a.max(b));
    let _=write!(out.entry(key).or_default(),"M{x} {y}L{xx} {yy}");
}
// Maximal same-pair runs on the exact pixel lattice. Each interface is stored once.
fn interfaces(map:&loader::Map)->BTreeMap<(u32,u32),String>{
    let (w,h)=(map.width,map.height);let mut out=BTreeMap::new();
    for y in 0..=h {
        let pair=|x:usize|{let a=if y==0{0}else{map.ids[(y-1)*w+x]};let b=if y==h{0}else{map.ids[y*w+x]};(a.min(b),a.max(b))};
        let mut x=0;
        while x<w{let a=pair(x);let start=x;x+=1;while x<w&&pair(x)==a{x+=1;}add_segment(&mut out,a.0,a.1,start,y,x,y);}
    }
    for x in 0..=w {
        let pair=|y:usize|{let a=if x==0{0}else{map.ids[y*w+x-1]};let b=if x==w{0}else{map.ids[y*w+x]};(a.min(b),a.max(b))};
        let mut y=0;
        while y<h{let a=pair(y);let start=y;y+=1;while y<h&&pair(y)==a{y+=1;}add_segment(&mut out,a.0,a.1,x,start,x,y);}
    }
    out
}
pub(crate) fn run(root:&Path,out:&Path)->Result<()> {
    let csv=fs::read_to_string(root.join("map/definition.csv"))?;
    let defs=loader::parse_definitions(&csv)?;
    let map=loader::decode_bmp(&fs::read(root.join("map/provinces.bmp"))?,&defs)?;
    let present=map.ids.iter().copied().collect::<HashSet<_>>();
    if present.contains(&0){return Err("Province zero is reserved for the exterior".into());}
    let state_members=maps::load_states(root,&map,&defs)?;
    let (states,_)=metadata(root,"history/states","state")?;
    let (regions,region_defs)=metadata(root,"map/strategicregions","strategic_region")?;
    let region_members=audit::validate(&present,&state_members,region_defs)?;
    let mut extra=HashMap::new();
    for line in csv.trim_start_matches('\u{feff}').lines(){
        let f=line.split(';').map(str::trim).collect::<Vec<_>>();
        if f.len()>=8{if let Ok(id)=f[0].parse::<u32>(){extra.insert(id,(f[5],f[6],f[7]));}}
    }
    let by_id=defs.iter().map(|(&rgb,p)|(p.id,(rgb,p.kind.as_str()))).collect::<HashMap<_,_>>();
    let mut counts=HashMap::new();for &id in &map.ids{*counts.entry(id).or_insert(0usize)+=1;}
    let mut provinces=Vec::new();
    for (id,es) in vector::edges(&map){
        let rs=vector::rings(&es)?.iter().map(|r|vector::corners(r)).collect::<Vec<_>>();
        vector::verify(&map,id,&rs,counts[&id])?;
        let mut d=String::new();
        for r in &rs{for (i,&(x,y)) in r.iter().enumerate(){write!(d,"{}{x} {y}",if i==0{"M"}else{"L"})?;}d.push('Z');}
        let (rgb,kind)=by_id[&id];let (coastal,terrain,continent)=extra[&id];
        provinces.push(json!({"id":id,"rgb":format!("#{rgb:06x}"),"kind":kind,"coastal":coastal,"terrain":terrain,"continent":continent,
            "state":state_members.get(&id),"region":region_members.get(&id),"area":counts[&id],"path":d}));
    }
    let boundaries=interfaces(&map).into_iter().map(|((a,b),d)|json!({"a":a,"b":b,"path":d})).collect::<Vec<_>>();
    let palette=colors(root)?;
    let blocked_pairs=adjacency::read(root).ok();
    let data=json!({"schema":"hoi4-vanilla-map/1","width":map.width,"height":map.height,"provinces":provinces,"states":states,"regions":regions,"country_colors":palette,"boundaries":boundaries,"blocked_pairs":blocked_pairs,
        "political_status":"Raw undated owner only; dated, conditional and linked ownership effects are not resolved."});
    if let Some(parent)=out.parent(){if !parent.as_os_str().is_empty(){fs::create_dir_all(parent)?;}}
    let file=fs::OpenOptions::new().write(true).create_new(true).open(out)?;
    let mut writer=BufWriter::new(file);
    if let Err(e)=(||->Result<()>{serde_json::to_writer(&mut writer,&data)?;writer.flush()?;Ok(())})(){drop(writer);let _=fs::remove_file(out);return Err(e);}
    println!("Unified map bundle: {}",out.display());
    println!("Provinces: {}; states: {}; regions: {}; pixel reconstruction PASS",present.len(),data["states"].as_object().unwrap().len(),data["regions"].as_object().unwrap().len());
    Ok(())
}
fn main()->std::process::ExitCode{
    let mut a=env::args_os().skip(1);let root=PathBuf::from(a.next().unwrap_or_else(||"../local-data/vanilla".into()));let out=PathBuf::from(a.next().unwrap_or_else(||"../local-data/generated/vanilla.json".into()));
    match run(&root,&out){Ok(())=>std::process::ExitCode::SUCCESS,Err(e)=>{eprintln!("{e}");std::process::ExitCode::FAILURE}}
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn interfaces_are_unique_and_groupable(){
        let m=loader::Map{width:2,height:2,ids:vec![1,2,1,2]};
        let e=interfaces(&m);assert_eq!(e[&(1,2)],"M1 0L1 2");assert_eq!(e.len(),3);
    }
    #[test]fn only_direct_owner(){let t=maps::tokens("owner=AAA if={owner=BBB} 1939.1.1={owner=CCC}");let a=assignments(&t).unwrap();assert_eq!(scalar(&a,"owner").as_deref(),Some("AAA"));}
    #[test]fn typed_colors(){assert_eq!(color(&maps::tokens("rgb { 255 0 16 }")).as_deref(),Some("#ff0010"));assert_eq!(color(&maps::tokens("HSV { 0 1 1 }")).as_deref(),Some("#ff0000"));}
}
