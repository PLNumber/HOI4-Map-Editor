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
