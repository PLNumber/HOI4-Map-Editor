# Development history
## Initial map resource milestone
- Initial Tauri scaffold was executed successfully by the user on Windows.
- Added read-only BMP/CSV inspector and exact pixel-edge SVG exporter. Output is written only to a user-specified local directory, defaults to ignored local-data/generated.
- Source ZIP independently inspected: 5632 x 2048, 13,414 definitions, 13,413 distinct pixel colors, 1,081 state files, 910,976 internal grid boundary edges.
- Added synthetic tests for BMP orientation, invalid data, holes, disconnected components and exhaustive binary 3x3 patterns. Rust compiler unavailable in ChatGPT container; Rust tests and Windows output remain pending user execution.
- Shared editable topology, state/country parsing and desktop viewer are not yet implemented.

## Province viewer milestone
- Source ZIP independently rechecked: 5632 x 2048, 13,414 definitions, 13,413 present provinces (10,154 land, 3,133 sea, 126 lake), 1,081 state files.
- Independent Python port of the Rust edge tracing and scanline verification passed all 11,534,336 pixels, 15,120 rings and 1,009,474 corner vertices. Produced an approximately 11 MiB local test SVG; neither original data nor generated SVG was committed.
- Added a local SVG file picker, land/sea or RGB coloring, pointer pan, wheel/button zoom, fit, selection and ID search. Rebuilds SVG elements using an attribute allowlist; does not mount arbitrary imported SVG markup.
- Local viewer prototype passed strict TypeScript 5.8.3 type checking and Chromium headless tests on the real full-world test SVG: 13,413 paths, ID search, fit, zoom, colors, pan, invalid SVG rejection and no page errors. Committed viewer uses equivalent string concatenation in place of several template strings. Repository-pinned TypeScript/Vite build and Windows Tauri GUI not run here.
- Fixed loader visibility for its standalone example. Rust compilation and export still need execution on Windows or in CI. No performance claim about Windows WebView2.
- Run from repository root: npm ci; cd src-tauri; cargo test --example inspect_map; cargo test --example vectorize_map; cargo run --release --example vectorize_map -- ../local-data/vanilla ../local-data/generated; cd ..; npm run tauri dev. Open local-data/generated/provinces.svg in the viewer. Choose a fresh export directory when regenerating.
- Shared editable topology, state/country parsing and map editing remain future milestones.

## State maps and conservative boundary smoothing
- Added generate_maps example: reads state membership, generates province/state exact and smooth SVG pairs; no game data or generated map is stored in Git. Lakes remain water shapes and retain their state membership where present.
- Independent Python verification of actual source ZIP: 1,081 unique states, 10,272 assigned provinces (10,154 land and 118 lakes), no duplicate membership or unassigned present land. State display contains 4,340 shapes (1,081 states and 3,259 sea/lake provinces).
- Shared-corner smoothing uses a 0.49-pixel chamfer on degree-two interior corners only, locking junctions and outer edges. Actual map has 477,513 eligible corners; 331,112 preserved in state display boundaries and 146,401 dissolved by grouping. Python check confirmed every eligible corner either has identical grouped boundary or no grouped boundary.
- Independent Python port of contour/smooth scanline logic passed all 19,683 three-label 3x3 patterns and their 19,683 grouped variants. Rust tests added; Rust compilation and full-map generation remain pending on Windows.
- Viewer supports selecting four SVG files together, switching map layers and geometry while preserving view, state/province ID search, and state membership metadata. The user previously demonstrated successful Windows execution of the province-only viewer; updated viewer build/GUI not yet tested.
- Smoothing is conservative display geometry, not a full shared editable arc model or aggressive simplification; it may increase vertex count. No state/country editing or HOI4 file export yet.
- From src-tauri: cargo test --example generate_maps; cargo run --release --example generate_maps -- ../local-data/vanilla ../local-data/generated/v2. Choose a new directory if it exists. Open all four SVGs together in the viewer.

## Map mechanics research 01 (2026-12-02)
- Reopened the supplied archive and ran a read-only static audit of BMP/CSV, all state and region definitions, direct state history entries, adjacency and supply records, and selected placement files. See [research report](docs/research/01-map-mechanics.md) for actual aggregate counts, rule hypotheses and source links.
- Confirmed complete region membership, zero state/region conflicts and all 3369 railway links covered by the geometry/seam/explicit adjacency candidate graph. Actual movement permissions are not yet simulated.
- Recorded bookmark dates from source, distinct ownership/control/core/claim semantics, coordinate orientation evidence, and transactional edit requirements. Engine/DLC/mod-overlay behavior and complete external script reference inventory remain unverified.
- Research-only change; application code unchanged.

## Vanilla-first scope and baseline tools
- User prioritized all existing vanilla map basics before new state/province creation. Added docs/vanilla-roadmap.md and corresponding development gate.
- Refactored the membership parser for reuse and added audit_vanilla example for strategic region membership and cross-region state consistency. Added synthetic tests for invalid, missing and duplicate assignments. No compile/run performed in this turn; prior source audit provides expected counts only.
- Added independent land/water outline toggles; water outlines off by default. No geometry mutation. Updated GUI not run in this turn.
- Source and docs only; no game data published.

## Unified vanilla atlas (2026-12-02)
- Added research 02 feature inventory and [research 03](docs/research/03-unified-vanilla-atlas.md). Reopened local ZIP: 90 direct owner tags, two central color omissions resolved in individual country definitions; 39,893 interface pairs and 517,767 straight runs in independent NumPy audit.
- Added build_vanilla example and single-bundle viewer, five read-only modes, linked selection and raw state/region inspector. Legacy SVG viewer retained. No full history evaluation, editing, new entity creation or export. Exact geometry only in new atlas.
- Rust tests added but not executed; new frontend and Windows GUI not run. Local source data/bundle excluded from public repository.

## Empty strategic region import fix (2026-12-02)
- User's release build compiled successfully (20 nonfatal dead_code warnings), then stopped at strategic region 15. Reopened supplied archive: exactly three explicit empty province lists (IDs 15, 189, 253), 304 definitions, 301 nonempty regions, 13,413 unique assigned province IDs. Retain empty definitions and weather; no source modifications.
- Fixed membership parser, region audit and frontend validation; empty states, missing membership blocks, duplicate IDs and incomplete/duplicate province assignments remain errors. Empty region search displays metadata without geometry. Added Rust regression test; not compiled/run in assistant environment (no rustc). User must rerun import; Windows UI not yet verified.

## Automatic vanilla loading and independent map overlays (2026-12-02)
- Added Load vanilla button: Tauri looks for project-local local-data/generated/vanilla.json and reads it; if absent, it locates local-data/vanilla and generates a bundle using the same validated builder on a blocking worker. No arbitrary file-path command, no game files modified, no existing cache overwritten. Staging directory is cleaned up; if the filesystem cannot hard-link the complete cache, use generated bytes without caching. Open JSON/legacy SVG retained, browser-only fallback uses file picker. Existing caches are reused, not automatically checked for freshness; rename an outdated local cache manually to regenerate. Cache/IPC limit 200 MiB.
- Seven independent boundary overlays: province, state, raw base-owner country, strategic region, coastline/map edge, water, impassable state. Red 2.25px non-scaling perimeter for each impassable state; do not mark all edges within a state or conflate diplomatic access with state impassability. Rounded line caps, stronger hierarchical outlines, selected-region external outline and optional crispEdges fill to reduce SVG seams. Exact geometry remains unchanged; not full topology smoothing. Added continent, raw coastal, impassable-state modes and shared-edge neighbor count (no seam or special adjacency inference).
- Independent read-only Python/NumPy check of supplied ZIP: 21 impassable states, 127 member provinces, 392 unique boundary pairs and 10,643 unit boundary edges for their perimeters. Nine synthetic boundary classification tests passed in Node 22.16 with experimental type stripping on a local copy of the new module; TypeScript 5.8.3 strict isolated type check passed. Tests committed at tests/boundaries.test.mjs. Full app TypeScript/Vite build, Rust build/tests, desktop IPC and visual performance not executed here; rustc unavailable and network clone unavailable. Previous user screenshot verified earlier atlas, not this update.
- Run from root: git pull --ff-only origin main; npm run tauri dev; click Load vanilla. No new dependency. Source only; no generated map or raw assets committed. Remaining: structured facility/resource/VP/transport overlays, localisation, bookmark resolver, access rules, full shared topology and measured performance.
