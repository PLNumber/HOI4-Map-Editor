# R10 — HOI4 native mod folder inventory and common-source requirements

Date: 2026-12-10. Research before implementation of G2–G4. Application baseline: 206b859da01e069d4bd9c7a95ebed1ab7b3a2dce.

## Evidence and boundaries

Read ZIP central-directory entries from the user's private FULL(ACTUALLY NOT).zip, including all nine inner ZIPs, without extracting or modifying source files. Counts include every file entry (documentation and other formats included), not just game-loaded definitions. This is a selected source archive, not a complete installed game. Reopened seven descriptor.mod files from the private HOI4-Mod-References repository and inspected the current native source and asset inventory code. No proprietary files copied into this repo. No engine testing in this research.

| Supplied root | File entries | Role |
|---|---:|---|
| common | 2277 | Gameplay definitions and shared scripts |
| history | 2058 | Start-state definitions |
| map | 391 | Geography and map data |
| events | 129 | Event scripts |
| localisation | 2165 | Localised text |
| interface | 622 | GUI and graphics declarations |
| gfx | 25067 | Selected image assets only |
| Total | 32709 | Seven observed content roots |

Other documented mod roots include music, sound, portraits. Reference descriptors also name tutorial, tests and scenario_tests; these require separate version/engine research. DLC is a separate load source, not a normal mod-root dlc/ override. User logs, saves and launcher settings are not normal mod content. Do not infer completeness from the seven supplied roots or require every mod to contain every folder.

## common: all 81 observed first-level subdirectories

Counts recursively include nested files. There are also 13 loose files at common/ root. Classification below is an IDE inventory grouping, not a new game directory layout. The current native generic source inventory accepts 18 complete common first-level directories and only special_projects/specialization within special_projects. The other 62 observed common directories and loose files are outside that allowlist. Indexed does not mean parsed or editable.

| Group | Native path | Files | Current generic inventory |
|---|---|---:|---|
| 국가·정치·인물 | common/autonomous_states/ | 21 | Outside allowlist |
| 국가·정치·인물 | common/bookmarks/ | 2 | Indexed |
| 국가·정치·인물 | common/bop/ | 10 | Outside allowlist |
| 국가·정치·인물 | common/characters/ | 233 | Indexed |
| 국가·정치·인물 | common/countries/ | 442 | Indexed |
| 국가·정치·인물 | common/country_leader/ | 4 | Indexed |
| 국가·정치·인물 | common/country_tag_aliases/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/country_tags/ | 2 | Indexed |
| 국가·정치·인물 | common/difficulty_settings/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/generation/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/idea_tags/ | 1 | Indexed |
| 국가·정치·인물 | common/ideas/ | 214 | Indexed |
| 국가·정치·인물 | common/ideologies/ | 1 | Indexed |
| 국가·정치·인물 | common/names/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/occupation_laws/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/resistance_activity/ | 1 | Outside allowlist |
| 국가·정치·인물 | common/resistance_compliance_modifiers/ | 2 | Outside allowlist |
| 국가중점·디시전 | common/continuous_focus/ | 1 | Indexed |
| 국가중점·디시전 | common/decisions/ | 147 | Outside allowlist |
| 국가중점·디시전 | common/focus_inlay_windows/ | 7 | Outside allowlist |
| 국가중점·디시전 | common/national_focus/ | 82 | Indexed |
| 군사·기술·첩보 | common/abilities/ | 6 | Outside allowlist |
| 군사·기술·첩보 | common/aces/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/doctrines/ | 27 | Outside allowlist |
| 군사·기술·첩보 | common/equipment_groups/ | 2 | Outside allowlist |
| 군사·기술·첩보 | common/intelligence_agencies/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/intelligence_agency_upgrades/ | 2 | Outside allowlist |
| 군사·기술·첩보 | common/medals/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/military_industrial_organization/ | 63 | Outside allowlist |
| 군사·기술·첩보 | common/operation_phases/ | 17 | Outside allowlist |
| 군사·기술·첩보 | common/operation_tokens/ | 2 | Outside allowlist |
| 군사·기술·첩보 | common/operations/ | 7 | Outside allowlist |
| 군사·기술·첩보 | common/raids/ | 10 | Outside allowlist |
| 군사·기술·첩보 | common/scientist_traits/ | 2 | Indexed |
| 군사·기술·첩보 | common/special_projects/ | 17 | Partial: specialization only |
| 군사·기술·첩보 | common/technologies/ | 13 | Indexed |
| 군사·기술·첩보 | common/technology_sharing/ | 11 | Outside allowlist |
| 군사·기술·첩보 | common/technology_tags/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/unit_leader/ | 13 | Indexed |
| 군사·기술·첩보 | common/unit_medals/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/unit_tags/ | 1 | Outside allowlist |
| 군사·기술·첩보 | common/units/ | 298 | Outside allowlist |
| AI | common/ai_areas/ | 1 | Outside allowlist |
| AI | common/ai_equipment/ | 23 | Outside allowlist |
| AI | common/ai_faction_theaters/ | 2 | Outside allowlist |
| AI | common/ai_focuses/ | 8 | Outside allowlist |
| AI | common/ai_navy/ | 26 | Outside allowlist |
| AI | common/ai_strategy/ | 51 | Outside allowlist |
| AI | common/ai_strategy_plans/ | 130 | Outside allowlist |
| AI | common/ai_templates/ | 16 | Outside allowlist |
| AI | common/scorers/ | 4 | Outside allowlist |
| 지도·경제 | common/buildings/ | 2 | Indexed |
| 지도·경제 | common/map_modes/ | 1 | Outside allowlist |
| 지도·경제 | common/resources/ | 2 | Indexed |
| 지도·경제 | common/state_category/ | 13 | Indexed |
| 지도·경제 | common/strategic_locations/ | 2 | Indexed |
| 지도·경제 | common/terrain/ | 1 | Indexed |
| 외교 | common/factions/ | 30 | Outside allowlist |
| 외교 | common/opinion_modifiers/ | 14 | Outside allowlist |
| 외교 | common/peace_conference/ | 37 | Outside allowlist |
| 외교 | common/scripted_diplomatic_actions/ | 1 | Outside allowlist |
| 외교 | common/wargoals/ | 1 | Outside allowlist |
| 스크립트·게임 규칙 | common/collections/ | 3 | Outside allowlist |
| 스크립트·게임 규칙 | common/defines/ | 3 | Outside allowlist |
| 스크립트·게임 규칙 | common/dynamic_modifiers/ | 12 | Outside allowlist |
| 스크립트·게임 규칙 | common/game_rules/ | 1 | Outside allowlist |
| 스크립트·게임 규칙 | common/modifier_definitions/ | 2 | Outside allowlist |
| 스크립트·게임 규칙 | common/modifiers/ | 5 | Outside allowlist |
| 스크립트·게임 규칙 | common/mtth/ | 1 | Outside allowlist |
| 스크립트·게임 규칙 | common/on_actions/ | 19 | Outside allowlist |
| 스크립트·게임 규칙 | common/script_constants/ | 5 | Outside allowlist |
| 스크립트·게임 규칙 | common/scripted_effects/ | 52 | Outside allowlist |
| 스크립트·게임 규칙 | common/scripted_guis/ | 21 | Outside allowlist |
| 스크립트·게임 규칙 | common/scripted_localisation/ | 43 | Outside allowlist |
| 스크립트·게임 규칙 | common/scripted_triggers/ | 55 | Outside allowlist |
| 스크립트·게임 규칙 | common/synchronized_dynamic_tokens/ | 1 | Outside allowlist |
| 스크립트·게임 규칙 | common/timed_activities/ | 1 | Outside allowlist |
| 기타 표현·프로필 | common/frontend/ | 1 | Outside allowlist |
| 기타 표현·프로필 | common/profile_backgrounds/ | 1 | Outside allowlist |
| 기타 표현·프로필 | common/profile_pictures/ | 1 | Outside allowlist |
| 기타 표현·프로필 | common/ribbons/ | 1 | Outside allowlist |
| Loose definitions | common/ (root files) | 13 | Outside allowlist |

## Other observed native subdirectories

- history: countries (364), general (4), states (1081), units (609). Current generic inventory omits history/general.
- map: 22 root files, strategicregions (304), supplyareas (1), terrain (64). Indexed; map formats require distinct domain handlers and exact native path references.
- events: 129 root files, outside generic inventory. Decisions are under common/decisions, not top-level decisions.
- localisation: 3 root files and ten language subdirectories: braz_por, english, french, german, japanese, korean, polish, russian, simp_chinese, spanish. Indexed; language/replace and encoding semantics require native verification.
- interface: 281 root files; building_roster, buildings, career_profile, doctrines, equipmentdesigner, factions, integrity, international_market, military_industrial_organization, military_raids, notifications, pdx_online, special_projects, widgets. Current separate asset inventory reads .gfx only, not arbitrary .gui or .asset.
- gfx: flags (6753), leaders (1143), interface (17171) in supplied subset. Other native assets may reside under gfx/models, gfx/fonts, gfx/loadingscreens and other directories not covered by this ZIP. Current image API accepts DDS/TGA/PNG/JPG/JPEG under gfx; no general asset/model/audio editing claim.

## Representative private mod descriptor comparison

Seven descriptor files reopened at reference main (selected source subset). These are declarations, not proof of engine load, nor proof that every path exists in the reference archive. Blob IDs recorded for reproducibility; no complete descriptor copies.

| Workshop ID / reference | Observed declarations | Blob |
|---|---|---|
| 3350890356 / TFR | Broad common, events, history, map, portraits, music and equipment designer masks | f532bf169f0012176bfd4ca6a9e2a28139235997 |
| 2438003901 / TNO | Common, graphics, music subdir, history, strategicregions, tests/scenario_tests/tutorial; nested doctrine, faction and special project paths | 78fd50f217a8ec81580c691ab8a741d4d74ccf66 |
| 2815832636 / Red Flood | Common, gfx, history, map subdirs, portraits and tests | 62dcae6d5242a1c5e1cbcc24ca92c0f9246c78f9 |
| 3365515312 / Great War Redux | Broad common incl doctrines and equipment, events, gfx, history, map, portraits, tests/scenario_tests | 36324d0ce078213bbbce47929e91a90fed4d334e |
| 2076426030 / Kaiserredux | Broad common incl units/equipment/modules, history, map, gfx, portraits and tests | 89d6e9a874154b5ece09f5334c73fe2169efe12a |
| 3617039195 / TFR Korea Plus | Dependencies present, no replace_path declarations observed | 20fde6c2bd5024c2996cc8da418ed325d2d0a1ab |
| 2898629778 / Hearts of Korea | Dependencies present, no replace_path declarations observed | a5ecabbff8203a489e0d12e22067c11b778a30fa |

Full replacements and sparse dependent mods both matter. Descriptor paths include both parent directories and explicit nested directories. Do not implement unconditional recursive replacement or generic last-ID-wins rules from these observations. File loading and domain interpretation are distinct; prove exact rules per supported version. Preserve raw unknown metadata and paths.

## Native source system requirements before broad authoring

1. Inventory a user-selected physical root and retain relative path, source identity, size, file type, diagnostic and optional metadata. Discover unknown content roots for read-only inspection; do not silently treat them as game-loaded definitions. Keep observed raw files and effective loaded files distinct.
2. Separate vanilla, DLC sources where applicable, existing reference mods and writable own mod project. Read descriptors (internal descriptor.mod and external .mod) without inferring missing fields. Support sparse mods and nested paths; absent optional content folders are normal.
3. Preserve exact relative path, case, filename and bytes. Safe path resolution, bounded reads, no symlink escape or original mutations; text decoding and binary readers are separate. No extension-only inference of script semantics.
4. Research path replacement, load order, dependencies, localisation and duplicate definition behavior against native game documentation and actual runtime tests. Never substitute a universal rule for domain-specific behavior.
5. Connect all catalog, map, image, localisation, script, save and export handlers to the common source identity progressively. Do not treat a generic raw browser as full domain authoring.
6. Test full overhaul and sparse submod, own native folder creation/save/reopen, and source nonmutation. Actual engine and full current installation still pending.

## Current implementation evidence

src-tauri/src/vanilla_sources.rs has 24 fixed inventory roots, 19 under common (18 whole + one specialization), map, three history roots and localisation. It limits previews to UTF-8 and a fixed extension list, which currently excludes .gui and .mod. src-tauri/src/asset_sources.rs separately indexes gfx images and interface .gfx against vanilla_loader::source_root(). These are not generic mod-root selection. Preserve existing safe behavior while developing general inventory; do not merely add every folder to a fixed list and call the product complete. Large asset roots require bounded metadata/lazy reads.

## External references

- [HOI4 Modding wiki mirror](https://hoi4.parawikis.com/wiki/%E6%A8%A1%E7%BB%84%E5%88%B6%E4%BD%9C): documented content roots, file-loading vs evaluation, DLC/user directory distinctions.
- [Mod structure wiki mirror](https://hoi4.parawikis.com/wiki/%E6%A8%A1%E7%BB%84%E6%96%87%E4%BB%B6%E7%BB%93%E6%9E%84): native mod layout and descriptors.
- [Independent 1.19.4.1 folder research](https://github.com/klimPaskov/Agentic-HOI4-Modding/blob/main/hoi4_wiki/mod_structure.md): external corroboration, not the user's exact game version nor proof of current runtime behavior.

Official wiki direct access failed in this review; mirrors and local evidence used. No fresh application build or engine checks. Next: actual folder inventory and descriptor read-only handling on shared core, before enabling effective merged mod data or writes.
