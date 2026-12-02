//! Read-only inspection of a locally supplied HOI4 province map.
//! Run from src-tauri: cargo run --release --example inspect_map -- ../local-data/vanilla
use std::{collections::{BTreeMap, HashMap, HashSet}, env, fs, path::Path};

#[derive(Debug)]
pub(crate) struct Province {
    pub(crate) id: u32,
    pub(crate) kind: String,
}

#[derive(Debug)]
pub(crate) struct Map {
    pub(crate) width: usize,
    pub(crate) height: usize,
    // Top-left origin, row-major, one province ID per original pixel.
    pub(crate) ids: Vec<u32>,
}

pub(crate) type Definitions = HashMap<u32, Province>;

fn rgb(r: u8, g: u8, b: u8) -> u32 {
    (u32::from(r) << 16) | (u32::from(g) << 8) | u32::from(b)
}

pub(crate) fn parse_definitions(text: &str) -> Result<Definitions, String> {
    let mut definitions = HashMap::new();
    let mut ids = HashSet::new();
    for (index, line) in text.trim_start_matches('\u{feff}').lines().enumerate() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') { continue; }
        let fields: Vec<_> = line.split(';').map(str::trim).collect();
        let error = || format!("Invalid definition.csv row {}", index + 1);
        if fields.len() < 8 { return Err(error()); }
        let id = fields[0].parse::<u32>().map_err(|_| error())?;
        let r = fields[1].parse::<u8>().map_err(|_| error())?;
        let g = fields[2].parse::<u8>().map_err(|_| error())?;
        let b = fields[3].parse::<u8>().map_err(|_| error())?;
        if id != 0 && !matches!(fields[4], "land" | "sea" | "lake") { return Err(error()); }
        if !ids.insert(id) { return Err(format!("Duplicate province ID {id}")); }
        let color = rgb(r, g, b);
        if definitions.insert(color, Province { id, kind: fields[4].into() }).is_some() {
            return Err(format!("Duplicate RGB #{color:06x}"));
        }
    }
    if definitions.is_empty() { return Err("No province definitions".into()); }
    Ok(definitions)
}

pub(crate) fn decode_bmp(bytes: &[u8], definitions: &Definitions) -> Result<Map, String> {
    if bytes.len() < 54 || &bytes[..2] != b"BM" {
        return Err("Invalid BMP header".into());
    }
    let u16_at = |i: usize| u16::from_le_bytes([bytes[i], bytes[i+1]]);
    let u32_at = |i: usize| u32::from_le_bytes([bytes[i], bytes[i+1], bytes[i+2], bytes[i+3]]);
    let offset = u32_at(10) as usize;
    let dib = u32_at(14) as usize;
    if dib < 40 || offset < 14usize.saturating_add(dib)
        || u16_at(26) != 1 || u16_at(28) != 24 || u32_at(30) != 0 {
        return Err("Expected an uncompressed 24-bit BMP with a valid DIB header".into());
    }
    let w = u32_at(18) as i32;
    let h = u32_at(22) as i32;
    if w <= 0 || h == 0 || h == i32::MIN { return Err("Invalid BMP dimensions".into()); }
    let width = w as usize;
    let height = h.unsigned_abs() as usize;
    let overflow = || "BMP dimensions overflow".to_string();
    let stride = width.checked_mul(3).and_then(|v| v.checked_add(3))
        .ok_or_else(overflow)? & !3;
    let end = stride.checked_mul(height).and_then(|v| offset.checked_add(v))
        .ok_or_else(overflow)?;
    if end > bytes.len() { return Err("Truncated BMP pixel data".into()); }
    let mut ids = Vec::with_capacity(width.checked_mul(height).ok_or_else(overflow)?);
    for y in 0..height {
        let source_y = if h > 0 { height - 1 - y } else { y };
        let row = offset + source_y * stride;
        for x in 0..width {
            let p = row + x * 3;
            let color = rgb(bytes[p+2], bytes[p+1], bytes[p]);
            let province = definitions.get(&color)
                .ok_or_else(|| format!("Undefined RGB #{color:06x} at ({x}, {y})"))?;
            ids.push(province.id);
        }
    }
    Ok(Map { width, height, ids })
}

fn inspect(root: &Path) -> Result<(), String> {
    let definition_path = root.join("map/definition.csv");
    let bmp_path = root.join("map/provinces.bmp");
    let data = fs::read_to_string(&definition_path)
        .map_err(|e| format!("{}: {e}", definition_path.display()))?;
    let definitions = parse_definitions(&data)?;
    let bytes = fs::read(&bmp_path).map_err(|e| format!("{}: {e}", bmp_path.display()))?;
    let map = decode_bmp(&bytes, &definitions)?;
    let present: HashSet<u32> = map.ids.iter().copied().collect();
    let mut counts = BTreeMap::new();
    let mut unused = Vec::new();
    for p in definitions.values() {
        if present.contains(&p.id) { *counts.entry(p.kind.as_str()).or_insert(0usize) += 1; }
        else { unused.push(p.id); }
    }
    unused.sort_unstable();
    println!("Map: {} x {}", map.width, map.height);
    println!("Pixels: {}", map.ids.len());
    println!("Definitions: {}", definitions.len());
    println!("Present provinces: {}", present.len());
    for (kind, count) in counts { println!("  {kind}: {count}"); }
    println!("Unused definition IDs: {unused:?}");
    println!("RGB mapping: PASS");
    Ok(())
}

fn main() -> std::process::ExitCode {
    let root = env::args_os().nth(1).unwrap_or_else(|| "../local-data/vanilla".into());
    match inspect(Path::new(&root)) {
        Ok(()) => std::process::ExitCode::SUCCESS,
        Err(e) => {
            eprintln!("Map inspection failed: {e}");
            std::process::ExitCode::FAILURE
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    const DEFS: &str = "1;255;0;0;land;false;plains;1\n2;0;0;255;sea;false;ocean;0";
    fn sample(top_down: bool) -> Vec<u8> {
        // 2x2 BMP; rows padded to eight bytes.
        let mut bytes = vec![0u8; 70];
        bytes[..2].copy_from_slice(b"BM");
        bytes[2..6].copy_from_slice(&70u32.to_le_bytes());
        bytes[10..14].copy_from_slice(&54u32.to_le_bytes());
        bytes[14..18].copy_from_slice(&40u32.to_le_bytes());
        bytes[18..22].copy_from_slice(&2i32.to_le_bytes());
        bytes[22..26].copy_from_slice(&(if top_down {-2i32} else {2i32}).to_le_bytes());
        bytes[26..28].copy_from_slice(&1u16.to_le_bytes());
        bytes[28..30].copy_from_slice(&24u16.to_le_bytes());
        let top = [0,0,255, 255,0,0, 0,0];
        let bottom = [255,0,0, 255,0,0, 0,0];
        bytes[54..62].copy_from_slice(if top_down {&top} else {&bottom});
        bytes[62..70].copy_from_slice(if top_down {&bottom} else {&top});
        bytes
    }

    #[test]
    fn both_bmp_orientations_preserve_pixel_ids() {
        let defs = parse_definitions(DEFS).unwrap();
        for orientation in [false, true] {
            let map = decode_bmp(&sample(orientation), &defs).unwrap();
            assert_eq!((map.width, map.height), (2,2));
            assert_eq!(map.ids, vec![1,2,2,2]);
        }
    }

    #[test]
    fn rejects_duplicate_definitions() {
        assert!(parse_definitions(&format!("{DEFS}\n{DEFS}")).is_err());
        assert!(parse_definitions(&format!("{DEFS}\n3;255;0;0;lake;false;lakes;1")).is_err());
    }

    #[test]
    fn rejects_truncation_and_unknown_rgb() {
        let defs = parse_definitions(DEFS).unwrap();
        let mut bytes = sample(false);
        assert!(decode_bmp(&bytes[..69], &defs).is_err());
        bytes[54] = 42;
        assert!(decode_bmp(&bytes, &defs).is_err());
    }
}
