# Unified vanilla atlas — implementation 01
Date: 2026-12-02. Scope: map-related definitions and inspection only; not a HOI4 game simulation.

## Source observations
Read the supplied local ZIP anew (not published). All 1081 state files contain exactly one direct undated owner assignment, spanning 90 tags. The common country colors file covers 88 of these (85 RGB, 3 HSV); two missing direct entries are BRM and KUW, with RGB colors in their individual Burma.txt and Kuwait.txt country definitions. This is a baseline source observation, not resolved bookmark ownership. The province BMP is 5632 x 2048, with 13413 actual IDs. Independent NumPy scan of horizontal/vertical pixel interfaces (non-wrapped, exterior sentinel zero) found 39893 unique unordered interface pairs, 926336 unit edges including exterior and 517767 same-pair straight runs. These counts validate the design of a compact exact boundary cache, not execution of the Rust implementation. World seam contacts remain separate future work.

## Implemented source changes
- build_vanilla example: single local JSON bundle with one exact province path per ID, original RGB/type/coastal/terrain/continent, pixel area, state/region relationships, one shared interface per pair (maximal same-pair grid runs), state/region metadata with ordered direct assignments and raw source display, base owner and RGB/HSV color lookup (central file first, individual country file fallback).
- Uses existing BMP decoder, contour verification, membership and region consistency audit. File creation refuses overwrite. Geometry interface cache is read-only, not yet an editable shared-arc topology. No pixel assets embedded.
- New viewer opens one bundle; province, state, strategic region, base-owner, terrain modes reuse the same province paths. Group coloring and boundary visibility derive from the relationships. Group selection preserves an anchor province between modes. Inspector shows source definitions, economic/facility/political/access/weather data as raw assignments, not fully interpreted values. Existing SVG viewer retained.
- Owner mode deliberately says "Base owner (raw)"; dates, DLC conditions, ownership linkage, controller and runtime effects are not resolved. State/region names are localisation keys for now. Missing country colors fall back to a display palette. Terrain colors are a display palette.
- Exact integer boundaries only in the new atlas; old conservative smooth SVG viewer remains available. Full-world rendering performance, SVG gaps and cross-layer behavior require GUI measurement. No new entity creation, editing or HOI4 export in this milestone.

## Run
From project root:
```powershell
git pull --ff-only origin main
cd src-tauri
cargo test --example build_vanilla
cargo run --release --example build_vanilla -- ../local-data/vanilla ../local-data/generated/vanilla.json
cd ..
npm run tauri dev
```
Open vanilla bundle -> select local-data/generated/vanilla.json. If already generated, choose a fresh output filename. Do not publish bundle: it includes local game-derived geometry and source text.

## Validation status
Actual local archive inspection and independent NumPy boundary counts completed. Rust toolchain unavailable in current assistant container, and new TypeScript/Vite and Windows GUI were not executed in this turn. Tests authored for interface grouping, direct owner filtering and color parsing; results pending. Prior prototype testing is not proof of this new atlas.

## Next
Lossless script parser and bookmark-aware history preview; localisation; structured facilities/resources/VP data, transport and access overlays; source diagnostics; shared arcs/smooth display with consistency validation; actual full-world GUI performance. Stay within map scope.
