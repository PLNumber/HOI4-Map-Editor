# Development rules
- Tauri 2, Rust, Vanilla TypeScript. SVG vector maps only; no PNG map rendering. Original BMP is input and eventual game export only.
- Province geometry is authoritative; derive states and countries from membership. Preserve integer pixel coordinates on import, holes, islands, sea/lake and source IDs. Shared editable topology is a future milestone; do not treat independent SVG paths as editable authoritative data.
- Never modify the original game installation or publish game resources or generated maps. Keep them under ignored local-data/. Use synthetic test fixtures in Git.
- No destructive Git operations or unrelated changes. Verify changes and record actual test results and limitations in HISTORY.md. Windows GUI tests require a real Windows environment.
- Prefer deterministic, validated geometry and incremental SVG rendering; benchmark before claiming performance.
