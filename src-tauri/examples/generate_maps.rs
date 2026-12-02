//! Generate exact and corner-smoothed province/state SVGs from local game data.
#[path = "vectorize_map.rs"]
pub(crate) mod vector;
use vector::{loader, Point};
use std::{collections::{BTreeMap, HashMap, HashSet}, env, fs, io::{BufWriter, Write}, path::{Path, PathBuf}};

pub(crate) type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;
const SCALE: i64 = 100;
const CUT: i64 = 49;

// Tokenize Clausewitz text, respecting comments and quoted strings.
pub(crate) fn tokens(text: &str) -> Vec<String> {
    let mut chars = text.trim_start_matches('\u{feff}').chars().peekable();
    let mut out = Vec::new();
    while let Some(c) = chars.next() {
        match c {
            '#' => { while chars.next_if(|&x| x != '\n').is_some() {} }
            '"' => {
                let mut s = String::from("\"");
                while let Some(x) = chars.next() {
                    s.push(x);
                    if x == '\\' { if let Some(y) = chars.next() { s.push(y); } }
                    else if x == '"' { break; }
                }
                out.push(s);
            }
            '{' | '}' | '=' => out.push(c.to_string()),
            x if x.is_whitespace() => {}
            x => {
                let mut s = x.to_string();
                while let Some(y) = chars.next_if(|&y| !y.is_whitespace() && !matches!(y, '{' | '}' | '=' | '#' | '"')) { s.push(y); }
                out.push(s);
            }
        }
    }
    out
}

pub(crate) fn parse_membership(text: &str, block: &str) -> Result<(u32, Vec<u32>)> {
    let t = tokens(text);
    let mut depth = 0i32;
    let mut id = None;
    let mut members = None;
    let mut i = 0usize;
    if t.get(0).map(String::as_str) != Some(block) || t.get(1).map(String::as_str) != Some("=") || t.get(2).map(String::as_str) != Some("{") { return Err(format!("Expected {block} block").into()); }
    while i < t.len() {
        match t[i].as_str() {
            "{" => depth += 1,
            "}" => depth -= 1,
            "id" if depth == 1 => {
                if id.is_some() || t.get(i+1).map(String::as_str) != Some("=") { return Err("Invalid state ID".into()); }
                id = Some(t.get(i+2).ok_or("Missing state ID")?.parse::<u32>()?);
                i += 2;
            }
            "provinces" if depth == 1 => {
                if members.is_some() || t.get(i+1).map(String::as_str) != Some("=") || t.get(i+2).map(String::as_str) != Some("{") { return Err("Invalid provinces block".into()); }
                i += 3;
                let mut p = Vec::new();
                while t.get(i).map(String::as_str) != Some("}") {
                    p.push(t.get(i).ok_or("Unclosed provinces block")?.parse::<u32>()?);
                    i += 1;
                }
                members = Some(p);
            }
            _ => {}
        }
        if depth < 0 { return Err("Unbalanced braces".into()); }
        i += 1;
    }
    if depth != 0 { return Err("Unbalanced braces".into()); }
    let id = id.ok_or("No state ID")?;
    let members = members.ok_or("No provinces block")?;
    if id == 0 || (block == "state" && members.is_empty()) { return Err(format!("Empty or zero {block}").into()); }
    Ok((id, members))
}

fn parse_state(text: &str) -> Result<(u32, Vec<u32>)> {
    parse_membership(text, "state")
}

pub(crate) fn load_states(root: &Path, map: &loader::Map, defs: &loader::Definitions) -> Result<BTreeMap<u32, u32>> {
    let present: HashSet<_> = map.ids.iter().copied().collect();
    let kinds: HashMap<_,_> = defs.values().map(|p| (p.id,p.kind.as_str())).collect();
    let mut states = HashSet::new();
    let mut membership = BTreeMap::new();
    for entry in fs::read_dir(root.join("history/states"))? {
        let path = entry?.path();
        if path.extension().and_then(|s|s.to_str()) != Some("txt") { continue; }
        let bytes = fs::read(&path)?;
        let (id, members) = parse_state(&String::from_utf8_lossy(&bytes)).map_err(|e|format!("{}: {e}",path.display()))?;
        if !states.insert(id) { return Err(format!("Duplicate state {id}").into()); }
        for p in members {
            if !present.contains(&p) || !matches!(kinds.get(&p).copied(), Some("land" | "lake")) { return Err(format!("Invalid province {p} in state {id}").into()); }
            if membership.insert(p,id).is_some() { return Err(format!("Duplicate state membership for province {p}").into()); }
        }
    }
    for &p in &present {
        if kinds.get(&p).copied() == Some("land") && !membership.contains_key(&p) { return Err(format!("Unassigned land province {p}").into()); }
    }
    if states.is_empty() { return Err("No states loaded".into()); }
    println!("States: {}; assigned provinces: {}",states.len(),membership.len());
    Ok(membership)
}

// All geometry is derived from the SAME original pixel grid. Only a degree-two
// interior vertex may be chamfered; junctions, map edges and diagonal contacts are locked.
fn can_cut(original: &loader::Map, (x,y): Point) -> bool {
    let (w,h)=(original.width,original.height);
    if x==0 || y==0 || x==w || y==h { return false; }
    let a=original.ids[(y-1)*w+x-1];
    let b=original.ids[(y-1)*w+x];
    let c=original.ids[y*w+x];
    let d=original.ids[y*w+x-1];
    [a!=b,b!=c,c!=d,d!=a].into_iter().filter(|v|*v).count()==2
}
type Fixed = (i64,i64);
fn fixed(p:Point)->Fixed {(p.0 as i64*SCALE,p.1 as i64*SCALE)}
fn smooth(original:&loader::Map, ring:&[Point])->Vec<Fixed> {
    let n=ring.len();
    let mut out=Vec::new();
    for i in 0..n {
        let (a,b,c)=(fixed(ring[(i+n-1)%n]),fixed(ring[i]),fixed(ring[(i+1)%n]));
        if (a.0==b.0&&b.0==c.0)||(a.1==b.1&&b.1==c.1) { continue; }
        if can_cut(original,ring[i]) {
            for p in [a,c] { out.push((b.0+(p.0-b.0).signum()*CUT,b.1+(p.1-b.1).signum()*CUT)); }
        } else { out.push(b); }
    }
    out
}

// Verify the smoothed paths at original pixel centers; cuts never intersect
// a center row. All actual intersections must be on original integer grid lines.
fn verify_smooth(map:&loader::Map,id:u32,rings:&[Vec<Fixed>],expected:usize)->Result<()> {
    let mut rows=BTreeMap::<usize,Vec<usize>>::new();
    for r in rings {
        for (&a,&b) in r.iter().zip(r.iter().cycle().skip(1)) {
            if a.1==b.1 { continue; }
            let lo=a.1.min(b.1); let hi=a.1.max(b.1);
            let first=(lo+49)/100;
            let last=(hi+49)/100;
            for y in first..last {
                let py=y*100+50;
                if py<lo || py>=hi { continue; }
                let num=(b.0-a.0)*(py-a.1);
                let den=b.1-a.1;
                if num%den!=0 {return Err("Non-integer center intersection".into());}
                let x=a.0+num/den;
                if x<0 || x%100!=0 || y<0 {return Err("Smoothed boundary changed pixel centers".into());}
                rows.entry(y as usize).or_default().push((x/100) as usize);
            }
        }
    }
    let mut seen=0;
    for (y,mut xs) in rows {
        xs.sort_unstable();
        if y>=map.height || xs.len()%2!=0 {return Err("Invalid smooth scanline".into());}
        for p in xs.chunks_exact(2) {
            if p[1]>map.width || map.ids[y*map.width+p[0]..y*map.width+p[1]].iter().any(|&v|v!=id) {return Err(format!("Smoothed pixel mismatch for {id}").into());}
            seen+=p[1]-p[0];
        }
    }
    if seen!=expected {return Err(format!("Smoothed area mismatch for {id}: {seen} vs {expected}").into());}
    Ok(())
}

#[derive(Clone)]
struct Info { label: String, kind: String, color:u32, state:Option<u32> }
fn number(x:i64)->String { if x%100==0 {(x/100).to_string()} else {format!("{}.{:02}",x/100,x%100)} }
fn path(file:&mut impl Write, points:&[Fixed])->Result<()> {
    for (i,&(x,y)) in points.iter().enumerate() {write!(file,"{}{} {}",if i==0 {"M"} else {"L"},number(x),number(y))?;}
    write!(file,"Z")?;
    Ok(())
}
fn export_pair(out:&Path, mode:&str, map:&loader::Map, original:&loader::Map, info:&HashMap<u32,Info>)->Result<()> {
    let mut counts=HashMap::new();
    for &id in &map.ids {*counts.entry(id).or_insert(0usize)+=1;}
    let mut exact=BufWriter::new(fs::File::create(out.join(format!("{mode}-exact.svg")))?);
    let mut soft=BufWriter::new(fs::File::create(out.join(format!("{mode}-smooth.svg")))?);
    for (f,geometry) in [(&mut exact,"exact"),(&mut soft,"smooth")] {
        writeln!(f,"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {} {}\" data-layer=\"{mode}\" data-geometry=\"{geometry}\">",map.width,map.height)?;
    }
    let boundaries=vector::edges(map);
    for (id,es) in &boundaries {
        let rs=vector::rings(es)?;
        let simple:Vec<_>=rs.iter().map(|r|vector::corners(r)).collect();
        vector::verify(map,*id,&simple,counts[id])?;
        let rounded:Vec<_>=rs.iter().map(|r|smooth(original,r)).collect();
        verify_smooth(map,*id,&rounded,counts[id])?;
        let meta=&info[id];
        for f in [&mut exact,&mut soft] {
            write!(f,"<path id=\"{}\" data-kind=\"{}\" fill=\"#{:06x}\" fill-rule=\"evenodd\"",meta.label,meta.kind,meta.color)?;
            if let Some(s)=meta.state {write!(f," data-state=\"{s}\"")?;}
            write!(f," d=\"")?;
        }
        for r in &simple {path(&mut exact,&r.iter().copied().map(fixed).collect::<Vec<_>>())?;}
        for r in &rounded {path(&mut soft,r)?;}
        writeln!(exact,"\"/>")?;writeln!(soft,"\"/>")?;
    }
    writeln!(exact,"</svg>")?;writeln!(soft,"</svg>")?;
    exact.flush()?;soft.flush()?;
    println!("{mode}: {} shapes, {} pixels, exact + smooth reconstruction PASS",boundaries.len(),map.ids.len());
    Ok(())
}
fn state_color(id:u32)->u32 {
    // Stable display palette; not an official country color.
    let x=id.wrapping_mul(0x9e3779b9);
    ((100+((x>>16)&127))<<16)|((100+((x>>8)&127))<<8)|(100+(x&127))
}
fn run()->Result<()> {
    let mut args=env::args_os().skip(1);
    let root=PathBuf::from(args.next().unwrap_or_else(||"../local-data/vanilla".into()));
    let out=PathBuf::from(args.next().unwrap_or_else(||"../local-data/generated/v2".into()));
    let defs=loader::parse_definitions(&fs::read_to_string(root.join("map/definition.csv"))?)?;
    let original=loader::decode_bmp(&fs::read(root.join("map/provinces.bmp"))?,&defs)?;
    let membership=load_states(&root,&original,&defs)?;
    let max_state=*membership.values().max().ok_or("No states")?;
    let mut provinces=HashMap::new(); let mut groups=HashMap::new(); let mut mapping=HashMap::new();
    for (&rgb,p) in &defs {
        let state=membership.get(&p.id).copied();
        let meta=Info{label:format!("province-{}",p.id),kind:p.kind.clone(),color:rgb,state};
        provinces.insert(p.id,meta.clone());
        // Keep lake geometry visible as water while retaining its state membership.
        let group=if let Some(s)=state.filter(|_|p.kind=="land") {
            groups.entry(s).or_insert_with(||Info{label:format!("state-{s}"),kind:"land".into(),color:state_color(s),state:Some(s)});
            s
        }else{
            let g=max_state.checked_add(1).and_then(|x|x.checked_add(p.id)).ok_or("Group ID overflow")?;
            groups.insert(g,meta);g
        };
        mapping.insert(p.id,group);
    }
    let state_map=loader::Map{width:original.width,height:original.height,ids:original.ids.iter().map(|id|mapping[id]).collect()};
    if out.exists() {return Err("Output directory already exists; choose a new directory".into());}
    if let Some(parent)=out.parent(){if !parent.as_os_str().is_empty(){fs::create_dir_all(parent)?;}}
    fs::create_dir(&out)?;
    let result=(||{export_pair(&out,"provinces",&original,&original,&provinces)?;export_pair(&out,"states",&state_map,&original,&groups)?;Ok::<(),Box<dyn std::error::Error>>(())})();
    if result.is_err(){eprintln!("Export incomplete; use a new directory after fixing the error.");}
    result?;
    println!("SVG maps: {}",out.display());
    Ok(())
}
fn main()->std::process::ExitCode{match run(){Ok(())=>std::process::ExitCode::SUCCESS,Err(e)=>{eprintln!("{e}");std::process::ExitCode::FAILURE}}}

#[cfg(test)]
mod tests {
    use super::*;
    #[test] fn state_parser_ignores_nested_and_comments(){
        let (id,p)=parse_state("state={id=5 name=\"a # }\" # id=99\n history={id=9 provinces={88}} provinces={1 2 3}}").unwrap();
        assert_eq!((id,p),(5,vec![1,2,3]));
        assert!(parse_state("state={id=2 provinces={1}").is_err());
    }
    #[test] fn every_binary_3x3_smooth_preserves_pixels(){
        for mask in 0..512 {
            let m=loader::Map{width:3,height:3,ids:(0..9).map(|i|1+((mask>>i)&1)).collect()};
            for (id,es) in vector::edges(&m) {
                let rs=vector::rings(&es).unwrap();
                let rounded:Vec<_>=rs.iter().map(|r|smooth(&m,r)).collect();
                verify_smooth(&m,id,&rounded,m.ids.iter().filter(|&&v|v==id).count()).unwrap();
            }
        }
    }
    #[test] fn state_boundary_uses_same_junction_locks(){
        let original=loader::Map{width:3,height:3,ids:vec![1,1,2,1,3,2,3,3,2]};
        let grouped=loader::Map{width:3,height:3,ids:original.ids.iter().map(|&p|if p==3{1}else{p}).collect()};
        for (id,es) in vector::edges(&grouped){
            let rounded:Vec<_>=vector::rings(&es).unwrap().iter().map(|r|smooth(&original,r)).collect();
            verify_smooth(&grouped,id,&rounded,grouped.ids.iter().filter(|&&v|v==id).count()).unwrap();
        }
    }
}
