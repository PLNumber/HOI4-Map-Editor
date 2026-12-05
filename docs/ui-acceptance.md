# UI-8 acceptance checklist

This checklist separates model/build checks, Chromium fixture smoke and manual Windows WebView2/game validation. No real vanilla asset files are bundled.

| Area | Manual verification |
| --- | --- |
| Startup | Choose vanilla path, load game, verify map; change language before and after loading. |
| Workspace | Open all six content editors, switch tabs, retain inputs, close confirmation, stale reload after edit and undo/redo. |
| Map | SVG/GPU zoom/pan, inspector toggle, layer grouping, province/state/region tabs, edit/validate railway, supply, adjacency, state membership, raster and environment. |
| Countries | Original/draft/dynamic filtering; original scalar edits, independent and template creation, review and apply, draft reconfigure/remove, territory paging, flag/localisation, source audit and rename separation. |
| Ideologies | Source/draft filtering, group and subtype overview, supported rule/modifier/AI comparison, extension, faction names, localisation, scoped icons. |
| Characters | Origin/recruitment filters, original field groups, role creation/removal, independent draft, conditions and focus IDs, runtime script preview, six portrait slots. |
| Traits/advisors | Original browsing, draft edit, parent/exclusion validation, source advisor catalog, slot capacity, delete confirmation. |
| Shared UI | Keyboard navigation, required field reveal, search retains selected references, Korean/English labels, 1280x720 and 1920x1080 layout. |
| Export | Journal undo/redo, native mod package to separate folder; verify original game data remains unchanged; run mod in HOI4 and inspect error.log. |

CI builds the application and runs model tests and a Chromium fixture; this does not replace manual checks on installed vanilla, WebView2 or the game. Record exact commit, resolution, source version, screenshots/errors, and PASS/FAIL per row before declaring UI-8 accepted.

### Additional UI-8b cases

- Begin an unapplied country, ideology or character edit; filter the selected entity out and back in. The right editor and entered values must survive. Page a character list without selecting another entity; the right editor must remain unchanged.
- Submit an invalid field inside collapsed details. The correct functional tab and details must open and the first invalid field must receive focus.
- During a guarded asynchronous mutation, Back and language controls must be disabled; they must become available when the mutation settles.
