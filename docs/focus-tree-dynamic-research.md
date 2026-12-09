# Dynamic focus authoring research
Date: 2026-12-08. Source: private PLNumber/HOI4-Mod-References, selected files read at HEAD. Counts are scoped to inspected text, not complete mod coverage. No game runtime executed.

## Observed patterns
- TNO (2438003901), common/national_focus/TNO_USA.txt: 31 tree roots and 105 shared_focus assignments in the inspected file. Initial USA tree and candidate trees such as USA_LBJ_64. Definitions and selection weights are separate from evidence of actual runtime transitions.
- TNO, events/TNO_Germany_Base.txt: around lines 519,535,551,567, flag-guarded choices load GER_bormann_successor, GER_goring_successor, GER_speer_successor and GER_heydrich_successor. common/scripted_effects/TNO_GER_Germany_GCW_scripted_effects.txt: around 579,590,601 country-scoped civil-war tree loading; around 1267,1602 block-form loading of postwar trees with keep_completed=no.
- TFR (3350890356), common/national_focus/TFR_national_focus_USA.txt: seven allow_branch and two offset assignments; Trump/resistance and inauguration conditions. TFR_national_focus_USA_post_civil_war.txt: 15 shared-focus definitions; USA_back_in_business includes country-dependent icon alternatives, four tag-dependent offsets, and allow_branch with USA_american_civil_war_over_global and further exclusions. No claim that the inspected USA event file directly calls load_focus_tree.
- Red Flood (2815832636), events/RF_Russia.txt: seven layout-dirty assignments and one load_focus_tree assignment; around 1133 load RF_Russia, mark layout dirty and set a flag. common/national_focus/RF_Russia.txt includes eleven allow_branch assignments, five layout-dirty effects and one offset. RF_USA_COX.txt imports five shared roots into USA_Cox_path.
- Kaiserreich (2076426030), common/scripted_effects/American_Civil_War_scripted_effects.txt: five load_focus_tree assignments (generic_focus) in inspected file.
- TWR (2204739234), events/TWR_Germany.txt: 15 complete_national_focus assignments. TGWR (3365515312), events/WW1_Germany.txt: six complete_national_focus assignments. These indicate forced completion, not proof of a full tree replacement.
- Pax Britannica: inspected events/PB_Imperial_Civil_War.txt, but no direct load_focus_tree or layout-dirty assignment matched in that file. Other files/mods require further sampling.

## Required editor architecture
1. Global source-aware tree/shared/joint definition index with duplicate/missing diagnostics, import closure, provenance and reference-only records. Keep one-to-many country associations; distinguish static country selection evidence from actual assignment.
2. Separate scenario/transition graph: source tree, destination tree, triggering focus/event/decision/scripted effect/on_action, scope, conditions, completion retention, literal vs dynamic references. Record unknown scope, don't infer runtime execution.
3. Conditional branch visibility and offset preview with explicit scenario assumptions; preserve all variants and raw conditional icons. Never hide source content by default.
4. Author new tree and shared roots/files, validated imports, cross-file references, load_focus_tree scalar/block, mark_focus_tree_layout_dirty, complete_national_focus, flag/trigger and scripted-effect editing. Independent native replay, reference integrity, source preservation and undo/export. Do not claim full engine parity.
5. Actual original-data checks with a TNO multi-tree source, TFR conditional postwar shared branch, Red Flood refresh sequence, then separate engine acceptance. Private source files remain out of editor Git.

## M1-24c1 implementation boundary (2026-12-09)
Direct import lookup is the first read-only slice of the global index. Resolve exact unique IDs against ordinary/shared/joint definitions, diagnose ambiguity and wrong kinds, and navigate to source records. No inferred descendant closure or relationship editing across files. Future closure must resolve prerequisites/relative anchors and conditional variants from effective sources; native replay must independently verify the same context before permitting mutations. Preserve the existing strict local-only relation gate until then.

## M1-24c2/c3 static candidate board
Secondary wiki mirror (https://hoi4.parawikis.com/wiki/国策制作, Shared focuses/Joint focuses, checked 2026-12-09) describes prerequisite-connected shared branch inclusion conditional on allow_branch. Implement a conservative forward prerequisite closure, same kind only, from exact explicit roots. Treat the result as a read-only candidate source board, not engine-evaluated membership. Keep conditional offsets/visibility and cross-kind semantics unresolved, show external-reference diagnostics, preserve raw source and use the existing coordinate/edge resolver. Native mutations remain disabled in expanded preview; actual cross-file edit integrity and engine acceptance remain separate.

## M1-24c4a direct shared-root authoring boundary
The normal editor may target explicitly imported literal shared roots only. Native preflight resolves exact source definitions and checks the combined graph before and after relation changes; local replay placeholders are never evidence of source validity. Any external edge outside the local/direct-root set blocks the operation. This deliberately excludes implicit descendants and joint focus authoring; expanded preview remains read-only. Conditional membership and actual engine behavior remain unverified.

## M1-24c4b bounded descendant targets
Normal tree relation authoring can choose same-kind shared/joint descendants discovered in the static source closure. Offline replay is provisional and native preflight reconstructs the closure from source bytes. No inferred cross-kind descendants, external definition editing, conditional execution, or engine guarantees. The expanded board remains read-only; relation authoring is still on the normal board.

## M1-24c5a explicit layout assumptions
Rechecked TFR USA and USA post-civil-war focus source files. Conditional offsets may omit one axis and contain distinct tag/flag conditions. The read-only source board offers a single manually selected offset variant per node, propagating relative coordinates and reporting overlap. This is a hypothetical source-layout preview, not trigger evaluation, automatic branch hiding, or a claim about simultaneous offset application in HOI4. Preserve original conditions and all raw variants.

## M1-24c5b direct transition authoring
Rechecked TNO Germany events and civil-war scripted effects and Red Flood Russia events. Support direct literal load_focus_tree in a focus completion_reward or select_effect, scalar or bounded tree/keep_completed block. Native preflight requires a unique exact existing tree identity. The selected focus also lists nested transition/refresh/completion references as lexical evidence; these are not evaluated or editable through this direct operation. No event/decision/scripted-effect-wide graph or game state simulation yet. Existing content draft lifecycle reused.
