# R13 — Character authoring

Reference snapshot `c397372c00d55646138b6de0ccdca10801d9db04` (private reference repository; research only). Direct structural lexical counts, not engine load validation. Local game files remain authoritative. Sample paths `common/characters/GER.txt` unless specified:

| Reference | Definitions | Multiple distinct classic roles | Multiple advisor blocks | No classic role |
|---|---:|---:|---:|---:|
| vanilla GER | 136 | 15 | 2 | 29 |
| vanilla USA | 72 | 13 | 0 | 10 |
| vanilla SOV | 119 | 18 | 0 | 9 |
| Red Flood 2815832636 | 88 | 11 | 1 | 6 |
| Great War Redux 3365515312 | 134 | 20 | 2 | 13 |
| Road to 56 820260968 | 191 | 48 | 2 | 25 |
| 2204739234 | 114 | 0 | 0 | 34 |
| Pax Britannica 2792132018 | 49 | 11 | 0 | 11 |

Classic roles counted: country_leader, corps_commander, field_marshal, navy_leader, advisor. Direct scientist also observed; instance, allowed_civil_war, gender, can_be_captured and other fields must not be discarded. Portrait references use both GFX keys (vanilla USA) and quoted paths (Red Flood GER). Leader ideology references are subtype IDs (vanilla USA). Naval skill uses maneuvering/coordination, land planning/logistics. Both vanilla country_leader/00_traits.txt and unit_leader/00_traits.txt contain leader_traits roots; their namespaces must be distinct. Guessed paths for KR/TFR/TNO character files unavailable; do not infer absence from filenames. Existing I7c direct recruitment and I8c simple clone are separate, not full authoring.

## I10-6a
Read-only catalog from inventory: source and generated country-plan character texts, case-insensitive collision reporting (never silently shadow), independent identity registry, direct repeated role blocks with counts, explicit unknown direct fields, raw name and portrait references, direct undated recruit_character references, per-file parse diagnostics and incomplete scan status. Filename/prefix are not ownership. No role or country inference. Source files preserved. Trait catalogs, recruitment editing for newly authored characters, full conditional recruitment, portrait editing, native export and engine tests follow in separate slices. Bound file count/bytes; use lazy browser, filter before displaying details. Synthetic fixtures only.

## I10-6b — independent character identity
Vanilla USA sample includes a named character with a portrait but no classic role; role and recruit effects are separate. Vanilla names frequently use unquoted localisation identifiers, Red Flood likewise; do not infer country ownership from prefix. This slice creates independent minimal `characters = { ID = { name = EDITOR_CHARACTER_ID } }` plus BOM English localisation. Name edits/removal apply to independent drafts only. Editor IDs ASCII letter followed by 0–95 alphanumerics/underscore, case-insensitive collisions rejected against originals and country-plan clones; names plain 1–100 code points. Native rescans original character/history tokens and English localisation, generated country/ideology outputs, uses create-new package paths and never overwrites game. Complete flat character inventory required to stage; bounded source scan. No auto recruitment, portraits or roles yet; these follow. Existing country creation restrictions remain. Synthetic tests only; verify actual game load separately.

## I10-6c — country leader roles
Pinned c397372c00d55646138b6de0ccdca10801d9db04: vanilla USA 4, GER 3, SOV 7 direct leader blocks, all subtype references and quoted four-part expiry and id=-1. Red Flood GER 20 blocks, 19 expiry (three/four parts), optional desc and traits; Great War Redux GER 10 no expiry/id; Road to 56 GER 25 blocks, 4 characters with repeated roles. Wiki https://hoi4.parawikis.com/wiki/Character_modding explicitly distinguishes type from group, optional legacy ID and expiration; recruitment is separate. New independent characters may have up to 16 leader roles with unique effective parent groups (conservative editor rule). Optional plain date yyyy.m.d[.h] with calendar validation, hour 1–24 editor policy; omit legacy ID, no implicit expiry. Dynamic catalog of original types, draft groups/types and original-group extensions; source and native verify parent group uniqueness, deletion guards. Existing characters, traits/desc/portraits and actual recruitment deferred. No game execution claim.

## I10-6d — military commander roles
Pinned c397372c00d55646138b6de0ccdca10801d9db04 direct role scan: vanilla USA 22 corps/0 marshal/8 navy; GER 40/3/7; SOV 42/9/5; Red Flood GER 20/3/6; Great War Redux GER 43/11/16; Road to 56 GER 57/6/11. Total 309 blocks (256 land, 53 navy), all have overall skill plus attack/defense and branch-specific planning/logistics or maneuvering/coordination. Observed overall 1–5 and individual 1–6; no sample character with multiple military blocks. Wiki https://hoi4.parawikis.com/wiki/Character_modding confirms role names and branch-specific attributes. Editor policy: one optional military role per independent character, coexists with country leader roles, all five skills integer 1–10, no derived total or implicit point budget, explicit input defaults 1. This range is an editor constraint, not an engine cap assertion. Do not emit wrong-branch fields, legacy_id, visible, or traits yet. Native independently validates discriminated branch, preserves existing independent character role data. Existing character edits, trait assignments, conditional visibility, recruitment and engine verification later.
