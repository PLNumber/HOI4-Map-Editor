# Development rules
- Tauri 2, Rust, Vanilla TypeScript. Keep exact vector map geometry and SVG compatibility; GPU vector rendering is allowed. No PNG or raster map assets. Original BMP is input and eventual game export only.
- Province geometry is authoritative; derive states and countries from membership. Preserve integer pixel coordinates on import, holes, islands, sea/lake and source IDs. Shared editable topology is a future milestone; do not treat independent SVG paths as editable authoritative data.
- Never modify the original game installation or publish game resources or generated maps. Keep them under ignored local-data/. Use synthetic test fixtures in Git.
- No destructive Git operations or unrelated changes. Verify changes and record actual test results and limitations in HISTORY.md. Windows GUI tests require a real Windows environment.
- Prefer deterministic, validated geometry and incremental SVG rendering; benchmark before claiming performance.

## Game-mechanics research gate
- Read [map mechanics research](docs/research/01-map-mechanics.md) before implementing structural editing. Keep evidence from source files, community documentation, inferred rules, and engine-tested behavior distinct.
- Model strategic regions, state history, adjacency overrides, supply, and typed cross-references separately; validate candidate changes before exporting. Preserve repeated script keys, dates and conditional effects. Do not claim full compatibility without engine validation.
- Commit only relevant source and research documents. Never upload original game files or generated maps.

## Vanilla-first priority
- Follow [vanilla roadmap](docs/vanilla-roadmap.md). Complete read-only vanilla import, unified views and diagnostics before existing-map editing; implement new states/provinces/regions and destructive operations only after the corresponding gates. Keep new-entity creation in scope for later, not in the current milestone.

## Map scope and linked baseline
- Keep this project map-focused: political geography, state/province/region data, map-bound economic/facility/transport/environment/access definitions and references. Do not implement unrelated combat, national AI, technology or economic simulation.
- Consult [feature inventory](docs/research/02-feature-inventory.md) and [unified atlas](docs/research/03-unified-vanilla-atlas.md). Distinguish raw, inherited, derived, unresolved and missing values; never present undated owner as a resolved bookmark. Local JSON bundles may contain game-derived paths and source text, so never commit them.

## Rendering performance gate
- Prioritize full-world vector-map interaction performance before new map features. Try hardware WebGL 2 first; retain SVG fallback and show the fallback reason. GPU performance and visual parity remain experimental until measured on Windows. Use hierarchical CSS pixel widths: province/water/coast 0.6, state/selection/restrictions 1.0, country 1.2, strategic region 1.4. Maintain stronger state/country contrast and equivalent styles in SVG and WebGL. Render one highest-priority enabled stroke per shared edge, cull offscreen geometry, and make overview simplification explicit and off by default. Never hide enabled borders during camera interaction. Preserve exact source geometry and IDs. State impassability and explicit province-pair impassability are separate, and non-geometric links are inspector data, not invented border lines. Use one event-driven camera frame path with no delayed gesture-end redraw or clipped transform preview. Batch immutable GPU geometry spatially and SVG fills by color/location. Preserve exact picking and original paths; do not regenerate vector geometry on pan/zoom. Adjacent impassable states share a red union perimeter and sparse transparent SVG hatch; explicit blocked edges are continuous dashed red paths. Measure actual Windows performance before claiming a frame-rate improvement.

## Display quality
- Assign deterministic display colors for state and strategic-region maps using their actual shared-edge adjacency graph; preserve game country colors. Source filename labels are fallback labels, not localisation. Hover is optional, throttled, suspended during camera manipulation, and must not regenerate geometry. Do not apply independent contour smoothing to fill or stroke paths: first validate a shared-boundary display mesh, exact source picking/export, and topology/coverage parity. Preserve current WebGL interaction performance.

## Typed attribute views
- Use structured base quantities from existing direct assignments; preserve original raw syntax, separate state-level and province-level facilities, and distinguish absent, explicit zero, duplicate/unsupported, and dated or conditional values. Do not count map placement slots as constructed facilities, invent state capitals or claim undated definitions are resolved bookmarks. Enumerated observed keys are not the complete game definitions catalog. Parse once at import; map attribute switching updates colors/legends without rebuilding GPU geometry.
