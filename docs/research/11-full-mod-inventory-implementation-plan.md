# R11 — Full inventory comparison and native modding implementation/research plan

Date: 2026-12-10. Application baseline 1b3d22ba75c89949a217bf3e040a0ce52876d466. Source inventories: PLNumber/HOI4-Mod-References, main pinned to d99d92c8b496c3f1792f76a5bb8c0a0a09d9e448, inventories/*.txt. This extends R10 (selected source archive) using full physical file listings. No game or mod content copied.

## Evidence

All 12 text listings read in full, directory and path/byte rows counted and matched to their individual reported folder/file counts. 60,417 vanilla files, 341,314 mod files, 401,731 total file entries (not unique assets); mod summary sizes total 31,343,372,788 bytes. Inventories establish physical presence, not engine loading or correctness, content hashes, mod ownership/entitlements, or complete source semantics. No actual installed game execution. Empty directories distinguished from directories containing files.

| Source | Folders | Files |
|---|---:|---:|
| Vanilla | 2125 | 60417 |
| TFR | 1155 | 43846 |
| TNO | 1797 | 54440 |
| TWR | 800 | 39125 |
| Red Flood | 860 | 25830 |
| Pax Britannica | 704 | 23817 |
| The Last Empire | 457 | 10450 |
| Great War Redux | 656 | 17565 |
| Road to 56 | 1211 | 28862 |
| Kaiserredux | 1465 | 91270 |
| Hearts of Korea | 94 | 1049 |
| TFR Korea Plus | 181 | 5060 |

## 1. Physical root coverage

| Native/observed root | Mod directory presence | Mods with files | Notes |
|---|---:|---:|---|
| common | 11 | 11 | Game definitions, scripts; includes loose root files |
| history | 11 | 11 | Country/state/unit/general starts |
| events | 11 | 11 | Event scripts |
| localisation | 11 | 11 | Localisation, dynamic references |
| gfx | 11 | 11 | Graphics, fonts, models, animation, shaders, assets |
| interface | 11 | 11 | GUI/GFX and linked definitions |
| portraits | 11 | 11 | Generic portrait assignments and related files |
| music | 11 | 11 | Audio plus music definitions |
| sound | 11 | 11 | Sound plus definitions |
| map | 10 | 10 | TFR Korea Plus no map root |
| country_metadata | 3 | 3 | TNO, Great War Redux, Kaiserredux; native semantics research needed |
| tutorial | 3 | 3 | TWR, Red Flood, Pax Britannica |
| integrated_dlc | 1 | 1 | Road to 56, 3 file entries; do not assume loader semantics |
| strategic_locations | 1 | 1 | Kaiserredux, 2 files; distinguish common/strategic_locations |
| flags | 1 | 0 | TFR empty root; do not designate a new flag loader |
| backup | 1 | 1 | TWR development/backup content; raw inventory only |
| .vscode | 1 | 0 | Red Flood tooling directory; not game semantics |

Vanilla physical root includes 32 directories, of which gfx has 30,875 files, dlc 14,518, integrated_dlc 3,587, common 2,277, history 2,058, localisation 2,165, interface 622, map 391, events 129, sound 992, music 67, portraits 2, country_metadata 1, script 5, documentation 22, tests 36, tutorial 1. Runtime, launcher, wiki, tools and auxiliary assets not automatically native mod content. Need DLC metadata and reference resolution research rather than blanket copy. Empty directories and observed mod-specific paths require evidence before claiming a supported game feature.

## 2. common/ frequency based on actual file entries

81 distinct first-level common subdirectories contain files across the eleven mods. Directory count and file-containing frequency differ for generation (directory 2, files 1). Mod-only path common/achievements observed; vanilla has loose common/achievements.txt instead. Other loose files must be accounted for, not discarded.

| Mods containing files | Count | Subdirectories |
|---:|---:|---|
| 11 | 20 | ai_strategy, bookmarks, characters, countries, country_leader, country_tags, decisions, dynamic_modifiers, game_rules, ideas, intelligence_agencies, names, national_focus, on_actions, scripted_effects, scripted_localisation, scripted_triggers, units, unit_leader, unit_medals |
| 10 | 10 | ai_equipment, ai_strategy_plans, bop, buildings, difficulty_settings, ideologies, military_industrial_organization, opinion_modifiers, scripted_guis, technologies |
| 9 | 11 | ai_areas, ai_focuses, ai_templates, autonomous_states, defines, map_modes, occupation_laws, operations, peace_conference, resistance_compliance_modifiers, synchronized_dynamic_tokens |
| 8 | 13 | abilities, achievements, continuous_focus, country_tag_aliases, factions, focus_inlay_windows, idea_tags, modifiers, modifier_definitions, raids, special_projects, technology_sharing, technology_tags |
| 7 | 7 | collections, doctrines, scorers, script_constants, state_category, terrain, unit_tags |
| 6 | 6 | intelligence_agency_upgrades, operation_phases, wargoals, ai_faction_theaters, scientist_traits, scripted_diplomatic_actions |
| 5 | 3 | ai_navy, resistance_activity, equipment_groups |
| 4 | 2 | frontend, resources |
| 3 | 1 | aces |
| 2 | 4 | medals, profile_pictures, operation_tokens, mtth |
| 1 | 4 | generation, ribbons, timed_activities, strategic_locations |

54 of 81 appear with files in at least eight of eleven mods. Frequency is a prioritization signal, not a requirement to omit infrequent features or proof of engine use. For example resources and terrain are fundamental even when unchanged in sparse mods.

## 3. Implementation/research packages

All packages must support five goals from PROJECT_GOALS, native files, immutable reference layers, user project writes only, and explicit verification. Research actual source and documentation before semantics-sensitive work; no invented game presentation or evaluation.

| Package | Implement | Research before semantic implementation | Current evidence/gaps |
|---|---|---|---|
| P0 source and project foundation | Physical folder selection for vanilla, existing and own mods; lazy inventory and raw preview; descriptors; create/save/reopen native project; source provenance and safe file lifecycle | Internal/external .mod, dependency identity, enabled DLC, actual relative-path loading, per-directory replacement, load order, conflicts, encoding, game version | Existing vanilla loader, bounded inventory, checkpoints/atomic export; general mod root workflow absent |
| P1 shared script/ID/reference/localisation core | Lossless native script CST, field edits, raw fallback, ID/reference catalog by domain, script search/validation, multilingual localisation, custom definitions and source-linked preview | Operators, repeated keys, scopes, variables, arrays, scripted triggers/effects/localisation, constants, modifiers, on_actions, file/domain-specific duplicate semantics, native encoding | Existing bounded parsers, journal and export; not general all-domain native writing |
| P2 political/map/start state | Reuse map/country/ideology/character editors; state/province/region creation and membership; diplomacy, history, bookmarks, names, traits, autonomy, country metadata | Real total conversion map sizes, IDs, geometry, map default paths, state/province dependencies, character/flag/DLC linkage, country metadata format | Prior representative vanilla GUI, bounded editing; no all-mod map load or full lifecycle |
| P3 content and event chains | Focus/idea/event/decision editors integrated with triggers, effects, localisation, icons, references, on_actions, BOP, dynamic modifiers | Event IDs/namespaces, decision categories, trigger/effect scope, focus selection/offsets/imports/inlay, scripted GUI interaction, native conditional presentation | Focus/ideas partial; event and decision dedicated workflows missing |
| P4 military/economy/technology/AI | Units/equipment/modules/OOB, doctrines, technologies, projects/MIO, buildings/resources, trade, AI strategies/plans/templates, intelligence, factions, occupation, peace/raids | Native schemas and references, version and DLC differences, conditional effects, AI weighting (no simulation), technology/equipment tree and designer GUI | Some source inventory/starting OOB/map economy; independent complete editors unestablished |
| P5 asset and presentation | GFX/GUI/scripted GUI editor linked to domain entities, flag/portrait/icon/event art, audio preview and native music/sound definitions, font/model/animation asset inventory and appropriate import/edit support | DDS/TGA/PNG and variants, sprite frames, interface .gfx/.gui/.asset, scripted GUI scopes/variables, audio formats and triggers, model/mesh/anim/shader/font native pipelines and references | Image subset and bounded GFX export; GUI/audio/model pipelines incomplete |
| P6 extended/native paths | Remaining actual game-modifiable systems, tutorial, test definitions and version-specific paths where verified; full domain CRUD and cross-reference validation | country_metadata, top-level strategic_locations, integrated_dlc mod behavior, native tests and uncommon root files; exclude tooling/runtime only after evidence | No universal root whitelist assumption; raw visibility does not imply native support |

P0 and P1 are common dependencies. P2–P5 can be grouped or parallelized after their shared prerequisites; priority depends on practical authoring workflows, not just frequency. All observed mod domains remain targets. P6 is not permission to exclude supported native features.

## 4. Required source material next (proposal)

Before requesting large binaries, capture complete actual text/config files for vanilla and the eleven references, retaining original relative paths: common, history, events, localisation, interface, portraits, music/sound definitions, map text/CSV and metadata, descriptor.mod and relevant standalone root definitions. Include installed documentation, script reference files and _documentation.md; inventory confirms vanilla documentation 22 and script 5 files. Inspect native DLC/integrated DLC text/definitions and metadata independently. Determine actual extensions from inventory; don't assume all .txt are scripts or all binaries unnecessary. Include map BMP and targeted asset bytes for native geometry/preview research; model/audio/texture bulk may stay local until required for a specific validation. Existing selected reference files remain useful but not exhaustive. Do not commit copyrighted raw assets to public application repo; use private local source, metadata and synthetic fixtures.

## 5. Acceptance scenarios

- Full overhaul (TFR/TNO/Kaiserredux): read actual mod folder, load large custom data and assets with provenance, compare with game's effective sources and run representative edits in separate own mod.
- Vanilla expansion (Road to 56): verify unchanged inherited paths, new files, same-path replacements and custom data.
- Sparse/dependent mod (TFR Korea Plus, Hearts of Korea): verify dependencies without demanding a map folder; create a separate submod and save/reopen it.
- Independent own mod: create, add native country/state content, focus/event/decision/localisation/icon, save, close, reopen native files, edit again and load in HOI4.
- All: original byte/hash nonmutation, safe paths, explicit unavailable/unsupported, actual GUI and engine acceptance separate from synthetic tests. Large Kaiserredux gfx listing (83,664 files) requires bounded/lazy handling; don't promise performance without measuring.

## 6. External corroboration (secondary, not runtime proof)

- HOI4 wiki snapshot: https://github.com/thelight0211/hoi4-wiki/blob/main/Modding%20-%20Hearts%20of%20Iron%204%20Wiki.md (GFX versus GUI, audio and portrait definitions).
- HOI4 wiki snapshot: https://github.com/cpntodd/HOI4-MCP/blob/main/paradox_wiki/Modding%20-%20Hearts%20of%20Iron%204%20Wiki.md (replace_path discussion, direct directory vs nested folder, load phase; test exact game version).
- Scripted GUI wiki snapshot: https://github.com/thelight0211/hoi4-wiki/blob/main/Scripted%20GUI%20modding%20-%20Hearts%20of%20Iron%204%20Wiki.md (interface layout linked to script behavior).
- Prior R10 and GOAL_EVALUATION.md for implementation evidence. No new source implementation or application/game testing; scores unchanged. This is a research and implementation scope proposal, not approval to modify engine behavior.
