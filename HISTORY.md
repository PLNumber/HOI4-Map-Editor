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
