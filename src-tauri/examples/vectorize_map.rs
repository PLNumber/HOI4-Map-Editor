//! Exact pixel-edge polygonization. All coordinates are integer pixel corners.
//! Run from src-tauri: cargo run --release --example vectorize_map -- ../local-data/vanilla ../local-data/generated
#[path = "inspect_map.rs"]
pub(crate) mod loader;
use std::{collections::{BTreeMap, HashMap}, env, fs, io::{BufWriter, Write}, path::PathBuf};
pub(crate) type Point = (usize, usize);
#[derive(Clone, Copy, Debug)]
pub(crate) struct Edge { a: Point, b: Point }
fn direction(e: Edge) -> usize {
    if e.b.0 > e.a.0 { 0 } else if e.b.1 > e.a.1 { 1 }
    else if e.b.0 < e.a.0 { 2 } else { 3 }
}
pub(crate) fn edges(map: &loader::Map) -> BTreeMap<u32, Vec<Edge>> {
    let mut result = BTreeMap::<u32, Vec<Edge>>::new();
    let (w,h) = (map.width,map.height);
    for y in 0..h { for x in 0..w {
        let i = y*w+x;
        let id = map.ids[i];
        let mut add = |a,b| result.entry(id).or_default().push(Edge{a,b});
        if y==0 || map.ids[i-w]!=id { add((x,y),(x+1,y)); }
        if x+1==w || map.ids[i+1]!=id { add((x+1,y),(x+1,y+1)); }
        if y+1==h || map.ids[i+w]!=id { add((x+1,y+1),(x,y+1)); }
        if x==0 || map.ids[i-1]!=id { add((x,y+1),(x,y)); }
    }}
    result
}
pub(crate) fn rings(edges: &[Edge]) -> Result<Vec<Vec<Point>>, String> {
    let mut outgoing = HashMap::<Point, Vec<usize>>::new();
    for (i,e) in edges.iter().enumerate() { outgoing.entry(e.a).or_default().push(i); }
    let mut used = vec![false;edges.len()];
    let mut rings = Vec::new();
    for start in 0..edges.len() {
        if used[start] { continue; }
        let mut points = vec![edges[start].a];
        let mut cur = start;
        loop {
            if used[cur] { return Err("Repeated boundary edge".into()); }
            used[cur] = true;
            let e=edges[cur];
            points.push(e.b);
            if e.b==points[0] { break; }
            let dir=direction(e);
            cur=outgoing.get(&e.b).into_iter().flatten().copied()
                .filter(|&i| !used[i])
                .min_by_key(|&i| match (direction(edges[i])+4-dir)%4 {1=>0,0=>1,3=>2,_=>3})
                .ok_or("Open boundary")?;
        }
        points.pop();
        if points.len()<4 { return Err("Degenerate boundary".into()); }
        rings.push(points);
    }
    Ok(rings)
}
fn area2(ring: &[Point]) -> i128 {
    ring.iter().zip(ring.iter().cycle().skip(1)).map(|(&(x,y),&(u,v))|
        x as i128*v as i128-u as i128*y as i128).sum()
}
pub(crate) fn corners(ring: &[Point]) -> Vec<Point> {
    let n=ring.len();
    (0..n).filter_map(|i| {
        let (a,b,c)=(ring[(i+n-1)%n],ring[i],ring[(i+1)%n]);
        if (a.0==b.0 && b.0==c.0)||(a.1==b.1 && b.1==c.1) {None} else {Some(b)}
    }).collect()
}
pub(crate) fn verify(map: &loader::Map, id:u32, rings:&[Vec<Point>], expected:usize) -> Result<(),String> {
    // Exact scanline reconstruction at original pixel centers, using integer intersections.
    let mut rows=BTreeMap::<usize,Vec<usize>>::new();
    let mut area=0i128;
    for r in rings {
        area+=area2(r);
        for (&a,&b) in r.iter().zip(r.iter().cycle().skip(1)) {
            if a.0==b.0 {
                for y in a.1.min(b.1)..a.1.max(b.1) { rows.entry(y).or_default().push(a.0); }
            } else if a.1!=b.1 { return Err("Non-axis-aligned edge".into()); }
        }
    }
    if area!=2*expected as i128 { return Err(format!("Area mismatch for {id}")); }
    let mut seen=0usize;
    for (y,mut xs) in rows {
        xs.sort_unstable();
        if xs.len()%2!=0 || y>=map.height { return Err(format!("Invalid scanline for {id}")); }
        for pair in xs.chunks_exact(2) {
            let (a,b)=(pair[0],pair[1]);
            if b>map.width { return Err("Out of bounds".into()); }
            if map.ids[y*map.width+a..y*map.width+b].iter().any(|&p|p!=id) {
                return Err(format!("Pixel mismatch for {id} at row {y}"));
            }
            seen+=b-a;
        }
    }
    if seen!=expected { return Err(format!("Pixel count mismatch for {id}")); }
    Ok(())
}
fn run() -> Result<(),Box<dyn std::error::Error>> {
    let mut args=env::args_os().skip(1);
    let root=PathBuf::from(args.next().unwrap_or_else(||"../local-data/vanilla".into()));
    let out=PathBuf::from(args.next().unwrap_or_else(||"../local-data/generated".into()));
    let defs=loader::parse_definitions(&fs::read_to_string(root.join("map/definition.csv"))?)?;
    let map=loader::decode_bmp(&fs::read(root.join("map/provinces.bmp"))?,&defs)?;
    let by_id: HashMap<_,_>=defs.iter().map(|(&rgb,p)|(p.id,(rgb,p.kind.as_str()))).collect();
    let mut counts=HashMap::new();
    for &id in &map.ids { *counts.entry(id).or_insert(0usize)+=1; }
    let boundaries=edges(&map);
    fs::create_dir_all(&out)?;
    let tmp=out.join("provinces.svg.tmp");
    let dst=out.join("provinces.svg");
    // Never overwrite a previous output; choose a fresh directory for repeat exports.
    if dst.exists() || tmp.exists() { return Err("Output already exists; choose an empty output directory".into()); }
    let mut file=BufWriter::new(fs::OpenOptions::new().write(true).create_new(true).open(&tmp)?);
    let result=(|| -> Result<usize,Box<dyn std::error::Error>> {
        writeln!(file,"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 {} {}\" shape-rendering=\"crispEdges\">",map.width,map.height)?;
        let mut total=0usize;
        for (id,es) in &boundaries {
            let rs=rings(es)?.iter().map(|r|corners(r)).collect::<Vec<_>>();
            verify(&map,*id,&rs,counts[id])?;
            let (color,kind)=by_id[id];
            write!(file,"<path id=\"province-{id}\" data-kind=\"{kind}\" fill=\"#{color:06x}\" fill-rule=\"evenodd\" d=\"")?;
            for r in &rs {
                let (x,y)=r[0];
                write!(file,"M{x} {y}")?;
                for &(u,v) in &r[1..] { write!(file,"L{u} {v}")?; }
                write!(file,"Z")?;
            }
            writeln!(file,"\"/>")?;
            total+=rs.len();
        }
        writeln!(file,"</svg>")?;
        file.flush()?;
        Ok(total)
    })();
    drop(file);
    match result {
        Ok(total)=>{fs::rename(&tmp,&dst)?;println!("Provinces: {}; rings: {}; pixels: {}; exact reconstruction: PASS",boundaries.len(),total,map.ids.len());println!("SVG: {}",dst.display());Ok(())}
        Err(e)=>{let _=fs::remove_file(&tmp);Err(e)}
    }
}
fn main()->std::process::ExitCode {
    match run() {Ok(())=>std::process::ExitCode::SUCCESS,Err(e)=>{eprintln!("{e}");std::process::ExitCode::FAILURE}}
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn holes_islands_and_diagonal_contacts() {
        for (w,h,ids) in [
            (3,3,vec![1,1,1,1,2,1,1,1,1]),
            (2,2,vec![1,2,2,1]),
            (4,3,vec![1,1,2,1,1,2,2,1,2,1,1,2]),
        ] {
            let m=loader::Map{width:w,height:h,ids};
            for (id,es) in edges(&m) {
                let rs=rings(&es).unwrap().iter().map(|r|corners(r)).collect::<Vec<_>>();
                verify(&m,id,&rs,m.ids.iter().filter(|&&v|v==id).count()).unwrap();
            }
        }
    }
    #[test]
    fn all_binary_3x3_maps() {
        for mask in 0..512 {
            let m=loader::Map{width:3,height:3,ids:(0..9).map(|i|1+((mask>>i)&1)).collect()};
            for (id,es) in edges(&m) {
                let rs=rings(&es).unwrap().iter().map(|r|corners(r)).collect::<Vec<_>>();
                verify(&m,id,&rs,m.ids.iter().filter(|&&v|v==id).count()).unwrap();
            }
        }
    }
}
