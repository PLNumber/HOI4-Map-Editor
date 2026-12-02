# Vanilla-first implementation roadmap
Status: active, agreed 2026-12-02. Reference: [map mechanics research](research/01-map-mechanics.md).

## Scope
The baseline must represent and inspect the existing vanilla map before any operation creates/deletes/splits/merges entities. This is a map editor, not a reimplementation of HOI4 combat, AI or economy. Expose map-relevant definitions and dependencies, not live game simulation.

## A. Read-only vanilla baseline (current)
| Area | Acceptance criterion | Status |
| --- | --- | --- |
| Import | Select one user-owned game root, detect required files and version/profile where available, report missing resources, no mutation | CLI prototype |
| Map geometry | Original pixel reconstruction, holes/islands, land/sea/lake, exact and refined SVG, seam explicitly handled | Prototype; new Rust build pending |
| Common model | Shared province geometry + state, region, country relations; no independent editable SVGs; one project opens all modes | Pending |
| Province | ID, RGB, type, coastal, terrain, continent, state, region, neighbors, area/coordinates | Partial |
| State | ID/name, members, resources, manpower, category, buildings, history and province links | Membership prototype |
| Strategic region | Membership and weather definitions; region map; state consistency diagnostics | Read-only membership audit added; build pending |
| Political map | Read bookmarks from files; dated owner/controller/core/claim preview with unresolved conditional effects labeled; country name/color and capital | Pending |
| Transport | Ordinary adjacency, seam candidates, special rules, railways, supply nodes, ports, victory points | Research only |
| Terrain | Terrain/elevation/rivers/coast and placement overlays; convert needed source raster data to vectors; no PNG map | Pending |
| Interaction | Pan/zoom/fit, selection, ID/name search, properties, independent borders and layer visibility; preserve camera and link selection through common model | Partial |
| Validation | Source schema, memberships, typed references, geometry reconstruction, source provenance, diagnostics | Partial |
| Performance | Measure import time, memory, interaction latency on full-world Windows WebView2; viewport culling/LOD as needed | Pending |
| Regression | Synthetic fixtures, compiler/frontend checks, optional full-world local audit, Windows GUI smoke tests | Partial; CI pending |

### Exit gate
All relevant baseline categories are represented, source limitations are explicit, no unexplained missing/duplicate mandatory membership in the local snapshot, cross-layer selection works, and full-world Windows interaction is measured. Unsupported engine semantics remain visibly unresolved; do not invent effective ownership. A read-only viewer does not require engine simulation.

## B. Edit existing map
Non-destructive working copy, undo/redo, changeset preview, typed diagnostics, existing state ownership and province attributes/membership edits; shared-boundary topology required before geometry edits. Review affected region/transport/placement/history references. Test export on a small isolated mod before calling operations game-compatible.

## C. Create and restructure map
- New state: select existing provinces, validate region membership, assign new legal ID/name, history and owner; explicit allocation of manpower/resources/buildings; review source-state effects.
- New province: draw/split shared geometry, allocate unique legal ID/RGB, select land/sea/lake, terrain/continent/coastal metadata and applicable state/region; reconcile neighbors, transport and placement.
- Split, merge and deletion: review typed reverse references, retain identity or migrate explicitly, reject unresolved mandatory references; transactional validation.
- New strategic region: select members, resolve state consistency and weather. New country definitions are a later feature, separate from state ownership transfer.

## D. Export
Generate isolated mod files in a separate directory with reviewable diff, backups and recovery; preserve unknown source syntax. Do not overwrite vanilla. Rasterize vector provinces to the engine-required BMP only at export; validate definition and referenced data. Test actual game start and logs before claiming compatibility.

## Current small changes
Added the audit_vanilla example and independent land/water outline toggles. Water polygons are still visible/selectable when outlines are hidden. New code is committed, but not compiled or executed in this turn. No original game files, generated maps or destructive edit functionality added.

Run from src-tauri:
```powershell
cargo test --example audit_vanilla
cargo run --release --example audit_vanilla -- ../local-data/vanilla
```
Expected counts for the previously audited snapshot: 13,413 region assignments, 304 strategic regions, 10,272 state assignments. These are expectations, not Rust execution results.

## Automatic import and overlay increment
Implemented source for desktop Load vanilla: existing local bundle first, automatic generation from local-data/vanilla on cache miss. Manual JSON and SVG remain available; installed-game discovery and cache freshness/version detection are future work. Added seven independently controlled boundary layers, red impassable state perimeters, continent/coastal/impassable display and shared-edge neighbor counts. Synthetic boundary tests passed; complete desktop build and UI checks are pending. These do not satisfy the full vanilla exit gate.

## Structured map attributes increment
Read-only typed direct quantities and map legends implemented for manpower, local supplies, building cap factor, observed resource/building keys and VP. Province facilities and VP reference navigation implemented. Missing/zero/unresolved are distinct; dated and conditional effects not evaluated. Structured extractor verified against 1081 local state source definitions; integrated GUI pending. Full building/resource catalogs, placement, railways, supply, localisation, capitals, conditional history and export remain open. Do not treat this as completion of baseline exit gate.

## Final authoring target and first vertical slice
User confirmed full map-related editing and native mod output as the final product; resources remain state-level. The baseline and bounded edit/export work may proceed in parallel, with structural editing gates unchanged. Initial state numeric editing is deliberately limited to existing unambiguous fields (manpower, local supplies, seven vanilla resource keys, infrastructure 0–5). Session undo/redo, value diff preview, and a separate local package writer are wired into the atlas. Project save/reopen, missing-key insertion/deletion, full definition catalog, political and province editing, railway/placement/environment editing, shared topology, dependency migration and direct launcher deployment remain open. Existing JSON remains compatible. No full desktop or game export validation has been performed.

### Final acceptance gates
1. Read and safely edit the complete supported map data schema, including references and dated/conditional definitions; preserve unknown syntax.
2. Persist a versioned working project with source provenance, undo/redo, transactional operations and diagnostics.
3. Allow existing and new province/state/region geometry and membership, political geography, map objects, transport, terrain and environment edits, with all affected references reviewed.
4. Export correct native files (including engine-required BMP where applicable), isolated descriptors and conflict-aware mod packaging, with no original writes. Optional direct installation only after explicit user destination and confirmation.
5. Verify compiler, UI, round-trip file integrity, full-world performance, and actual HOI4 launcher/game loading and logs on supported versions before claiming compatibility.

## Read-only baseline priority restored
User explicitly deferred editing until vanilla basics are complete. Existing edit/export UI hidden by ENABLE_EDITING=false; implementation retained. Added local source inventory and on-demand UTF-8 text previews; all map files and specified common/history/localisation roots are discoverable. Typed read-only import now covers ordered railway paths, supply nodes, special adjacency references, raw rule blocks, English base state/region/VP names, and named definition blocks. These do not complete the baseline: railway/supply markers and overlays, full catalog semantics, country names and capitals, placement and environmental binary decoding, weather periods, history resolution, typed validation and integrated Windows testing remain open. Do not enable additional editing work before baseline gate.

## Transport and victory-point visualization increment
Added optional independent vector railway, supply node, undated VP and English VP-name overlays for both WebGL and SVG base maps, with a shared camera and a bounded reusable label pool. Representative anchors are interior points, not game placement coordinates. Duplicate railway paths retain source records; differing declared levels are flagged rather than resolved. Existing source importer and state inspector remain read-only. Capital data, actual unitstack/building coordinates, facility overlays, adjacency-rule semantics, environmental layers and whole-app Windows verification remain pending.

## Numeric overlay, inspector and placement increment
Added collapsible right inspector, factory level labels (C/M/D), railway level numbers at zoom, base-country name lookup, direct country capital declarations and approximate capital-state markers restricted to matching raw owner. Imported map/buildings.txt placement records by state with type counts and bounded raw coordinate preview. Actual model positions, unitstacks semantics, airport/port/fort markers, conditional capitals and dates, environment layers and full Windows verification are still pending. Factory labels are undated direct definitions, not game-resolved industrial capacity. No editing enabled.

## Distribution-aware metric maps and facility/sea overlays
Replaced max-based equal intervals with up to five observed positive-value quantile classes (ties preserved, unique state or land province samples, missing/zero/unresolved separate) and per-class counts. Added optional direct base naval base, air base, land fort, coastal fort and special sea connection layers, using representative interior anchors. Actual building coordinates and conditional access remain unresolved. State-mode province-border attenuation and state numeric label expansion are review-only at user request, not implemented. Weather, environment, date-specific resolution and integrated validation remain open.

## Korean interface and strategic-region climate increment
Added persistent English/Korean selection on startup and atlas, translated common controls/inspector/legend labels and official English/Korean base map name lookup with fallbacks. Raw source identifiers preserved. Legacy dynamic text and some diagnostic/status/detail strings are still English; full GUI localisation and layout unverified. Added lazy cached read-only climate period inspection with temperatures and observed weather keys. Weather map layers, particle positions, season definitions, environmental vector import, history evaluation and full baseline validation remain pending. No editing enabled.

## Environment increment
Added lazy local rivers.bmp and heightmap.bmp import, exact indexed river vector runs, optional river overlay and province mean raw height mode with min/max/mean inspector values. English/Korean labels. River flow/merge validation and editing, continuous elevation/contour geometry, terrain/cities/trees indexed sources, weather positions and dated history remain open. No editing or cache schema changes. Full desktop build/GUI still requires verification.

## Spatial accuracy before further geometry work
Added exact source-RGB validation of local province vector coverage before environment loading, and independent planar river spatial diagnostics in the selected province inspector and source summary. Separate internal cells, border-contact cells, cross-province links and strict local parallel-boundary links; retain all raw river positions. This does not resolve river direction, engine crossing rules or geometry edit/export legality. Keep editing disabled and validate these semantics before smoothing or spatial mutations.
