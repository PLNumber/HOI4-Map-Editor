# D01-2a/b — map workspace UI restructure

2026-12-10. Baseline 15f5b0f; previous quick passed, native still running at inspection. Preserve map SVG/WebGL, selection, original edit dialogs and native guards. Six map work tabs (province/state/region/environment/transport/facilities and placements), display mode remains separate for overlays. Map tool sidebar moves existing action nodes (never clones callbacks), default view mode; edit mode reveals available tools; independently collapsible side panels. Right inspector retains metadata, raw fields and navigation links. No new raster tools or editing semantics. Existing shell/workspace navigation stays in place pending full 18-domain redesign. Two model tests and one synthetic browser QA step for tabs, view/edit state and collapse. Actual GUI acceptance still pending; batch packaging after D01-2c/d. Remaining: layers organization, clearer tool status, map viewport editing gestures, actual native regression. No develop/main merge.

## D01-2c — layer control and legends

Previous quick run 48526071153 passed. Preserve checkbox IDs and renderer handlers. Group layers into six collapsible groups with search, active/available counts and disabled indicators; counts are preferences, not guaranteed rendered geometry (overview simplification may suppress borders). Terrain/continent/coastal/impassable legends use exact current fill colors; province/state/region/owner show bounded explanatory legends, metric/elevation retain native legends. No new raster data, no change to renderer geometry or edit semantics. Two model tests and one synthetic browser step. Full UI acceptance pending; combine with D01-2d before package verification.


## D01-2d — tool status and layer search

D01-A quick 648/648 passed. D01-2d keeps renderer, existing legend and native semantics; adds selection summary and enabled control counts, read-only/empty/disabled distinction, no-match feedback and restoration of group expansion after filtering. Initial candidate ddbfd80 quick (650/650) and studio-batch pass. Follow-up 834a730 captures original English labels before static translation, checks Korean language switch and original-label search, updates quarantine state without changing selection. Full Windows/Linux candidate checks requested and pending; actual native GUI and engine acceptance still separate. Map viewport editing gestures and unrestricted topology operations remain D01-C+ research; no new editing algorithms or merge.


## D01-2d integrated QA follow-up

834a730 Linux package/startup and quick/frontend/native passed; studio-batch failed at 01d because Settings was closed, not because a translated label assertion failed. 298d977 repairs user-visible menu interaction, exercises both search languages and restores English after the test. Windows/full run 48752079932 pending. Runtime unchanged; Linux previous exact-SHA evidence retained, scripts-only push does not trigger Linux workflow. No actual game validation.


Windows/full rerun 48752079932 on 298d977 passed all five jobs; 01d Korean language-switch/search test passed and all 22 fixture UI cases passed. Windows packaging passed. Real vanilla GUI and game acceptance remain separate; prior Linux package SHA remains 834a730.
