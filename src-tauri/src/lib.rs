mod asset_sources;
mod export_package;
mod project_checkpoint;
mod country_rename;
mod country_oob;
mod country_dependencies;
mod country_flags;
mod environment;
mod vanilla_sources;
mod mod_export;
mod content_edit;
mod physical_sources;
mod map_config;
mod reference_map;
mod map_layer_preview;
mod shared_script_export;
mod province_raster;
mod province_create;
mod adjacency;
mod transport_edit;
mod placement_edit;
mod vanilla_loader;
// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .invoke_handler(tauri::generate_handler![greet, asset_sources::list_image_sources, asset_sources::read_image_source, asset_sources::list_sprite_sources, asset_sources::read_sprite_source, export_package::list_export_packages, export_package::verify_export_package, project_checkpoint::save_project_checkpoint, project_checkpoint::read_project_checkpoint, project_checkpoint::list_project_checkpoints, project_checkpoint::read_project_checkpoint_for_restore, vanilla_loader::get_vanilla_root, vanilla_loader::select_vanilla_root, vanilla_loader::load_default_vanilla, vanilla_loader::load_vanilla_adjacencies, mod_export::export_state_changes, content_edit::preflight_content_edits, shared_script_export::preflight_shared_script_batch, shared_script_export::export_shared_script, shared_script_export::export_new_shared_script, physical_sources::select_physical_mod_root, physical_sources::list_physical_vanilla_root, physical_sources::read_physical_mod_source, physical_sources::read_physical_vanilla_source, physical_sources::preview_physical_map, physical_sources::preview_compared_map, country_dependencies::scan_shared_script_dependencies, mod_export::list_original_ideology_icons, mod_export::preflight_ideology_icons, mod_export::export_generic_gfx, mod_export::export_generic_gfx_replacement, mod_export::preflight_generic_gfx, mod_export::preflight_generic_gfx_batch, mod_export::export_new_country, mod_export::plan_new_country, province_create::export_new_province, province_create::plan_new_province, province_create::plan_merge_province, vanilla_sources::list_vanilla_sources, vanilla_sources::read_vanilla_source, environment::read_environment_layer, country_flags::list_country_flags, country_flags::read_country_flags, country_dependencies::scan_country_dependencies, country_rename::plan_country_rename, country_rename::export_country_rename])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
