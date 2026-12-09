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

## B1 — experimental base state editor
First review branch connects only direct manpower and local_supplies updates and insertion, with explicit local_supplies removal. Manpower removal is blocked conservatively. Existing legacy fixed-catalog resource/infrastructure edit slots are not exposed. Desktop local vanilla only; manual bundles remain read-only. Reuse the existing state journal and native exporter, compare original and modified source, reject ambiguous or stale edits. ProjectFiles integration, persistence, dynamic catalogs, name/politics/history editing and structural edits remain pending. Whole-mod folder import is deferred; shared foundations remain reusable for later integrated IDE modules. Windows and HOI4 review required before promoting this branch.

## B1.1 — connect game installation
Direct read-only installation reference before expanding the state editor. First Load vanilla prompts for a directory; remember the valid selected path, allow change from startup screen, and store cache/export in OS application-local data. No full-mod import yet. Windows build, native picker and export verification remain required.

## B1.2 — separate inspection and editing
Move the existing two base fields from the narrow inspector into a dedicated state dialog, opened by a sticky selected-state action. Batch Apply, explicit supply removal and Cancel; one undo entry per successful Apply. Future resource, facility, ownership and history sections belong in dedicated editors rather than inline inspector forms.

## B2.1 — resources
Catalog-driven direct state resource quantities are the next bounded authoring operation; add/update/remove, preview, batch undo/redo and native state export. Building editing follows separately because state and province caps and shared construction slots need distinct validation. No engine gameplay simulation or external whole-mod import.

## B2.2 — state buildings and complete coverage goal
Direct scalar state building quantities, dynamic explicit state_max, shared-slot notice, tabbed editor, native state export. Province facilities are next; use province membership/type, declared province_max and relevant aggregate/coastal constraints. Do not treat shared-slot notices as engine simulation. Long term, track every native modifiable data domain with structured editor coverage and a validated raw source fallback, including countries, ideology, characters, national focus, events, decisions, ideas, military, technology, economy, AI, rules, audio, graphics, GUI and localisation. Map first; existing-mod folder import later. Unsupported structured values must be preserved, not hidden from the eventual coverage plan.

## B2.3 — direct province facilities
Selected land province facility tab, simple definition-driven per-province and aggregate caps, coastal validation, direct native state output. Separate network, grouped cap, DLC/special facilities and placement workflows remain pending. Next: state category/name and remaining state attributes; localisation output requires its own native export operation. Continue full modifiable-domain inventory and map-first implementation.

## B3.1 — category and construction factor
Dynamic category selector, declared base slots, direct optional building cap factor, transaction, preview and existing native state export. B3.2 display name requires new localisation output support with unique key policy, language handling, conflict checks, undo and export tests. Do not conflate category, filename, localisation key and visible name. Actual effective slots and impassable topology remain separate operations.

## B3.2 — multilingual state names
First plain state name override workflow for unique standard STATE_<id> keys, ten known game content language codes, installed standard state name files, optional per-language input, session journal and native BOM localisation override export. Editor UI stays EN/KO; no forced translations. Full localisation index, richer formatting, custom/shared keys and all other content domains remain future work. Windows build and game override precedence must be tested. Next B4 state ownership and claims.

## B4.1 — base political state directives
Direct owner, controller, core and claim changes using actual unique country tag definitions; repeated additions edited by spans. Separate dated/conditional effects and removal directives require later history editor. Refresh political fill and country borders on both renderers; native state export and undo remain shared. Next B5 direct victory points and remaining state history; full game validation pending.

## B5.1 — victory points
Selected land province direct undated integer score add/update/remove and independent multilingual VICTORY_POINTS name overrides. Shared native export, map refresh and journal. Preserve other provinces and dated history; fractional/complex values and full localisation coverage deferred. Next B5.2 history editor and remaining state attributes, followed by structural operations. All-domain authoring goal retained.

## B5.2 — dated history
Chronological date list with bounded native date-block script editing, calendar and structural validation, add/update/remove, shared journal/export. Rich structured per-date field controls, semantic effect validation, top-level conditional editor and resolved scenario maps remain separate follow-up work. Next: remaining state attributes and structural transaction foundation before new state/province transfer. Full modifiable-domain coverage remains the objective.

## B5.3 / C0.1 — impassable and transaction foundation
Optional state impassable flag and border projection refresh; shared multi-entity journal and preflight, integrated for current single-state changes. Existing-state-only adapter is intentional until province membership and native file lifecycle validation are implemented. Breadth-first next: C1 existing-state province transfer, C2 new state, C3 split/merge/delete; defer elaborate UX and edge-case semantic coverage while protecting original data and requiring atomic operations. Advanced arbitrary source editing remains backlog. All modifiable domains remain the target.

## C1.1 — existing-state province transfer
Selected land province moves between existing nonempty states with direct VP/facility records, transaction, current membership and native export conservation. Source and target totals remain unchanged. External/conditional references, placements and connectivity require further review; no raster geometry changes. Next C2 new state creation and native file creation lifecycle, then C3 split/merge/delete. Breadth-first approach retained.

## C2.1 — new state creation
Split one selected land province into a newly assigned state ID, initial English name, owner, category and manpower, native new file creation and existing source replacement in a conserved transaction. Undo/redo includes creation lifecycle; transfer tool can extend new state. Next C3 original state merge/deletion and split operations with explicit file removal strategy. Multi-select, automatic allocation, placements and comprehensive external reference validation remain detail backlog. All-domain objective retained.

## C3.1 — split, merge and restricted deletion
Multi-province split with existing lifecycle journal; highest-ID state merge/removal, explicit source-data discard, same-region target, known capital check. Existing-state deletion emits complete native state replacement with descriptor replace_path and consecutive effective IDs. Arbitrary ID deletion and remapping all external references are deferred; do not claim full deletion support. Next D1 province definition/raster editing foundation. UI detail backlog remains deferred.

## D1.1 — province definition properties
Existing land terrain and continent editing with dynamic observed values, mixed-domain undo/redo, map refresh and native definition.csv output. Original ID/RGB/kind/coast and raster unchanged. Next D2 pixel-edit buffer and BMP export with exact geometry regeneration; D3 new province identity and membership, D4 split/merge/delete, then dependent map data. New terrain/continent definitions and water conversions remain backlog. Breadth-first objective retained.

## D2.1 — inland pixel draft
Separate pixel crop editor and brush, sparse validated changes and shared undo, native provinces.bmp output alongside previous domains. Main atlas deliberately remains original geometry until D2.2 exact vector and interface regeneration; connectivity and placements still require review. Next D2.2 geometry integration, then D3 new province identity/membership and D4 split/merge/delete. No claim of full raster editing completion.

## D2.2 — live raster geometry integration
Exact run-rectangle shape/area and interface rebuild for affected provinces, shared journal restores baseline or draft, refresh both renderers and spatial caches. Environment analysis invalidated and reloadable. Still existing inland IDs only; no external dependency or connectivity guarantee. Next D3 new province identity, RGB allocation, membership and export lifecycle, D4 split/merge/delete. Detail polish deferred.

## D3.1 — standalone new province package
Experimental rectangular inland split, source-connectedness check, automatic native ID/RGB allocation, same state/strategic region and inherited terrain/continent, four-file package output. Clean original session only; no live new ID or mixed draft support. D3.2 integrate new province identities, renderer lifecycle and mixed-domain journal/export. Then D4 arbitrary split/merge/deletion; external positions and references remain backlog. Breadth-first approach retained.

## D3.2 — integrated new province lifecycle
One new province per session, native plan, live identity and geometry, state/region membership, unified undo and combined output. Allows state/definition edits, but not simultaneous brush drafts. Next D4 multiple identity operations and merge/deletion; then strategic region authoring. External reference and placement work deferred. Full build/game testing pending.

## D4.1 — restricted original-province merge/delete
Highest native definition land ID, clean-session same-state/region inland adjacent merge, explicit removal, potential-reference blocking, shared lifecycle journal and combined export. Restriction can make the feature unavailable on maps whose highest ID is water or referenced. Next E strategic-region and weather authoring; repeated identity changes, general ID deletion/remapping, comprehensive reference migration and full validation remain D4 backlog.

## E1.1 — existing strategic-region names and naval terrain
Edit canonical multilingual names and existing direct naval terrain; journal and native combined export. E2 region membership (move whole states for land, water separately), E3 region lifecycle, E4 weather periods and E5 remaining naval properties. Full integration and engine validation remain pending.

## E2–E5 — region foundation
Whole-state/water-member transfer, new/split/merge/remove highest-ID region, direct existing weather period field editing, sea naval terrain presence and static modifier block. Unified journal/export, baseline source verification, membership conservation; detailed climate coverage, modifier semantics and arbitrary removal/remapping deferred. Next F transport networks. Full build and engine validation pending.

## F1–F6 — transport foundation
Rail/supply/adjacency records and passage rules add/edit/remove, route creation by selecting map provinces, live committed overlays, original byte verification, graph/reference checks, shared undo and mod export. Original geometry only; advanced routing, map coordinate tools, script semantics and engine testing remain pending. Next G terrain/rivers/heightmap.

## G1–G6 — environment raster foundation
Indexed terrain, height, river and tree BMP paint/restore/sample/rectangle (rivers one-pixel strokes only); native palette-preserving sparse export and shared session journal. Height/river analysis reloadable; terrain/tree separate preview, no automatic province terrain conversion, river flow topology or advanced height sculpting. Next H map objects and placements. Full game validation pending.

## H1–H7 — placement foundation
Existing building model types (including air/rocket/port if present), unit stack and weather marker rows, ambient object vectors and city-group density. Coordinate insertion from selected province; original topology only. Legacy absent files not generated, city raster/mesh and full 3D rendering remain follow-up. Next I country authoring.

- H city raster and clickable local coordinate preview included; no mesh rendering or automatic model placement.

## I1 — country catalog and inspection
Country tags, shared definition paths, ambiguous history detection, lazy local native text browser, and conservative tested direct capital/culture patch primitives. Read-only UI; no country draft, journal or native export yet. Next I2: safe country file transactions and export for bounded fields, then name/color/flag, politics/history and lifecycle. Full modifiable-domain authoring remains the user acceptance goal; see research/07-country-authoring.md. H build and game validation remain pending.

## I2 — existing direct capital authoring
Country browser now edits existing unique resolved direct capital, session journal and capital overlay, integrated native country-history output. No state creation/deletion in the same draft, no changes to shared definitions, no history creation or dated/conditional simulation. Native byte comparison and exact scalar patch validation; actual build/game verification remains pending. Next I3 country color (per-tag central entries), culture with shared-definition safeguards, multilingual names and common source-file transaction expansion. Persistence remains required before complete mod production.

## I3a — existing central country colors
Independent per-tag map/UI integer RGB editing in central colors.txt, combined source draft, journal, political map preview, native reconstruction/validation and export. Shared country definitions untouched. HSV/missing/individual definition colors, names, culture, flag and lifecycle remain pending; next I3b localisation and culture. Full build and game validation pending.

## I3b-1 — existing plain country names
Native language/key selector, base name/definite/adjective and existing tag-prefixed localisation keys in named country files, session journal, map label refresh and generated localisation/replace output. Ambiguous/dynamic values rejected; native current-value and duplicate candidate-source check. Arbitrary file names and engine precedence remain pending. Next I3b-2 shared-safe graphical culture editing, then flags. Full build and game validation pending.

## I3b-2 — existing graphical culture fields
Observed original 3D/2D graphical culture identifiers, separate selectors, unique individual definition requirement, session journal and native scalar reconstruction/export. Shared definition cloning/retargeting, missing fields, nested definition paths, culture assets and game validation remain pending. Next I4 flags and graphical asset management.

## I4a — existing three-size flag sets
On-demand existing base/tag-prefixed variant inventory, raw/RLE TGA previews, PNG/JPEG/TGA replacement, three-size uncompressed 32-bit TGA conversion, session journal, native original-byte validation and combined export. Standard sizes and complete existing sets only; new/absent flags, cosmetic-tag mapping, custom dimensions and other graphics await lifecycle/asset work. Next I5 country territory/core/claim authoring and later full asset support. Full Windows and engine verification pending.

## I5 — country territory batch editing
Map inspector selection basket and country-level state list/search/filter, direct owner/controller and selected-country core/claim edits, preflight all selected states, one session journal transaction, existing state source native export and map refresh. Declared capital displacement warning; dated/conditional ownership, subjects/factions, map lasso and comprehensive political validation remain pending. Next I6 political/ideology and government authoring. Full build/game testing pending.

## I6a — initial politics scalar fields
Observed ideology groups, existing ruling party/election enable and frequency/stability/war support fields; session journal and combined capital/politics native history export. Existing direct fields only. Next I6b popularity allocation and party names/election dates, then I7 country history. No full Windows/game verification yet.

## I6b — popularity, election dates and party names
Edit existing unique direct popularity allocations with exact 100% total, four fractional digits and unchanged existing ideology keys; last election date validation, existing plain party localisation keys from parties/party_names sources. Reuse politics journal and capital/history export, independent native reconstruction. New/missing ideology allocations, scripted party effects and new localisation remain pending. Next I7 national history and initial settings; full Windows/game validation pending.

## I7a — initial country history numeric effects
Existing direct research slots, convoys, set/add political power, manpower delta and three military experience deltas. Reuse politics draft/journal and combined native country history export, with separate initial-history field group. Conservative bounds; no engine-value simulation, no missing/repeated/scripted effects. Next I7b technology and idea references, I7c OOB/characters and I7d dated country history. Full Windows/game verification pending.

## I7b — initial technology/idea grants
Unique native flat technology and idea definitions, per-category IDs, existing direct grant block add/remove, safe spans, session journal, combined country history output. Law replacement semantics, prerequisite validation, repeated/conditional grants and new blocks remain pending. Next I7c OOB and character references, I7d dated history; full build and engine verification pending.

## I7c — initial OOB and character references
Existing direct OOB scalar replacement against unique flat unit filenames; direct character recruitment add/remove against unique character definitions. Existing session journal and composed native history output. New recruitment appends to EOF; no branch/type validation, automatic transfer, conditional editing or unit/character creation. Next I7d dated country history, then I8 country lifecycle. Full Windows/game testing pending.

## I7d — dated country history values
Existing unique direct day blocks and date-specific political/initial numeric values, canonical dates, exact span preservation, existing session journal and combined export. No new date blocks, hour dates, arbitrary effects or dated reference CRUD yet. Next I8 country creation and duplication, starting with native tag/definition/history/localisation lifecycle. Full Windows/game verification pending.

## I8a — standalone country creation
New tag, country definition, initial history, English name/adjective, six placeholder flag files, one existing state transfer/core and native descriptors; explicit template cultures and ruling ideology. Clean original session, no atlas insertion or session undo. Reject known collisions and declared capital displacement. I8b: live country lifecycle/undo, multiple states and editable initial setup; I8c: dependency-aware duplication and shared definitions. Full native build/game validation pending.

## I8b — staged country creation and combined export
One country/one transferred state in a clean source session; native preparation, exact text plan, country/state/color/capital projections, shared journal and read-only new-country browser entry. Combined export revalidates plan and state, writes all generated files without duplicate state output. New country and transferred state are deliberately restricted pending broader lifecycle support. Next I8c editable new-country identity, settings, multiple states and safe duplication; I9 tag change/deletion requires comprehensive dependency handling. Full frontend/native/Windows/game validation pending.

## I8c-1 — multi-state new-country reconfiguration
One staged new country, up to 100 original states including its capital, existing basket or explicit IDs. Configure identity (except tag), capital, ruling ideology, color and six initial settings; reconfigure through the native plan and one journal replacement, restore removed territory. Exact native revalidation and combined export. Existing new-country state locks, placeholder flags and single creation remain; next dependency-aware duplication, then comprehensive tag lifecycle and integrated verification. Full Windows/game validation pending.

## I8c-2a — selective country template inheritance
Copy supported undated scalar settings and optionally unique validated direct initial technologies into the existing new-country plan. Explicit copied/skipped report and exclusion of unsafe template-owned references. This is a bounded clone foundation, not a complete country duplication or dependency-graph solution. Next: dependency inventory and safe handling of remaining references (ideas, laws, flags, characters, OOB, focus/event/scripted relationships) before full tag lifecycle. Full build/game verification pending.

## I8c-2b — lexical country reference audit
Local bounded scan of original source text and file paths; distinguish exact tokens, quoted tokens, identifier components and path candidates with location and scope/limit diagnostics. No semantic graph, draft/source-layer merge, or rename/delete authorization. Next: structured reference resolution, explicit safe clone policies for remaining assets, and validated tag lifecycle; full build/game validation pending.

## I8c-2c — flag and selected idea inheritance
Select original complete TGA variant, pin all three source byte arrays, validate dimensions and raw/RLE payload at native preparation and export, write new base/ruling-ideology flags independently. Select original direct idea/law grants; native confirms membership and unique definitions, not semantic suitability. No independent idea-definition copy. Next: explicit character and OOB dependency-safe duplication and tag lifecycle; full integration/game verification remains pending.

## I8c-2d-1 — independent simple character definition cloning
Explicit selected original direct recruits, unique new IDs, allowlisted leader/commander definition copying, native independent character file and new recruitment effects. Existing name/portrait/trait/ideology references remain shared. Reject unsupported roles/effects; no complete semantic graph or deep asset copy. Next: independent OOB clone with explicit division templates, location mapping, unit and character reference checks; then broader tag lifecycle. Full build/game validation pending.

## I8c-2d-2 — independent land OOB reconstruction
Explicit source filename selection; supported division templates independently regenerated, optional all-division relocation to one validated land province in transferred territory, new native OOB file and history reference. Original naming groups removed; no equipment/air/naval/commander deep clone or automatic DLC selection. Next: bounded country tag lifecycle planning and integrated build/engine verification. Native/UI execution pending.

## I9a-1 — draft tag rename and impact audit
Rename a staged generated country by regenerating native files and replacing its atlas projections in the journal. Existing countries receive read-only old/new tag impact analysis with collision candidates and limits. Not an existing-country rename implementation. Next: complete build verification, staged deletion, and conservative original-country tag lifecycle with explicit rewrite/replace-path policy and dependency resolution.

## I9a-2 — bounded original-country rename
Native preview and separate package export, with SHA256 revalidation, complete country-history replacement, registration/state/color/localisation/flag migration, and supported typed country references. Block unresolved lexical candidates, conflicts and incomplete source audits. Existing atlas/session stays unchanged. Next: explicit resolution of retained non-country identifiers and safe reference migrations, then deletion planning and integrated lifecycle support. Full CI and actual HOI4 load verification required; no claim of unrestricted original-country rename.

## I9a-3 — explicit retention of compound script identifiers
Canonicalize the source root before Windows containment checks. Offer native post-patch candidate review in allowlisted event, focus, decision, idea, character and scripted trigger/effect TXT folders. Keep only explicitly selected unquoted compound identifiers; pin each decision to source bytes, path, token and both tags, rebuild preview and verify export digest and selections. Other unresolved candidates and source audit failures remain blockers. This is not a semantic graph or an unrestricted rename. Next: staged-country deletion and restricted original-country deletion/territory reference migration, then character/politics authoring. Prioritize breadth of working editors; unified package assembly deferred. CI and actual game load still pending for the new changes.

## I9b-1 — staged country deletion
Explicit remove action for the generated session country; restore original territory and remove the generated identity in one journal operation, preserve unrelated edits, undo/redo supported. Original-country deletion and already-exported package removal are not supported. Next: conservative original-country deletion planning with explicit successor territory and dependency blockers, then further authoring modules. Full GUI/game verification pending.

## R08 — research-first country authoring redesign (2026-12-04)
See [country authoring system research](research/08-country-authoring-system.md). User prioritizes evidence and analysis before implementation. Original-country hard deletion is deferred. Proposed next bounded stages: I10-1a normal/dynamic identity catalog and validated numeric ordinary tags; I10-1b independent blank country and optional template; I10-2 capital/initial territory/core decoupling; I10-3 multiple staged countries; I10-4 initial history and multilingual content; I10-5 typed cross-domain reference plan. Then J character research. Do not remove restrictions before validation and integration are ready. Last runtime CI (0064d55, run 47271259539) frontend/native/Windows package all passed; GUI and HOI4 engine testing still pending.

## I10-1a — ordinary TAG policy and registration classification
Evidence in R08 follow-up. Numeric ordinary new identities now supported under conservative letter-leading policy; D00–D99 reserved, explicit dynamic/unresolved source entries read-only in browser. Existing bounded native create/rename validation retained. Tests authored, CI pending. Next I10-1b research independent culture catalogs and optional template, then implement blank country. No engine compatibility claim.

## I10-1b — independent country creation
R08 culture evidence; separate independent creation with two observed graphical culture fields, no template grants/assets, native revalidation; template mode retained. Mandatory initial territory and single staged country remain. Tests authored, CI pending. Next I10-2 research and decouple capital, ownership and core semantics. No engine compatibility claim.

### I10-2 priority clarification — dormant and civil-war countries
User explicitly identifies mid-game civil-war factions as core modding functionality. R08 extension confirms ordinary pre-registered tags with separate histories and capitals under other owners, and scripted transfer/OOB/war/effects examples. Prioritize country registration without initial territory; later multi-country drafts and linked event/effect/decision/on_action activation authoring. Distinguish releasable, predefined scripted and engine dynamic/cosmetic mechanisms. Do not claim runtime activation or implement a simulation from static observations.

## R09 — TFR multi-country civil-war research
See [TFR American civil war analysis](research/09-tfr-american-civil-war.md). One sampled outbreak block transfers states under 69 distinct candidate country scopes; all have registration/history filenames, 66 distinct OOB references have files. 227 distinct literal states, 50 appear under multiple tags. Prioritize dormant identity and multi-country staging, then reusable ordered/conditional scope-aware script and event authoring, then civil-war scenario workspace. No automatic flattening of ordered or conditional transfers; no claim of runtime execution. I10-2 and I10-3 remain next implementation priorities.

## I10-2a — dormant ordinary country registration
Add explicit no-initial-territory creation/reconfiguration mode, retaining a valid declared existing owned capital but producing no state overrides or cores. Native validates pinned capital source, unique state ID and owner, and rejects conflicting transfer/OOB inputs. Existing territorial creation behavior retained. Independent core/claim authoring and fully optional capital are deferred to a separate validated slice; multi-country staging remains next foundation. Frontend and Rust tests authored; CI and game validation pending.

## I10-2b — independent initial core and claim edits
Explicit core and claim ID lists, optional automatic cores for transferred states, independent political state sources for dormant and starting countries. Preserve ownership/controller on non-transfer edits; retain capital transfer safeguard and exact native source/export validation. State reservations cover all touched states and undo/reconfigure restores the original versions. Existing declared capital required; one staged identity remains. CI and game validation pending. Next I10-3 multi-country staging.

## I10-3a — multiple independent country drafts
Session map with stable numeric journal slots; explicit draft selection for rename/reconfigure/remove; native batch output validates tags, paths, state edits and transfers against other declared capitals. Up to 100 drafts (editor bound), 70-identity synthetic fixture. Overlapping state files are conservatively blocked even for different core/claim tags until shared-state composition is implemented. Creation requires no unrelated edits; original rename remains unchanged-session only. GUI/game and runtime scale benchmarking pending. Next: shared-state composition and basic initial history expansion.

## R10 / I10-3b — shared state political edits
See [R10](research/10-shared-state-country-authoring.md). Compose disjoint tag-specific core/claim additions on one original state file; allow one ownership transfer, protect other declared capitals. Native revalidates individual plans and composed output. Recompute projected states on journal changes. CI pending; actual game and GUI verification still required. Next I10-4 initial history and language expansion.

## R11 / I10-4a — initial politics for newly created countries
See [R11](research/11-country-initial-politics.md). Add explicit custom-group popularity distribution, exact 100% validation, optional last election date, observed ideology ID list and supported template copy. Old default remains. Native export independently validates source catalog and date. Existing political history editor unchanged. CI pending; direct grants and multilingual creation follow.

## I10-5a — shared effective identity registry (promoted)
Introduce domain-namespaced source/draft identities and exact resolution; connect active country drafts to state owner/controller/core/claim selectors and territory editing on unreserved states. Prevent draft deletion/rename while direct state references survive; native export validates newly introduced direct political references against source registrations or validated country plans. This is a bounded country adapter, not a complete source overlay, dependency graph, or live event bus. New state/province lifecycle and reserved-state restrictions remain. Next: ideology definition authoring and effective ideology catalog/native validation; then direct grants and other domains. CI pending.

## R12 / I10-5b — independent ideology creation and registration
See [R12](research/12-ideology-authoring.md). Added separate ideology browser, group and one type, color and English localisation, journal, registry, native combined export and new country ruling/popularity reference support. Original group editing, additional types, icons, rules and original-country politics integration remain pending. CI and game verification pending.

## I10-5c — multiple draft ideology types
R12 extended with pinned reference multiplicity observations. Ordered independent type rows, per-type English name/description, shared registry and native serializer; minimum one type, editor bounds 256/group and 2000 total. Original groups remain read-only. Full CI, GUI and engine verification pending.

## I10-5d1 — existing-country ruling ideology integration
R12/R11 rechecked pinned histories. Existing direct and dated ruling_party edits consume active draft group IDs; native revalidates with the same draft generation, and ideology removal checks staged politics references. Existing popularity keys remain unchanged; new key allocation and original ideology definition editing follow separately. CI and engine verification pending.

## I10-5d2 — additive popularity allocations
R12 updated: append selected known group keys to existing flat direct/dated popularity blocks, preserve original key order and source spans; exact 100% validation in both layers, no automatic redistribution, original key deletion or missing block creation. Browser adds zero-valued rows explicitly; journal can undo additions. Tests expanded; CI, GUI and engine checks pending.

## I10-5d3a — original ideology RGB
R12: bounded original group/type direct RGB editing, exact numeric spans, journal and native same-path file output with stale checks; no insertion of absent colors or editing IDs/other fields. Original localisation, rules, subtype creation and engine validation pending.

## I10-5d3b — original ideology localisation
R12: unique existing group/type name/noun/description plain keys in standard ideology-named language files; original source and generated key collision validation, native replacement localisation, shared journal. No new keys, formatted/long descriptions or full precedence. Previous color CI regex corrected; full verification pending.

## I10-5d3c — original group type extensions
R12: append independently authored subtype records to unique existing types blocks, registry and journal, same-path composition with color changes and English localisation. No existing subtype removal, absent block creation or arbitrary script migration. CI/engine verification pending.

## I10-5e1 — ideology group rules
R12: 11 observed/documented group yes/no rules, optional explicit fields for new drafts, existing direct scalar edits only, shared journal and same-path native composition with original RGB/subtype changes. Unknown keys and omitted rules preserved; no runtime semantics claimed. Tests and engine validation pending.

## I10-5e2 — ideology group numeric modifiers
R12: 14 direct numeric keys, optional new-group values and original direct scalar replacements, raw engine units, shared journal and composed native export. Signed decimals up to 6 fractional digits and absolute 10000 (editor policy). Nested, missing and unknown keys preserved; faction/AI/hidden modifiers and engine verification pending.

## I10-5e3a — custom ideology icon import
R12: new draft group/type icons including subtype extensions, local PNG/JPEG/TGA import with aspect-preserving transparent 64x64 TGA output, generated spriteTypes GFX, full payload/target/path and conservative source sprite collision checks. Shared journal and reference guards. Existing sprite replacement, national variants, DDS and game rendering pending.

## I10-5e3b — existing ideology sprite replacement
R12 updated reference snapshot; unique original plain spriteType retargeting via source digest, exact texture span and separate new texture, no duplicate sprite registration or shared texture overwrite. Native lazy catalog and combined draft journal. Original image decoding, animated/complex sprites, country variants and engine display remain pending.

## I10-5e3c — national ideology icons
Country selector (effective original/draft tags), separate scoped group/type targets, native tag/definition and ideology validation, shared TGA/GFX output and journal, draft removal reference guards. Existing national sprite replacement, dynamic/cosmetic identities and engine validation pending.

## I10-5e4a — direct AI/diplomacy attributes
Nine observed scalar fields, optional new-group settings and existing direct replacements; yes/no flags and nonnegative tension coefficients, journal and native composition. No inferred AI exclusivity/defaults. Dynamic faction name localisation and country AI strategy modules separate. Engine verification pending.

## I10-5e4b — dynamic faction name pools
New-group names and append-only original quoted-key pools, English localisation generation, source/hash-equivalent baseline and collision checks, shared journal and draft deletion guard. Existing names remain unchanged; existing references displayed as keys. Engine selection, multilingual names, original reorder/removal and active factions deferred.

## I10-6a — character catalog and identity registry
See [R13 character authoring](research/13-character-authoring.md). Read-only source and country-draft character definitions, role multiplicity, portrait/name references, unknown fields and direct initial recruitment references; filter/pagination, duplicate identity and partial-source diagnostics. Add leader-trait source inventory roots. Next I10-6b independent character drafts with native export and effective recruitment catalog. Trait authoring and full role/conditional editors separate.

## I10-6b — independent named character drafts
Create/remove and rename draft display names, reserved generated English keys, source/draft registry integration, journal, native character/history/localisation collision checks and separate native files. Existing names and role/recruitment editing deferred. Next I10-6c leader role and subtype linkage. No automatic country ownership; initial recruitment separate.

## I10-6c — independent country leader roles
New character multiple country leader roles with distinct effective parent ideology groups, optional calendar expiry, original/custom subtype catalog and deletion guards, frontend/native validation, role script preview. No legacy ID or implicit dates. Existing character roles, traits, portraits and actual country recruitment separate.

## I10-6d — independent military commander roles
One optional corps commander, field marshal or navy leader per independent character; branch-specific five integer attributes (1–10 editor policy), coexistence with political leader roles, journal and native validation/export. No automatic skill-budget formula, legacy ID, visibility, traits, recruitment or original commander edits yet.

## I10-6e — independent advisor roles
Six vanilla slots, repeated distinct slots per independent character, original country leader trait catalog, required army/navy/air ledger for theorist/high command, optional cost and dismissal, deterministic idea tokens and English name localisation, collision guards and shared native export. Custom slots need idea_tags reference collection; arbitrary conditions/effects/AI, existing characters, recruitment and game validation remain separate.

## I10-6f1 — independent country leader/advisor trait drafts
Twelve observed direct numeric modifiers, random=no, independent name/description localisation and native files, effective source/draft trait catalog, leader/advisor role assignment and deletion guards. Unit leader traits and full modifier discovery, existing trait edits and engine checks deferred.

## I10-6i — initial and runtime character recruitment (bounded)
I10-6i1–3 connect independent characters to existing/generated ordinary and dormant country histories with initial effect ordering, journal and native baseline/identity guards. I10-6i4–5 add triggered-only nationality transfer events, event-recipient scope for already-created dynamic countries, and a simple single-character civil-war breakaway event. I10-6i6 adds synthetic cross-domain export regression tests. See R13. Full event authoring, multi-side/dynamic country creation, original character editing, event chains and actual engine/Windows GUI verification are not complete. Do not treat I10-6i as fully verified while CI or engine tests remain pending.

## I10-6j — cross-domain character integration audit
Add combined role/trait, recruitment and runtime fixture to TS/native tests; reject case-variant duplicate initial recruits, verify exact runtime origin reference count and expose runtime event script preview. Checked native country/character scope forms against HOI4DOC and Effect/Scopes wiki. Synthetic fixtures and CI are not actual game load/play verification. Existing original editing, portrait authoring, custom advisor slots, scientist roles, general event graph and multi-faction civil war remain separate feature work.

## I10-6k4b1 — advisor category/slot planning
R13 follow-up: pure source-span draft planner, new category or bounded extension, explicit ledger policy, complete source slot/category collision checks, effective advisor catalog and synthetic tests. Next I10-6k4b2: journal, UI and independent native replay/export; localisation/GFX/GUI layout remain separate. Not user-accessible yet.

## I10-6k4b2 — integrated advisor category draft
One active draft per session: new category or extension, slot ID/capacity, preview, apply/remove/undo/redo, effective character role selection and native source-span replay with baseline and collision validation. Source-only modification; no localisation/GUI layout generation or game verification. Next scientist role research and authoring.

## I10-6k5 — scientist role
Independent characters support optional scientist role, multiple source-defined specialization skill overrides and original scientist trait references, UI, journal and native export. Existing edits, trait creation, special projects/facilities, conditional availability and game verification separate. See R13.

## I10-6k6a — original character trait editing
Unique direct existing plain traits lists for country leader/advisor/military/scientist; original-only trait resolution, branch guard, journal/native exact replay. Commented or repeated/structured lists and new-role insertion/removal remain separate. No engine verification.

## I10-6k6b1 — original roles
Repeated leader/advisor trait lists by stable native identity, bounded military/scientist role insertion and simple removal. Explicit conflict guard, native source replay. Next: original country leader/advisor role creation/removal with token/dependency checks and richer role editing. No external effect or engine verification.

## I10-6k6b2 — original political roles
Absent leader/advisor insertion, simple unique removal, original subtype/slot resolution, explicit ledger, generated advisor token and English localisation, bounded lexical token dependency checks. Repeated role lifecycle and full script reference semantics pending. Next I10-6k7 role visibility/availability conditions.

## I10-6k7a — advisor conditions
Independent advisor allowed, visible, available and constant AI factor authoring with bounded flag conditions, journal and native validation. Next: structured trigger references and on_add/on_remove effects, other role visibility, original-role edits. Game validation pending.

## I10-6k7b — advisor effects
Independent advisor OR groups (2–8 leaves), ordered hire/dismiss flag effects, explicit owner scope for country effects. Next: other character role visibility and referenced trigger catalogs. No runtime/game verification.

## I10-6k7c — character visibility and focus links
Independent military/scientist visibility, advisor and role focus completion checks, source focus catalog and native verification. Original-role condition edits and focus authoring remain separate. Next I10-6L audit.

## I10-6L — integration and local acceptance gate
Unified character snapshot cloning, source/draft identity refresh and optional catalog failure handling. Extended cross-domain native fixture to scientist, focus links and scoped advisor effects; source preservation and ambiguous focus rejection. Run Windows app against installed vanilla, exercise journal, export to separate mod, then launcher/game logs before continuing to I10-7. Original conditional editing, repeated-role lifecycle, scientist trait/specialization creation, arbitrary scripted dependencies and game simulation remain backlog.

## UI-1a — shell and editor tab foundation (before I10-7)
Grouped global menu, domain navigation, contextual map toolbar, common tab panels, country/character/ideology functional partitions. UI-1b: full workspace tabs and docked editor migration; UI-2 onward: shared fields and all remaining domain internals, Korean localisation and Windows acceptance. No authoring or game semantics changed.

## UI-1b — docked workspaces
Map + six domain tabs, inactive UI state retention, explicit stale reload after shared changes and guarded mutation paths. One per domain; independent entity tabs and finer shared field/layout controls remain UI-2 onward. Previous CI failures repaired, latest CI pending.

## UI-2a — reusable controls and functional trait tabs
Shared two-pane entity editors, presentation-only search, common action rows, trait/advisor functional sections and inactive loading correction. Next UI-2b: richer typed reference selection and consistent field states; then UI-3 map tools. No native semantics changed.

## UI-2b — reference and feedback components
Multi-select chips, paginated filtered reference results, first invalid field reveal and explicit error styling. Next UI-3 map editing UX; actual WebView2 interaction remains to be tested.

## UI-3a — map workspace organization
Grouped layers, inspector domain sections, state/province action split and validation reveal. Next UI-3b: map edit flows and contextual controls refinement, then country editor. Latest CI and real map smoke test pending.

## UI-3b — contextual operation refinement
Structured transport records, preview/validation, searchable target/member/record controls and map modal feedback. Next UI-4 country editor substructure. Full interactive map geometry and native game execution still require local checks.

## UI-4a — country authoring
Separate identity/capital/localisation/color/flag properties; functional country creation sections; categorized initial references and paginated territory. Next UI-4b: refine country lifecycle, politics and draft/selection usability before ideology UI. Actual GUI acceptance remains pending.

## UI-4b — country review and lifecycle UX
Registration/draft filtering, creation review, popularity total and audit/rename separation. Next UI-5 ideology editor. Native creation and rename semantics unchanged; local review is not full native/game verification.

## UI-5a — ideology editor
Group origin filter, group/subtype navigation, original/session comparisons and contextual icon selection. Next UI-6 character editor, then UI-7 trait/advisor and UI-8 acceptance. No change to native authoring coverage.

## UI-6a — character workspace
Origin/recruitment filters, source field grouping, role cards and direct recruitment overview. Next UI-6b: role/condition and portrait form usability; UI-7 trait/advisor, UI-8 visual acceptance.

## UI-6b — character role authoring UX
Bounded condition/effect builders, focus selector, script previews and category-based portrait editing. Next UI-7 trait/advisor workspaces, then UI-8 acceptance. No native semantics expansion.

## UI-7 — trait and advisor presentation
Source/draft browsing, parent references and advisor slot/capacity tools. Next UI-8 audit consistency, localisation, CI and actual GUI acceptance. Original traits remain read-only; advisor category draft limit unchanged.

## UI-8a — audit and acceptance gate
Corrected build regression, shared validation, language chrome, trait filtering and close behavior. Added browser smoke and manual GUI checklist. UI-8b: inspect new CI, repair any failures and execute/review actual Windows GUI acceptance before returning to I10-7. No claim of completed real-game validation.

## UI-8b — state retention and acceptance
Catalog presentation-only filtering across domains, collapsed-details validation and busy navigation protection. UI-8a frontend including Chromium passed. Await latest CI results before accepting; manual Windows/HOI4 acceptance remains required. Do not mark UI-8 fully accepted yet.

## Audit recovery and integrated entity editors (active)
- R1–R4: repair parser/catalog failures, explicit completeness and diagnostics, safe edit eligibility, real vanilla regression fixtures and localisation. R5–R6: persistent projects and transactional output safety. R7: low-text entity-centric UI; R8–R10: technical cleanup, performance and real game acceptance. R11–R12: remaining domain coverage and final audit. This supersedes the prior UI-only acceptance ordering.
- R7 asset foundation: shared local source/draft asset resolver, provenance, lazy thumbnails, native DDS/TGA/PNG capability validation, GFX sprite/variant resolution and transactional asset editing. Apply to every existing and future image-bearing domain; show data, localisation and images together, including focus tree nodes and portraits. Verify replacement, cancel, undo/redo, reopen and package output; no automatic overwrite of original assets or silent fallback.

## R5 — checkpoint implementation audit (2026-12-06)
Implemented local immutable checksummed snapshots and bounded exact replay for map, country, ideology, character and trait/advisor domains, with grouped journal recovery and native preflight. R5c8 CI run 47651204381 succeeded (frontend, native, Windows package). R5c9 adds automatic checkpoint preview, compact nonempty domain summary, one-use restore authorization and stale response regression. This is implementation closure for the bounded scope, not full project persistence or engine acceptance: mixed topology/identity sequences, unimplemented authoring domains, project source-layer loading and installed-game round trips remain open. Next R6 transactional export/deployment audit; preserve R7 unified image/data workspace priority and subsequent new authoring domains.

## R6a–b — transactional package publishing
Shared file-plan validation, staged output, SHA-256 inventory/readback, session map fingerprint recheck and final package publication across all four native export routes. Next R6c–d package review/verification and deployment UX. No auto-install or overwrite of vanilla; Windows/HOI4 acceptance remains separate.

## R6c–d — export review and verification
Read-only package browser and manifest revalidation, concise export summary and manual deployment pair. Bounded R6 implementation; pending CI/installed-game acceptance. Next R7 unified data/image asset resolver and entity workspace integration.

## R7a–b — shared asset foundation
Scoped local image and GFX discovery/read, conservative source/draft sprite resolver, lazy bounded PNG/TGA/BC1–3 preview browser. Next R7c–d integrate actual entity flags and portraits with fields, then ideology/traits and transactional replacement. No unsupported sprite fallback or engine-compatibility claim.

## R7c–d — integrated country and character image views
Persistent country flag context, native generated/cloned flag preview parity, current portrait slot viewer and original/draft comparison in character editing. Existing edit transactions retained. Next ideology/trait image integration and shared replacement lifecycle. Actual installed-game verification pending.

## R7e–f — icon integration and common import
Ideology group/type and unit trait original/draft previews, evidence-backed country trait draft sprite frame preview, shared validated local image import into domain-native TGA candidates. Preserve existing transaction, checkpoint and export contracts. Next R7g regression and UI review, unresolved format/catalog issues. No full arbitrary image editing claim.

## R7g / R8a — image regression and shared decoder
Original country trait frame metadata, JPEG preview, cached source indexes, shared decode lifetime and Chromium pixel/selection regression. Bounded R7 implementation closure subject to CI and real GUI acceptance. R8 begins with decoder consolidation; next R8b–c audit workspace/session decomposition and resource ownership. R11 remaining authoring domains still required.

## R8b–c — Linux runtime verification prerequisite
Desktop remains priority; web deferred. R8b adds independent experimental Linux AppImage build and artifact. R8c is actual runtime verification using the downloaded package and permitted local fixture data. Existing workspace/session refactor moves to R8d–e; R9–R12 remain planned. Linux build success is not GUI/game acceptance.

## R8c-A1 — DDS preview compatibility
Bounded legacy RGB and selected DX10 decoding, top-mip support, existing BC1/2/3 and synthetic regression tests. CI/vanilla replay pending. Next R8c-A2: audit local actual DDS masks, pitch and dimensions, validate previews against independent decoder and fix evidenced exceptions. Then R8c-B/C variant discovery and entity reference graph, D/E explicit crop/resize and safe GFX binding, F/G transactional round-trip and GUI regression. No name-suffix-only grouping, DDS encoder or mip generation claimed.

## R8c-A2 — actual local image audit
A1 CI and Linux build passed. Local replay of exact decoder: 18,220/18,229 DDS decoded across supplied interface/leader directories; all 1,142 leader DDS decoded. Nine intentional limits/unsupported cases remain (eight oversized, one RXGB). Representative pixel comparisons recorded in HISTORY. New native GUI/Windows/game verification and missing DLC/other assets not covered. Read-only local regression command added; next R8c-B variant metadata discovery, with no filename-only identity inference. Large sprite sheets require bounded frame-specific decoding, not an unbounded global limit increase.

## R8c-B1 / C1 — explicit variant foundation
Add header metadata, exact flag directory/stem sets, and selected-entity explicit role/slot reference graph; shared-source indicator and actual dimensions in existing image previews. Bounded read-only model, not a global dependency graph or write API. Next B2/C2: wire flag groups to country UI and broaden reference evidence/diagnostics across supported domains; then crop/resize and coordinated GFX/asset changes. CI and actual GUI verification required.

## R8c-B2 / C2 — bounded variant browser and slot diagnostics
Country flags show known three-size variants, including incomplete sets as read-only; native complete set checks gate mutation. Entity preview shows compact reference diagnostics and partial inventory status. Existing draft TGA display corrected. B1/C1 CI passed; new CI and actual GUI acceptance pending. Next R8c-D crop/resize tools; full cross-entity dependency tracking and new asset creation remain separate.

## R8c-D1/D2 — explicit crop and resize preparation
Shared contain/cover/stretch and alignment policy, combined pixel limit, selected-role portrait pair generation, and flag triple fit selection. Existing independent slots, apply/journal/export validators remain authoritative; no DDS encoder or generic image editing. New CI and actual GUI acceptance pending. Next D3 review/fix interactive preparation and per-size crop flexibility, then R8c-E safe GFX reference management.

## R8c-D3 / E1 — per-size crop and GFX planning foundation
Independent portrait size policies, individual crop controls and failed-pair guard. Pure bounded literal GFX planner with collision and stale checks; no new export path yet. Next E2 integrate explicit source evidence and native validation with UI/transaction before enabling writes, then F persistence/export and G GUI. CI pending.

## R8c-E2 / F1 — domain-limited native icon preflight
Existing ideology icon UI now awaits read-only native output preparation before journaling; existing checkpoint/export checks retained, image binding/byte integrity tests added. No generic GFX write permission or checkpoint schema expansion. Next E3/F2 broaden validated asset operations and add real UI/round-trip tests before enabling arbitrary sprite edits. CI pending.

## R8c-E3a / F2a — bounded batch and GFX preview
Read-only generic creation preview against existing textures; ideology icon batch staging through one existing native preflight/journal entry. Fix signed-zero crop CI failure. Generic GFX writes and cross-domain batches remain deferred; next verify latest CI and GUI queue behavior before broader writes.

## R8c-E3b / F2b — bounded standalone GFX publication and portrait queue
Existing-texture new sprite standalone mod export with native revalidation; existing character portrait slot batches use existing journal and checkpoint format. Generic replacement, mixed-session GFX drafts and cross-entity batches remain deferred. Next F3/G CI and real GUI round-trip, then extend only validated boundaries.

## R8c-E3c1 / F3a — standalone GFX reference replacement and image fixtures
Bounded replacement mode with independent native rederivation, stale source checks and manifest publication. Add portrait checkpoint and image package integrity regression tests. Mixed-session GFX schema/export remains deferred; next verify latest CI, complete integrated persistence design and actual GUI replay.

## R8c-E3c2 / F3b — project GFX integration (bounded)
One optional generic GFX edit integrated into journal, legacy-compatible checkpoint and combined native export, with exact source/texture revalidation and collision rejection. New tests pending CI; next verify native composite and real GUI save/restore/export. Multiple generic edits and same-file merging remain deferred.

## R8c-E3c3 / F3c — multiple GFX drafts
Up to 16 generic draft records, 24 MiB scripts, exact identity upsert/removal, full batch native validation, source-span merge within generic GFX domain and deterministic generated file. Existing legacy checkpoint compatibility. Cross-domain merging and actual GUI/engine remain unverified; PR must pass CI before develop merge.

## R8c-G1a/G2a — vanilla source audit
162 supplied GFX files audited; one unclosed root blocked global planning. Skip unrelated malformed files only if target name absent, report partial shared-reference evidence, reject malformed target candidates. Native and frontend synthetic fixtures added; latest actual GUI still pending.

## Feature-first country filtering
User-approved feature -> country -> records pattern. Start with character direct-recruitment selector and localized tag search; extend to each supported feature with real reference semantics. Shared/global data remains accessible. Country-first workspace is not the target.

National focus workspace initial read-only country filter based on explicit positive tag selection evidence. Shared/joint/complex roots retained. Full trigger semantics, graphical layout, localisation/assets and authoring remain follow-ups.

Vanilla audit identified under-attribution when positive selection modifiers include DLC requirements. Include explicit same-scope positive tag/original_tag evidence while preserving unresolved/complex status. No trigger evaluation.

## Flag matrix initial slice
Country selection -> Flags view -> registered ideology and exact variant rows, all three size columns. Bounded lazy preview and existing validated edit controls. Dedicated top-level flag workspace, explicit cosmetic reference mapping and missing-file creation remain follow-ups.

Standalone Flags workspace now shares the country flag panel and session drafts; country search precedes variant matrix. New-country flags and missing-file creation remain separate work. GUI and CI acceptance pending.

Linux GUI audit confirmed standalone flag matrix and GER row selection. Compact scrollable matrix and direct editor focus added after observation; exact updated build needs retest. Missing slots remain explicitly missing.

## R09 — complete national focus authoring
Follow [comparative source audit](research/09-focus-system-comparative-audit.md). Implement parser/effective-source inventory, full graph semantics and scale, conditional layout/graphics, tree/shared/joint/continuous authoring, cross-domain references and transactional export in grouped increments. Keep quick CI only until feature batch ready; distinguish source recovery from valid authoring and engine semantics.
