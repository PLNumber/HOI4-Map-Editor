//! Selected read-only game installation; settings, generated bundles and exports are separate.
#[allow(dead_code)]
#[path = "../examples/build_vanilla.rs"]
mod builder;
use sha2::{Digest,Sha256};
use std::{fs, io::{Read,Write}, path::{Path,PathBuf}, sync::Mutex, time::{SystemTime,UNIX_EPOCH}};
use tauri::Manager;
use tauri_plugin_dialog::DialogExt;

static LOAD_LOCK: Mutex<()> = Mutex::new(());
static SESSION: Mutex<Option<Session>> = Mutex::new(None);
const MAX_BYTES: u64 = 200 * 1024 * 1024;
#[derive(Clone)]
struct Session { source:PathBuf, data:PathBuf, fingerprint:String }
fn err(e:impl std::fmt::Display)->String{e.to_string()}
fn stamp()->Result<u128,String>{Ok(SystemTime::now().duration_since(UNIX_EPOCH).map_err(err)?.as_nanos())}
fn canonical(path:&Path)->Result<PathBuf,String>{fs::canonicalize(path).map_err(|e|format!("{}: {e}",path.display()))}
fn inside(root:&Path,path:&Path)->Result<PathBuf,String>{
    let p=canonical(path)?;
    if !p.starts_with(root){return Err(format!("Path outside selected root: {}",path.display()));}
    Ok(p)
}
fn validate_root(path:&Path)->Result<PathBuf,String>{
    let root=canonical(path)?;
    crate::map_config::validate_fixed(&root)?;
    for name in ["map/provinces.bmp","map/definition.csv","common/countries/colors.txt"]{
        if !inside(&root,&root.join(name))?.is_file(){return Err(format!("Required game file missing: {name}"));}
    }
    for name in ["history/states","map/strategicregions","common/country_tags","common/countries"]{
        if !inside(&root,&root.join(name))?.is_dir(){return Err(format!("Required game folder missing: {name}"));}
    }
    Ok(root)
}
// Resolve the nearest existing ancestor before creating anything; reject aliases into the source.
fn prospective(path:&Path)->Result<PathBuf,String>{
    match fs::symlink_metadata(path){
        Ok(_)=>canonical(path),
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>{
            let parent=path.parent().ok_or("Invalid application data directory")?;
            let name=path.file_name().ok_or("Invalid application data directory name")?;
            Ok(prospective(parent)?.join(name))
        }
        Err(e)=>Err(err(e))
    }
}
fn separate(data:&Path,source:&Path)->Result<(),String>{
    if data.starts_with(source)||source.starts_with(data){return Err("Game source and application data directories must be separate".into());}
    Ok(())
}
fn prepare_data(path:&Path,source:&Path)->Result<PathBuf,String>{
    let predicted=prospective(path)?;
    separate(&predicted,source)?;
    fs::create_dir_all(path).map_err(err)?;
    let data=canonical(path)?;
    separate(&data,source)?;
    Ok(data)
}
pub(crate) fn output_dir(data:&Path,source:&Path,name:&str)->Result<PathBuf,String>{
    let data=canonical(data)?;
    separate(&data,source)?;
    let p=data.join(name);
    let predicted=prospective(&p)?;
    if predicted.parent()!=Some(data.as_path())||predicted.file_name()!=p.file_name(){return Err("Output directory is redirected".into());}
    separate(&predicted,source)?;
    fs::create_dir_all(&p).map_err(err)?;
    let resolved=canonical(&p)?;
    if resolved!=predicted{return Err("Output directory changed".into());}
    Ok(resolved)
}
fn direct_file(data:&Path,name:&str)->Result<Option<PathBuf>,String>{
    let p=data.join(name);
    match fs::symlink_metadata(&p){
        Err(e) if e.kind()==std::io::ErrorKind::NotFound=>Ok(None),
        Err(e)=>Err(err(e)),
        Ok(m)=>{
            if !m.is_file()||m.file_type().is_symlink()||canonical(&p)?!=p{return Err(format!("Unsafe application file: {name}"));}
            Ok(Some(p))
        }
    }
}
fn settings_path(app:&tauri::AppHandle)->Result<PathBuf,String>{app.path().app_local_data_dir().map_err(err)}
fn saved_root(data:&Path)->Result<Option<PathBuf>,String>{
    if !data.exists(){return Ok(None);}
    let data=canonical(data)?;
    let Some(p)=direct_file(&data,"settings.json")? else{return Ok(None);};
    let mut bytes=Vec::new();
    fs::File::open(p).map_err(err)?.take(65537).read_to_end(&mut bytes).map_err(err)?;
    if bytes.len()>65536{return Err("Settings file is too large".into());}
    let saved:PathBuf=serde_json::from_slice(&bytes).map_err(err)?;
    Ok(Some(saved))
}
fn save_root(data:&Path,selected:&Path)->Result<(),String>{
    let source=validate_root(selected)?;
    let data=prepare_data(data,&source)?;
    direct_file(&data,"settings.json")?;
    let temp=data.join(format!(".settings-{}-{}.tmp",std::process::id(),stamp()?));
    let bytes=serde_json::to_vec(selected).map_err(err)?;
    let mut file=fs::OpenOptions::new().create_new(true).write(true).open(&temp).map_err(err)?;
    let result=file.write_all(&bytes).and_then(|_|file.sync_all());
    drop(file);
    let result=result.and_then(|_|fs::rename(&temp,data.join("settings.json")));
    if result.is_err(){let _=fs::remove_file(&temp);}
    result.map_err(err)
}
#[tauri::command]
pub async fn get_vanilla_root(app:tauri::AppHandle)->Result<Option<String>,String>{
    tauri::async_runtime::spawn_blocking(move||{
        Ok(saved_root(&settings_path(&app)?)?.filter(|p|validate_root(p).is_ok()).map(|p|p.to_string_lossy().into_owned()))
    }).await.map_err(err)?
}
#[tauri::command]
pub async fn select_vanilla_root(app:tauri::AppHandle)->Result<Option<String>,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let _lock=LOAD_LOCK.lock().map_err(err)?;
        let Some(folder)=app.dialog().file().set_title("Select Hearts of Iron IV installation folder").blocking_pick_folder() else{return Ok(None);};
        let path=folder.into_path().map_err(err)?;
        save_root(&settings_path(&app)?,&path)?;
        Ok(Some(path.to_string_lossy().into_owned()))
    }).await.map_err(err)?
}
// Hash the actual builder inputs, including membership and country definitions.
// The explicit version marker must change whenever bundle generation semantics change.
fn collect_txt(root:&Path,dir:&Path,recursive:bool,out:&mut Vec<PathBuf>)->Result<(),String>{
    let dir=inside(root,dir)?;
    for entry in fs::read_dir(&dir).map_err(err)?{
        let entry=entry.map_err(err)?;
        let p=entry.path();
        let ty=entry.file_type().map_err(err)?;
        if ty.is_symlink(){return Err(format!("Linked builder input is unsupported: {}",p.display()));}
        if ty.is_dir()&&recursive{collect_txt(root,&p,true,out)?;}
        else if ty.is_file()&&p.extension().and_then(|s|s.to_str())==Some("txt"){out.push(p);}
    }
    Ok(())
}
fn fingerprint(source:&Path)->Result<String,String>{
    crate::map_config::validate_fixed(source)?;
    let mut files=vec![source.join("map/provinces.bmp"),source.join("map/definition.csv")];
    let default=source.join("map/default.map");if default.exists(){files.push(default);}
    let continent=source.join("map/continent.txt");if continent.exists(){files.push(continent);}
    files.extend(crate::map_config::declared_files(source)?);
    for name in ["colors.txt","seasons.txt","positions.txt"]{let p=source.join("map").join(name);if p.exists(){files.push(p);}}
    let adjacency=source.join("map/adjacencies.csv");
    if adjacency.exists(){files.push(adjacency);}
    for name in ["railways.txt","supply_nodes.txt","adjacency_rules.txt","terrain.bmp","heightmap.bmp","rivers.bmp","trees.bmp","cities.bmp","buildings.txt","unitstacks.txt","weatherpositions.txt","ambient_object.txt","cities.txt"]{let p=source.join("map").join(name);if p.exists(){files.push(p);}}
    for (dir,recursive) in [("history/states",false),("map/strategicregions",false),("common/country_tags",false),("common/countries",true)]{
        collect_txt(source,&source.join(dir),recursive,&mut files)?;
    }
    for dir in ["common/resources","common/buildings","common/state_category","common/terrain"]{
        let catalog=source.join(dir);
        if catalog.exists(){collect_txt(source,&catalog,true,&mut files)?;}
    }
    for lang in ["english","korean","japanese","simp_chinese","german","french","spanish","russian","polish","braz_por"]{
        for stem in ["state_names","victory_points","strategic_region_names"]{let p=source.join("localisation").join(lang).join(format!("{stem}_l_{lang}.yml"));
        if p.exists(){files.push(p);}}
    }
    files.sort();files.dedup();
    let mut hash=Sha256::new();
    hash.update(b"hoi4-vanilla-map/2-map-source-contract\0");
    let path=source.to_string_lossy();
    hash.update((path.len() as u64).to_le_bytes());hash.update(path.as_bytes());
    for file in files{
        let resolved=inside(source,&file)?;
        let rel=file.strip_prefix(source).map_err(err)?.to_string_lossy();
        hash.update((rel.len() as u64).to_le_bytes());hash.update(rel.as_bytes());
        let mut reader=fs::File::open(resolved).map_err(err)?;
        let size=reader.metadata().map_err(err)?.len();
        hash.update(size.to_le_bytes());
        let mut buf=[0u8;65536];let mut read=0u64;
        loop{let n=reader.read(&mut buf).map_err(err)?;if n==0{break;}hash.update(&buf[..n]);read+=n as u64;}
        if read!=size{return Err("Game source changed during fingerprinting; retry".into());}
    }
    Ok(hash.finalize().iter().map(|b|format!("{b:02x}")).collect::<Vec<_>>().join(""))
}
fn read_bundle(path:&Path)->Result<Vec<u8>,String>{
    let file=fs::File::open(path).map_err(err)?;
    if !file.metadata().map_err(err)?.is_file(){return Err("Vanilla bundle is not a regular file".into());}
    let mut bytes=Vec::new();
    file.take(MAX_BYTES+1).read_to_end(&mut bytes).map_err(err)?;
    if bytes.is_empty()||bytes.len() as u64>MAX_BYTES{return Err("Vanilla bundle is empty or exceeds 200 MiB".into());}
    Ok(bytes)
}
fn load_at(session:&Session)->Result<Vec<u8>,String>{
    let generated=output_dir(&session.data,&session.source,"generated")?;
    let name=format!("vanilla-{}.json",session.fingerprint);
    let cache=generated.join(&name);
    if let Some(p)=direct_file(&generated,&name)?{return read_bundle(&p);}
    let staging=generated.join(format!(".vanilla-build-{}-{}",std::process::id(),stamp()?));
    fs::create_dir(&staging).map_err(err)?;
    let temp=staging.join("vanilla.json");
    let result=(||{
        builder::run(&session.source,&temp).map_err(|e|format!("Vanilla generation failed: {e}"))?;
        let bytes=read_bundle(&temp)?;
        if fingerprint(&session.source)?!=session.fingerprint{return Err("Game files changed during map generation; reload".into());}
        match fs::hard_link(&temp,&cache){
            Ok(())=>Ok(bytes),
            Err(e) if e.kind()==std::io::ErrorKind::AlreadyExists=>read_bundle(&direct_file(&generated,&name)?.ok_or("Cache disappeared")?),
            Err(e)=>{eprintln!("Vanilla cache not saved: {e}");Ok(bytes)}
        }
    })();
    let _=fs::remove_file(&temp);let _=fs::remove_dir(&staging);
    result
}
fn session()->Result<Session,String>{SESSION.lock().map_err(err)?.clone().ok_or("Load a game installation first".into())}
pub(crate) fn source_root()->Result<PathBuf,String>{Ok(session()?.source)}
pub(crate) fn checkpoint_roots()->Result<(PathBuf,PathBuf,String),String>{let s=session()?;if fingerprint(&s.source)?!=s.fingerprint{return Err("Game map source changed; reload before checkpoint".into());}Ok((s.data,s.source,s.fingerprint))}
// Previously exported packages are independent of later game-map changes.
pub(crate) fn export_browser_root()->Result<PathBuf,String>{
    let s=session()?;output_dir(&s.data,&s.source,"exports")
}
pub(crate) fn verify_export_roots(data:&Path,source:&Path)->Result<(),String>{
    let (current_data,current_source)=export_roots()?;
    if canonical(data)?!=current_data||canonical(source)?!=current_source{return Err("Game source or output root changed during export".into());}
    Ok(())
}
pub(crate) fn export_roots()->Result<(PathBuf,PathBuf),String>{
    let s=session()?;
    if fingerprint(&s.source)?!=s.fingerprint{return Err("Game source changed since loading. Reload before export.".into());}
    Ok((s.data,s.source))
}
#[tauri::command]
pub async fn load_default_vanilla(app:tauri::AppHandle)->Result<tauri::ipc::Response,String>{
    tauri::async_runtime::spawn_blocking(move||{
        let _lock=LOAD_LOCK.lock().map_err(err)?;
        let path=settings_path(&app)?;
        let selected=saved_root(&path)?.ok_or("Select the Hearts of Iron IV installation folder first")?;
        let source=validate_root(&selected)?;
        let data=prepare_data(&path,&source)?;
        let s=Session{fingerprint:fingerprint(&source)?,source,data};
        let bytes=load_at(&s)?;
        if fingerprint(&s.source)?!=s.fingerprint{return Err("Game source changed while loading; reload".into());}
        *SESSION.lock().map_err(err)?=Some(s);
        Ok(tauri::ipc::Response::new(bytes))
    }).await.map_err(err)?
}
#[tauri::command]
pub async fn load_vanilla_adjacencies()->Result<Vec<[u32;2]>,String>{
    tauri::async_runtime::spawn_blocking(||crate::adjacency::read(&source_root()?)).await.map_err(err)?
}
#[cfg(test)]
mod tests{
    use super::*;
    fn fixture()->(PathBuf,PathBuf,PathBuf){
        let root=std::env::temp_dir().join(format!("hoi4-source-{}-{}",std::process::id(),stamp().unwrap()));
        let source=root.join("game");let data=root.join("app");
        for name in ["map/provinces.bmp","map/definition.csv","common/countries/colors.txt","history/states/1.txt","map/strategicregions/1.txt","common/country_tags/00.txt"]{
            let p=source.join(name);fs::create_dir_all(p.parent().unwrap()).unwrap();fs::write(p,b"fixture").unwrap();
        }
        (root,source,data)
    }
    #[test]fn rejects_invalid_folder_and_nested_output(){
        let (root,source,data)=fixture();
        assert!(validate_root(&data).is_err());
        assert!(prepare_data(&source.join("app"),&validate_root(&source).unwrap()).is_err());
        assert!(!source.join("app").exists());
        fs::remove_dir_all(root).unwrap();
    }
    #[test]fn declared_map_paths_guard_and_fingerprint(){
        let (root,source,_)=fixture();let game=validate_root(&source).unwrap();
        fs::write(source.join("map/default.map"),"terrain = \"terrain.bmp\"\nseasons = \"seasons.txt\"\ntree = { 3 4 }").unwrap();
        fs::write(source.join("map/seasons.txt"),"season_a = {}").unwrap();
        let a=fingerprint(&game).unwrap();
        fs::write(source.join("map/seasons.txt"),"season_b = {}").unwrap();
        assert_ne!(a,fingerprint(&game).unwrap());
        fs::create_dir_all(source.join("common/terrain")).unwrap();
        fs::write(source.join("common/terrain/custom.txt"),"categories = {}").unwrap();
        let b=fingerprint(&game).unwrap();fs::write(source.join("common/terrain/custom.txt"),"categories = { custom = {} }").unwrap();
        assert_ne!(b,fingerprint(&game).unwrap());
        fs::write(source.join("map/default.map"),"terrain = \"terrain_custom.bmp\"").unwrap();
        fs::write(source.join("map/terrain_custom.bmp"),b"custom").unwrap();
        assert!(validate_root(&source).unwrap_err().contains("Custom map path"));
        assert!(fingerprint(&game).is_err());
        assert_eq!(crate::map_config::declared_files(&game).unwrap(),vec![game.join("map/terrain_custom.bmp")]);
        assert_eq!(fs::read(source.join("map/terrain_custom.bmp")).unwrap(),b"custom");
        fs::remove_dir_all(root).unwrap();
    }
    #[test]fn settings_roundtrip_and_fingerprint_changes(){
        let (root,source,data)=fixture();
        save_root(&data,&source).unwrap();assert_eq!(saved_root(&data).unwrap(),Some(source.clone()));
        save_root(&data,&source).unwrap();
        let game=validate_root(&source).unwrap();let a=fingerprint(&game).unwrap();
        assert_eq!(a,fingerprint(&game).unwrap());
        fs::write(source.join("history/states/1.txt"),b"changed").unwrap();
        assert_ne!(a,fingerprint(&game).unwrap());
        assert_eq!(fs::read(source.join("map/provinces.bmp")).unwrap(),b"fixture");
        fs::remove_dir_all(root).unwrap();
    }
}

pub(crate) fn export_state_membership(raw:&str)->Result<(u32,Vec<u32>),String>{builder::export_state_membership(raw)}

pub(crate) fn export_membership(raw:&str,block:&str)->Result<(u32,Vec<u32>),String>{builder::export_membership(raw,block)}
