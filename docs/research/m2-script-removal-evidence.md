# M2-8b2 — Script removal evidence (2026-12-10)

Secondary wiki mirrors describe filename/order-dependent scripted trigger selection and the distinction between file replacement and descriptor replace_path. See https://hoi4.parawikis.com/wiki/Trigger and https://github.com/thelight0211/hoi4-wiki/blob/main/Modding%20-%20Hearts%20of%20Iron%204%20Wiki.md . These are not verification of the installed engine, nor proof that all script domains share one precedence rule.

The existing loose text dependency scanner provides bounded lexical candidates, including declaration occurrences and case variants. It does not parse scope, dynamic identifiers, compressed DLC, all extensions, other mods, or effective load order. Therefore no result, including zero, authorizes deletion. A source-span removal is a hypothetical text preview only, with no save/export/delete path. Native deletion requires project ownership or verified native override semantics, dependency and engine regression evidence.

M1's idea-browser.ts exists on feature/m1-content-authoring, not the M2 develop-based branch. At integration, attach the existing sharedReferencePanel to the selected IdeaRecord.raw in inspect(), clear on selection/close, and wire loadSharedReferences without altering M1 draft/edit/export callbacks. Do not prematurely merge M1 to obtain this UI.
