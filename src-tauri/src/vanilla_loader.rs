//! Desktop-only, fixed-location vanilla loader. No arbitrary frontend path arguments.
#[allow(dead_code)]
#[path = "../examples/build_vanilla.rs"]
mod builder;
use std::{fs, io::Read, path::{Path,PathBuf}, sync::Mutex};

static LOAD_LOCK: Mutex<()> = Mutex::new(());
const MAX_BYTES: u64 = 200 * 1024 * 1024;

fn locate_from(start: &Path) -> Option<PathBuf> {
    start.ancestors().take(8).map(|p|p.join("local-data")).find(|p|{
        p.join("generated/vanilla.json").is_file() ||
        (p.join("vanilla/map/provinces.bmp").is_file() && p.join("vanilla/map/definition.csv").is_file())
    })
}
pub(crate) fn locate() -> Result<PathBuf,String> {
    if let Ok(dir)=std::env::current_dir() {if let Some(p)=locate_from(&dir){return Ok(p);}}
    if let Ok(exe)=std::env::current_exe(){if let Some(dir)=exe.parent(){if let Some(p)=locate_from(dir){return Ok(p);}}}
    #[cfg(debug_assertions)]
    if let Some(p)=locate_from(Path::new(env!("CARGO_MANIFEST_DIR"))){return Ok(p);}
    Err("Vanilla not found. Put the game resources in local-data/vanilla or open a bundle manually.".into())
}
fn read_bundle(path:&Path)->Result<Vec<u8>,String>{
    let file=fs::File::open(path).map_err(|e|format!("{}: {e}",path.display()))?;
    if !file.metadata().map_err(|e|e.to_string())?.is_file(){return Err("Vanilla bundle is not a regular file".into());}
    let mut bytes=Vec::new();
    file.take(MAX_BYTES+1).read_to_end(&mut bytes).map_err(|e|e.to_string())?;
    if bytes.len() as u64>MAX_BYTES{return Err("Vanilla bundle exceeds 200 MiB".into());}
    if bytes.is_empty(){return Err("Vanilla bundle is empty; use a fresh bundle or remove the invalid local cache manually.".into());}
    Ok(bytes)
}
fn load_at(data:&Path)->Result<Vec<u8>,String>{
    let cache=data.join("generated/vanilla.json");
    if cache.is_file(){return read_bundle(&cache);}
    let source=data.join("vanilla");
    let generated=data.join("generated");
    fs::create_dir_all(&generated).map_err(|e|e.to_string())?;
    // Build privately in a new directory. Never overwrite original or existing cache.
    let stamp=std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).map_err(|e|e.to_string())?.as_nanos();
    let staging=generated.join(format!(".vanilla-build-{}-{stamp}",std::process::id()));
    fs::create_dir(&staging).map_err(|e|e.to_string())?;
    let temp=staging.join("vanilla.json");
    let result=(|| {
        builder::run(&source,&temp).map_err(|e|format!("Vanilla generation failed: {e}"))?;
        let bytes=read_bundle(&temp)?;
        // A hard link publishes the complete file without replacing an existing file.
        // On filesystems without hard links, return the generated map without caching.
        match fs::hard_link(&temp,&cache){
            Ok(())=>Ok(bytes),
            Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>read_bundle(&cache),
            Err(e)=>{eprintln!("Vanilla cache not saved: {e}");Ok(bytes)},
        }
    })();
    let _=fs::remove_file(&temp);
    let _=fs::remove_dir(&staging);
    result
}
#[tauri::command]
pub async fn load_default_vanilla()->Result<tauri::ipc::Response,String>{
    tauri::async_runtime::spawn_blocking(||{
        let _lock=LOAD_LOCK.lock().map_err(|_|"Vanilla loader lock failed".to_string())?;
        let data=locate()?;
        load_at(&data).map(tauri::ipc::Response::new)
    }).await.map_err(|e|format!("Vanilla loader task failed: {e}"))?
}

#[tauri::command]
pub async fn load_vanilla_adjacencies()->Result<Vec<[u32;2]>,String>{
    tauri::async_runtime::spawn_blocking(||crate::adjacency::read(&locate()?.join("vanilla")))
        .await.map_err(|e|format!("Adjacency loader task failed: {e}"))?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn discovers_local_cache_from_nested_directory(){
        let root=std::env::temp_dir().join(format!("hoi4-loader-test-{}-{}",std::process::id(),std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos()));
        let data=root.join("local-data");
        fs::create_dir_all(data.join("generated")).unwrap();
        let nested=root.join("src-tauri/target/debug");
        fs::create_dir_all(&nested).unwrap();
        fs::write(data.join("generated/vanilla.json"),b"{}").unwrap();
        assert_eq!(locate_from(&nested),Some(data.clone()));
        assert_eq!(load_at(&data).unwrap(),b"{}".to_vec());
        fs::remove_dir_all(root).unwrap();
    }
}
