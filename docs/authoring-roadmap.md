# Native mod authoring roadmap
Active as of 2026-12-03; supersedes the all-baseline-before-editing gate in docs/vanilla-roadmap.md. Evidence: research/06-comparative-mod-authoring-audit.md. Map first, not game-engine recreation.

| Milestone | Acceptance |
|---|---|
| A — shared core (current) | explicit source layers and path replacement, conservative source-span parser, atomic multi-file drafts with stale checks and undo/redo; then local IO, descriptor/dependency resolution, project persistence and provenance |
| B — first usable state editor | existing state names via localisation, numeric fields, catalog-driven resources/buildings, ownership and history, native file diff and independent export; test actual game loading |
| C — state creation and split | province selection, unique ID/name, explicit allocation, dependent references and placement review, unchanged province BMP, new and modified files exported atomically |
| D — merge/delete | resolve references and safe folder replacement/deletion semantics, no silent retargeting |
| E — province attributes and geometry | exact integer grid, unique RGB/ID, topology, brush/split/merge and BMP roundtrip; preserve unaffected pixels and rivers |
| F — remaining map editing | strategic regions, transport, facilities, rivers, terrain and required dependencies |
| G — custom mod/submod validation | versioned effective source stack, custom catalogs, launcher and game logs; no assumption of fixed vanilla counts |
| H — later modules | country, focus, event and other authoring on shared core, after map work |

Current increment implements pure in-memory text foundations only; not wired to UI, disk, Rust exporter or launcher. The old atlas and numeric editor remain unchanged. Path overlays model explicit order and folder masks only, not the engine's localisation or script-key precedence. Parser rejects unsupported tokens/ambiguous direct edits and does not execute effects. No whole-game or Windows validation in this increment.
