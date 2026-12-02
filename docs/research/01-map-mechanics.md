# HOI4 map mechanics — research 01
Research date: 2026-12-02. Scope: the supplied local vanilla resource archive (exact game build and DLC configuration not supplied), public modding documentation and static inspection. No game engine execution. This is an engineering research record, not a guarantee of engine compatibility.

## Evidence and methodology
Read the supplied ZIP without extracting or changing the source. Decode the province BMP, map RGB to definition IDs, parse ordered Clausewitz key/value blocks retaining repeated keys, index memberships and scan horizontal/vertical pixel neighbors. Inspect actual rail, adjacency, building, unit stack and bookmark files. Counts below are aggregate observations, not redistributed game data. Public sources are community documentation; engine behavior still needs a controlled in-game test.

## Baseline measurements
| Observation | Value |
| --- | --- |
| BMP dimensions | 5632 x 2048 |
| Definition rows / actual province IDs | 13414 / 13413; ID 0 unused |
| Land / sea / lake | 10154 / 3133 / 126 |
| State / strategic region IDs | 1081 / 304; both contiguous |
| State membership | 10272; 10154 land + 118 lake; eight lakes and all sea unassigned |
| Strategic region membership | All 13413; no duplicate or missing membership |
| States spanning multiple strategic regions | 0 |
| Ordinary shared-edge pairs (non-wrapped) | 39629 |
| Additional left/right seam contact pairs | 86 (candidate wrap adjacency, engine semantics unverified) |
| Special adjacency records excluding sentinel | 251: 151 sea, 93 impassable, 7 empty type with rule |
| Railway records / distinct unordered consecutive links | 924 / 3369 |
| Railway levels | 1:478, 2:410, 3:29, 4:7 |
| Railway length or missing ID errors | 0 |
| Railway links outside ordinary + seam graph | 5; all have explicit special adjacency entries |
| Supply nodes | 727; all level 1, no duplicate or missing ID |
| Base owner tags (raw undated owner directives) | 90; not effective country count |
| Direct victory point blocks | 1502; zero outside containing state |
| Direct add_core_of / add_claim_by | 1529 / 43 |
| Dated direct owner directives | 57 |
| Building placement rows | 66666 |
| Unit stack placement rows | 265355; 13282 distinct province IDs |
| Weather placement rows | 588 |
| positions.txt | Empty in supplied snapshot |

## Data and invariants
- Province has stable ID, RGB, type, coastal flag, terrain, continent, geometric rings and shared arcs. One ID may have multiple components. State membership is optional for water, required for land in observed data. Strategic region membership covers all types. Keep the state and region links separate but enforce region consistency across a state. Do not silently reassign a region if a state transfer violates this.
- Derive the geometry contact graph from shared edges, not corner touch. Track world seam contacts separately pending engine verification. Keep explicit adjacency overrides as separate records: movement is not equivalent to geometric contact. Empty Type can carry a named rule; preserve it. Preserve terminator and coordinate/rule fields. Rule evaluation can depend on control, diplomacy and traversal type.
- Railways are ordered sequences (level, count, IDs), not visual lines. Validate consecutive links against applicable traversal rules, not merely presence of an adjacency record. The baseline five links show why an ordinary-neighbor-only check is wrong. Supply node positions are independent province references.
- State history and political map: keep base values, dated effect blocks, conditional/unknown effects, repeated keys and original ordering. Raw undated owner is not the effective owner. Bookmark definitions in supplied archive specify 1936.1.1.12 and 1939.8.14.12; read from source, do not hard-code conventional dates. Distinguish owner, controller, cores, claims; multiple cores/claims possible. No claim of full history interpreter yet. Preserve DLC conditions and unsupported effects; mark previews unresolved when they may change relevant values.
- Separate state building counts, provincial building counts, and visual placement records. Building rows have a state ID, building type, three coordinates, rotation and an extra reference; nonzero final values in this snapshot occur for naval_base_spawn and floating_harbor. Unitstacks has repeated province IDs for different placement types. Weather positions reference region IDs. Do not infer all such records are centered within polygons.
- Coordinate mapping: SVG origin is top-left; game world coordinates appear bottom-origin on the map plane. A rough floor-and-flip test of unitstacks matched 257437/265355 rows versus 1803/265355 without flip. This is evidence of orientation, not an exact conversion guarantee; offsets, placement types, rounding, height and map seam behavior need tests. positions.txt is empty, so no loader should require populated positions. airports.txt and rocketry positions are version-dependent; not found in this archive's map root.
- Country display colors include RGB and HSV forms in common/countries/colors.txt; distinguish map color from UI color. Country history capital references state, not province; localisation uses stable keys. Display colors and names may depend on additional game script.

## Editor architecture decisions (proposed)
Use a single authoritative topology and entity database; province/state/strategic region/country views are projections of it. Preserve unedited source bytes where possible with a token/span-aware parser; a plain JSON object loses repeated keys/comments/order. Keep editable geometry, original pixel provenance, display LOD and game export separate. Internal immutable entity keys distinct from external game IDs; no automatic destructive renumbering. Use reverse reference index with typed paths and confidence classifications, not global numeric replacement.
- Move province between states: preview impact on state/region membership, VP/province building history, placement records, connectedness and ownership; require explicit region decision if mismatch.
- Split province: allocate unique external ID/RGB, inherit appropriate region/state by explicit policy, preserve old ID for a chosen component, classify all referenced anchors and ambiguous references for review, recompute contact/coastal metadata.
- Merge/delete: require complete known-reference migration plan and flag unknown script references; validate ID continuity rules against target build; no silent deletion.
- Split/merge state: explicit ownership/history/core/claim/capital/resource/manpower/building distribution; no inferred allocation as a default. Preserve game history outside edited scope.
- Save as transaction: dry-run candidate, typed diagnostics and diff, backup, staged output, validation and recoverable commit; no direct game directory writes. Resolve mod overlays and replace_path deliberately, preserve existing filenames when overriding individual state files.

## Verification tiers
1. Static structure: ID/RGB, required memberships, region consistency, references, rail counts, coordinate bounds, geometry coverage.
2. Semantic rules: map seam, adjacency permissions, passability, coast, topology connectivity, history condition/date effects, building anchors, version/DLC-dependent files. Treat uncertain rules as warnings until established.
3. Engine smoke test: isolated mod, clean user override/Nudger directories, normal and debug starts, inspect error.log, compare original/edited saves and maps. No engine test performed.
4. Regression tests: synthetic minimal fixtures plus optional local user-owned baseline audit; do not publish game assets or generated maps.

## Documentation references
- [Map modding, wiki mirror](https://github.com/thelight0211/hoi4-wiki/blob/main/Map%20modding%20-%20Hearts%20of%20Iron%204%20Wiki.md)
- [State modding, wiki mirror](https://github.com/cpntodd/HOI4-MCP/blob/main/paradox_wiki/State%20modding%20-%20Hearts%20of%20Iron%204%20Wiki.md)
- [Mod loading, wiki mirror](https://github.com/thelight0211/hoi4-wiki/blob/main/Modding%20-%20Hearts%20of%20Iron%204%20Wiki.md)
- [Existing editor: transaction and validation approach (README)](https://github.com/AdriianCOE/HOI4-Map-Editor)
- [Existing tooling: reference-aware map operations (README)](https://github.com/OlanderIAO/HOI4-Modding-Tools-Extension-for-VSC)
The public tool comparisons are documentation-level only, not verified source-code or executable audits.

## Next research
Ordered script parser and date/conditional semantics; mod overlay/replace_path; full typed reference inventory (including events, focus trees, decisions, OOB and DLC content not fully supplied); map topology/coordinate edge cases; small controlled game-export test. Do not implement destructive editing until its invariant and migration plan is documented.

## Correction: empty strategic regions
A later direct archive inspection confirmed 304 region definitions but only 301 nonempty regions: IDs 15, 189 and 253 have explicit empty province blocks and weather definitions. All 13,413 province assignments remain unique. Preserve empty regions as metadata without geometry; do not treat them as missing province assignments. Engine interpretation of the empty definitions remains untested.
