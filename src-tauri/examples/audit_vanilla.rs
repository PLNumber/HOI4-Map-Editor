//! Read-only vanilla strategic-region and state-membership audit.
#[path = "generate_maps.rs"]
pub(crate) mod maps;
use maps::vector::loader;
use std::{collections::{BTreeMap, BTreeSet, HashSet}, env, fs, path::Path};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

pub(crate) fn validate(
    present: &HashSet<u32>,
    states: &BTreeMap<u32,u32>,
    definitions: Vec<(u32,Vec<u32>)>,
) -> Result<BTreeMap<u32,u32>> {
    let mut region_ids = BTreeSet::new();
    let mut regions = BTreeMap::new();
    for (region, members) in definitions {
        if region == 0 || members.is_empty() || !region_ids.insert(region) {
            return Err(format!("Invalid or duplicate region {region}").into());
        }
        for p in members {
            if !present.contains(&p) {
                return Err(format!("Region {region} refers to unknown province {p}").into());
            }
            if let Some(previous) = regions.insert(p,region) {
                return Err(format!("Province {p} assigned to regions {previous} and {region}").into());
            }
        }
    }
    let mut missing: Vec<_> = present.iter().filter(|p| !regions.contains_key(*p)).copied().collect();
    missing.sort_unstable();
    if !missing.is_empty() {
        return Err(format!("{} provinces lack a strategic region; first IDs: {:?}", missing.len(), &missing[..missing.len().min(10)]).into());
    }
    let mut state_regions = BTreeMap::new();
    for (&p,&state) in states {
        let region = *regions.get(&p).ok_or_else(||format!("State {state} has unmapped province {p}"))?;
        if let Some(previous) = state_regions.insert(state,region) {
            if previous != region {
                return Err(format!("State {state} spans strategic regions {previous} and {region}").into());
            }
        }
    }
    Ok(regions)
}
fn run(root: &Path) -> Result<()> {
    let defs = loader::parse_definitions(&fs::read_to_string(root.join("map/definition.csv"))?)?;
    let map = loader::decode_bmp(&fs::read(root.join("map/provinces.bmp"))?, &defs)?;
    let present: HashSet<_> = map.ids.iter().copied().collect();
    let states = maps::load_states(root,&map,&defs)?;
    let mut paths: Vec<_> = fs::read_dir(root.join("map/strategicregions"))?.collect::<std::io::Result<Vec<_>>>()?.into_iter().map(|e|e.path()).filter(|p| p.is_file() && p.extension().and_then(|s|s.to_str()) == Some("txt")).collect();
    paths.sort();
    let mut definitions = Vec::new();
    for path in paths {
        let bytes = fs::read(&path)?;
        let entry = maps::parse_membership(&String::from_utf8_lossy(&bytes),"strategic_region").map_err(|e|format!("{}: {e}",path.display()))?;
        definitions.push(entry);
    }
    let regions = validate(&present,&states,definitions)?;
    let count = regions.values().collect::<BTreeSet<_>>().len();
    println!("Map: {} x {}",map.width,map.height);
    println!("Actual provinces: {}",present.len());
    println!("Strategic regions: {count}");
    println!("Region assignments: {}",regions.len());
    println!("State assignments: {}",states.len());
    println!("Duplicate, missing and cross-region state membership: PASS");
    Ok(())
}
fn main() -> std::process::ExitCode {
    let root=env::args_os().nth(1).unwrap_or_else(||"../local-data/vanilla".into());
    match run(Path::new(&root)) {
        Ok(())=>std::process::ExitCode::SUCCESS,
        Err(e)=>{eprintln!("Vanilla audit failed: {e}");std::process::ExitCode::FAILURE}
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    fn base()->(HashSet<u32>,BTreeMap<u32,u32>){
        ([1,2,3].into_iter().collect(),[(1,10),(2,10)].into_iter().collect())
    }
    #[test] fn complete_membership(){let(p,s)=base();assert_eq!(validate(&p,&s,vec![(1,vec![1,2]),(2,vec![3])]).unwrap().len(),3);}
    #[test] fn rejects_duplicate_and_unknown(){let(p,s)=base();assert!(validate(&p,&s,vec![(1,vec![1,2]),(2,vec![2,3])]).is_err());assert!(validate(&p,&s,vec![(1,vec![1,2,3,4])]).is_err());assert!(validate(&p,&s,vec![(1,vec![1,2]),(1,vec![3])]).is_err());}
    #[test] fn rejects_missing_and_cross_region_state(){let(p,s)=base();assert!(validate(&p,&s,vec![(1,vec![1,2])]).is_err());assert!(validate(&p,&s,vec![(1,vec![1]),(2,vec![2,3])]).is_err());}
    #[test] fn parses_region_without_reading_nested_ids(){let(id,p)=maps::parse_membership("strategic_region={id=7 provinces={1 2} weather={id=99}}","strategic_region").unwrap();assert_eq!((id,p),(7,vec![1,2]));}
}
