# M2-9a — M1/M2 integration preparation (2026-12-10)

Pinned heads: develop 16dd8f4; M1 7135c4c (85 commits ahead); original M2 audit 07a911e (11 commits ahead), corrected M2 19eb67b. Comparing each original head with develop gives 15 commonly modified paths. M2 workflow 48501235055 frontend passed; Rust failed E0425 and packaging skipped. Fix moved misplaced script recheck to integrated export; fixed head CI pending. No exact-head M1 run returned. Do not merge into develop/main before integrated checks.

## Conflict map
- Parser: keep M1 read-only trailing-brace recovery and M2 narrow args^N?numeric scalar support. Both strict write checks remain.
- Checkpoint: preserve M1 contentEdits and GFX, add M2 sharedScriptEdits as independent optional slice; preserve legacy shape. Native restore/export and actual journal replay need separate integration.
- Windows checkout: M1 tracks both README.md and readme.md. Consolidate into README.md preserving both texts and root-relative links.
- Remaining: src/vanilla.ts (journal and effective references), src/focus-browser.ts (M1 graph/selection/edit behavior), src/idea-browser.ts (selected idea reference panel), src/ideology-browser.ts, src/studio-ui.ts, src/atlas-i18n.ts, src-tauri/src/lib.rs, mod_export.rs, project_checkpoint.rs. Preserve M1 content native planners and M2 shared-script batch preflight, combine package path collision checks and revalidation.
- AGENTS and HISTORY require semantic reconciliation; never overwrite M1 project goals or either branch's test evidence.

This preparation branch starts from M1 and imports only M2 pure models, model tests and research docs. It is NOT a completed Git merge and M2 native/UI/journal wiring is not present. New shared optional checkpoint support is a model-level integration only, not a writable native checkpoint feature on this branch yet. Full branch integration requires remaining connections and exact-head verification. Preserve both input branches. Use M1 quick workflow for this preparation; [full-check] after complete integration, not after every small change.
