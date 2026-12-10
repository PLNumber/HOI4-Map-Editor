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

## 실제 원본 검수 실행 기준

검수 시작 전 [바닐라 재사용 및 실기동 절차](vanilla-regression.md#바닐라-원본-재사용-및-실기동-검수-절차-2026-12-08)를 따른다. 이전에 제공된 Full/Map-Test/GFX ZIP을 우선 찾아 원본 접근 및 파일 목록을 확인하고, 실제 원본 로딩 후 위 체크리스트를 일괄 실행한다. 1280×720 및 1920×1080을 목표로 가능한 환경의 실제 캡처를 사용자에게 보여준다. 합성 UI 검수, 실제 원본 native GUI, 실제 게임 엔진 판정을 서로 구분한다. 패키지 SHA·원본 버전·해상도·기능별 결과·미검수 사항·원본 전후 해시를 기록한다. 실제 원본 접근이 차단되면 BLOCKED로 기록한다.

## 반복 검수 범위

이 체크리스트는 전체 인수검증 및 기준 검수 목록이다. 일상 수정 검수에서는 변경된 항목과 영향받는 의존 항목만 선택한다. 기존 PASS는 이전 기록을 참조하며 재실행한 것으로 표기하지 않는다. 신규 오류나 공통 UI/IPC/파서 변경 등 회귀 위험이 있으면 범위를 넓힌다. 실제 바닐라 기반 검수 원칙은 유지한다.
