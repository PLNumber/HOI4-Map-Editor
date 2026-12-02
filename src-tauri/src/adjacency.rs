//! Explicit impassable province pairs from the local map adjacency table.
use std::{collections::BTreeSet,fs,path::Path};
pub(crate) fn parse(text:&str)->Result<Vec<[u32;2]>,String>{
    let mut pairs=BTreeSet::new();
    for (i,line) in text.trim_start_matches('\u{feff}').lines().enumerate(){
        let line=line.trim();
        if line.is_empty()||line.starts_with('#'){continue;}
        let f:Vec<_>=line.split(';').map(str::trim).collect();
        if f.first()==Some(&"From"){continue;}
        if f.first()==Some(&"-1")&&f.get(1)==Some(&"-1"){break;}
        if f.get(2)!=Some(&"impassable"){continue;}
        let a=f[0].parse::<u32>().map_err(|_|format!("Invalid adjacency From at row {}",i+1))?;
        let b=f[1].parse::<u32>().map_err(|_|format!("Invalid adjacency To at row {}",i+1))?;
        if a==0||b==0||a==b{return Err(format!("Invalid impassable adjacency at row {}",i+1));}
        pairs.insert([a.min(b),a.max(b)]);
    }
    Ok(pairs.into_iter().collect())
}
pub(crate) fn read(root:&Path)->Result<Vec<[u32;2]>,String>{
    let p=root.join("map/adjacencies.csv");
    let raw=fs::read(&p).map_err(|e|format!("{}: {e}",p.display()))?;
    parse(&String::from_utf8_lossy(&raw))
}
#[cfg(test)]
mod tests{
    use super::*;
    #[test]fn explicit_pairs_only(){
        let s="From;To;Type;Through\n4;2;impassable;-1\n2;4;impassable;-1\n2;3;sea;9\n-1;-1;;-1\n# comment\n";
        assert_eq!(parse(s).unwrap(),vec![[2,4]]);
        assert!(parse("0;2;impassable;-1").is_err());
    }
}
