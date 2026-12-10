# M2-1/2 — Physical source and shared script inspection foundation

2026-12-10. Independent feature branch from develop 16dd8f4. The M1 content branch remains separate and must be reconciled before integration.

## Evidence
Private supplied FULL(ACTUALLY NOT).zip / 02-Common.zip contains 52 scripted_effects, 55 scripted_triggers, 12 dynamic_modifiers and 18 on_actions TXT entries (137 total). Inspected representative actual files in each group. Existing GitHub references 3350890356 and 2076426030 supply examples of direct named blocks, nested scopes and comparison operators, variable-driven modifier values, and on_actions wrapper with repeated effects. Vanilla on_startup includes multiple effect blocks. These observations justify preservation, not runtime evaluation. No original source text included in this commit.

## Scope
- Physical per-layer path/size metadata index: retain competing paths, case variants, diagnostics and provenance. No automatic load order or game loader interpretation.
- Reuse strict source-span parser for read-only shared effect/trigger/dynamic modifier/on-action records. Keep exact source spans, repeated keys and repeated hook occurrences. Report parse failures and unclassified forms; never silently repair.
- Synthetic regression tests. No native directory selection, IPC, GUI, descriptor resolution, source rewriting, reference validation, or save/reopen yet. Completeness refers only to recognized supplied files, not a whole installation.

Next: native read-only root inventory and descriptor research, then real-source corpus replay, UI and integrated typed references. Do not assume on-action merge rules, trigger scope semantics or modifier values without actual evidence.
