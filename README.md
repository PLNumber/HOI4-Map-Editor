# HOI4 Map Editor — 통합 모딩 IDE

Hearts of Iron IV(HOI4)의 바닐라와 기존 모드를 조회하고, 사용자가 독립적인 모드를 처음부터 제작·수정·관리할 수 있도록 만드는 통합 모딩 개발 환경입니다. 저장소 이름은 HOI4 Map Editor이지만, 최종 범위는 지도 편집에 한정되지 않습니다.

> 개발 중인 프로젝트입니다. 아래 목표는 최종 완성 기준이며, 현재 모든 기능이 구현되거나 실제 게임에서 검증되었다는 의미는 아닙니다.

## 프로젝트의 5대 핵심 목표

| 번호 | 목표 | 완성 기준 |
| --- | --- | --- |
| 1 | 바닐라 폴더 조회 | 실제 HOI4 설치 폴더를 선택하여 게임의 모딩 관련 데이터, 스크립트, 이미지와 참조 관계를 조회할 수 있다. |
| 2 | 모드 폴더 조회 | 스팀 창작마당 및 로컬 모드 폴더를 열어 실제 모드의 데이터와 리소스를 조회할 수 있다. |
| 3 | 내 모드 제작 | 새로운 모드 프로젝트를 생성하고 HOI4 네이티브 파일과 모드 디스크립터를 작성·저장할 수 있다. |
| 4 | 내가 제작한 모드 조회 | 저장된 내 모드를 다시 열어 제작 결과, 파일, 이미지와 참조 관계를 확인하고 편집을 이어갈 수 있다. |
| 5 | 통합 모딩 | HOI4가 지원하는 모딩 요소의 생성, 수정, 삭제, 검증, 저장과 게임 실행용 모드 내보내기를 지원한다. |

다섯 목표는 모두 필수이며, 어느 하나만으로 완성으로 간주하지 않습니다. 자세한 요구사항과 검수 기준은 [PROJECT_GOALS.md](PROJECT_GOALS.md)를 참조하십시오.

## 개발 원칙

- 바닐라와 실제 모드의 파일 구조, 스크립트 문법, GUI/GFX 및 게임 동작을 기준으로 구현합니다. 편집기 독자적인 게임 규칙이나 표시 방식을 임의로 만들지 않습니다.
- TNO, TFR, Kaiserreich 등과 같은 일반적인 HOI4 모드를 제작하는 것이 목적입니다. 게임 실행 파일, 메모리 또는 원본 설치 폴더를 변조하지 않습니다.
- 바닐라 및 참조 모드는 읽기 전용으로 다루며, 사용자 작업은 선택한 모드 프로젝트에 분리하여 저장합니다.
- 편집기 내부 형식에 의존하지 않는 네이티브 모드 결과물을 생성합니다. 원본의 미지원 문법, 주석, 반복 키, 참조 및 인코딩을 임의로 삭제하거나 변경하지 않습니다.
- 게임 동작이 확인되지 않은 기능은 연구·검증을 우선하며, 소스 조회와 실제 게임 동작 검증을 구분합니다.

## 전체 모딩 범위 및 개발 현황

아래는 목표 범위의 전체 목차입니다. **[상세 개발 로드맵 및 기능별 상태표](docs/domain-roadmap.md#분야별-상세-모딩-기능-카탈로그-2026-12-11)**에서 18개 대분류와 별도 공통 기반, 87개 세부 기능군의 원본 경로, 구현 상태, 제약 및 남은 작업을 관리합니다. 아래 상태는 2026-12-11 기준 개괄이며, 세부 상태의 기준은 로드맵입니다.

| ID | 대분류 | 세부 모딩 범위 | 개발 현황 |
|---|---|---|---|
| 00 | 공통 프로젝트 기반 | 원본/모드 선택, 디스크립터, 의존성, 파서, 카탈로그, 참조, 저장/재열기, Undo/Redo, native output | 부분 구현·상시 병행 |
| 01 | 지도 | 프로빈스·주·전략지역·대륙, 경계·지형·강·고도·수목, 철도·보급·해협·통행불가, 시설·배치·지도 설정 | **집중 개발 중** |
| 02 | 국가 | TAG·휴면/동적 국가·내전, 영토·수도·핵심주, 역사·이름·국기·색상 | 제한된 저작 |
| 03 | 정치 | 이념·정당·선거·국민정신·법률·세력 균형·점령/저항 | 제한된 저작 |
| 04 | 인물 | 지도자·장군·제독·고문·과학자·에이스·특성·초상화·모집 | 제한된 저작 |
| 05 | 국가중점 | 일반·공유·공동·지속 중점, 트리·선행·배치·보상·아이콘·인레이 | 제한된 저작 |
| 06 | 이벤트·디시전 | 국가/뉴스 이벤트·선택지·조건·효과, 디시전·미션·연쇄 참조 | 연구·공통 기반 |
| 07 | 외교 | 세력·종속국·자치도·의견·외교 행동·전쟁 목표·평화 | 연구 필요 |
| 08 | 군사 | 육해공 유닛·장비·모듈·사단·OOB·교리·전술·습격 | 초기 OOB 일부 |
| 09 | 경제·산업 | 건물·자원·생산·무역·경제 법률·MIO | 지도 수치 일부 |
| 10 | 기술·연구 | 기술 트리·기술 공유·연구 보너스·특수 프로젝트 | 연구 필요 |
| 11 | 정보기관 | 기관·업그레이드·요원·작전·단계·토큰 | 연구 필요 |
| 12 | AI | 전략·계획·편제·장비·해군·지역·가중치 | 연구 필요 |
| 13 | 그래픽 | 국기·초상화·아이콘·DDS/TGA/PNG·GFX·모델·애니메이션·폰트 | 제한된 저작 |
| 14 | 인터페이스 | GUI·GFX·Scripted GUI·창·레이아웃·표시 조건 | GFX 일부 |
| 15 | 음악·사운드 | 트랙·라디오·재생 조건·효과음·오디오 리소스 | 연구 필요 |
| 16 | 현지화 | 언어별 키·이름·설명·동적 현지화·누락/중복 | 제한된 저작 |
| 17 | 게임 시스템 | 게임 규칙·북마크·난이도·Defines·업적·기타 native 경로 | 연구 필요 |
| 18 | 공통 스크립트 | 효과·조건·변수·스코프·보정치·상수·on_actions | 제한된 저작·상시 병행 |

연구 필요는 관련 코드가 없다는 단정이 아니라 전용 편집기 및 검수 근거를 추가로 조사해야 한다는 의미입니다. 제한된 저작은 일부 구현 범위만 뜻하며 전체 CRUD나 게임 호환성을 보장하지 않습니다.

### 현재 개발 위치

- **이전: D01-C4-1 복수 내륙 프로빈스 생성·분리 구현 및 로컬 바닐라 저장·복원·출력 검수 완료.** 모델 658/658, Rust 190 통과/2 제외와 실제 설치 opt-in 1개, Windows WebView2의 두 번 생성·Undo/Redo·재복원·native 출력 검증 통과. 원본 지도·주 파일 1,472개 해시 변경 0. 원격 quick/native 48935388699 통과; 설치 패키지·게임 검수는 별도다. 이전 [D01-A quick CI](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48745588471), [D01-B 통합 검수](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48752079932) 및 C1~C3 근거는 HISTORY에 보존한다.
- 지도 분야 이후 국가 → 정치·인물 → 중점 → 이벤트·디시전·외교 → 군사·경제·기술 → 정보기관·AI → 그래픽·인터페이스·음악·현지화·게임 시스템을 전수 감사하고 보완합니다. 공통 기반 및 공통 스크립트는 상시 병행합니다.
- 구현, CI, 실제 GUI, 실제 HOI4 게임 검수는 별개입니다. 이전 통합 빌드 성공을 최신 지도 버전의 성공으로 간주하지 않습니다.
- 상세 진행 상황·완료 조건: [개발 로드맵](docs/domain-roadmap.md). 실제 작업 이력: [HISTORY.md](HISTORY.md).

## 개발 환경

- Tauri 2 / Rust / TypeScript / Vite
- 현재 우선 대상: 데스크톱 애플리케이션. 웹 실행 지원은 별도 검토 사항입니다.
- Node.js, Rust 및 대상 운영체제의 Tauri 빌드 환경이 필요합니다.

```sh
npm ci
npm run tauri dev
```

게임 원본은 사용자가 소유한 로컬 설치 폴더에서 참조합니다. 게임 및 타 모드의 원본 리소스는 이 저장소에 포함하지 않습니다.

## 문서

- [PROJECT_GOALS.md](PROJECT_GOALS.md): 사용자 확정 목표, 범위 및 완료 기준
- [GOAL_EVALUATION.md](GOAL_EVALUATION.md): 5대 목표별 현재 평가와 개발 공백
- [AGENTS.md](AGENTS.md): 개발·검수·Git 운영 규칙
- [HISTORY.md](HISTORY.md): 변경 이력 및 실제 검사 결과
- [Authoring roadmap](docs/authoring-roadmap.md): 구현 계획
- [Vanilla regression](docs/vanilla-regression.md): 바닐라 검수 절차
- [UI acceptance](docs/ui-acceptance.md): UI 검수 절차

- [Native mod folder inventory](docs/research/10-native-mod-folder-inventory.md): 모딩 경로 및 공통 소스 시스템 조사

- [Full mod inventory implementation plan](docs/research/11-full-mod-inventory-implementation-plan.md): 12개 전체 인벤토리 비교 및 분야별 연구·개발 계획

- [18개 분야 개발 로드맵](docs/domain-roadmap.md): 분야별 범위 및 공통 완료 기준

---

# 기존 사용 및 개발 안내 (역사적 map-first 브랜치 기준)

아래 안내는 이전 `feature/state-editor-base` 사용 문서를 보존한 것이다. 현재 통합 검수 브랜치의 동작을 보장하지 않는다.

# HOI4 Map Editor

A Windows-first, development-stage desktop modding tool for Hearts of Iron IV, built with Tauri 2, Rust, TypeScript and WebGL 2/SVG. The goal is a complete native mod-authoring IDE, not just a map viewer.

**Development preview (v0.1.0).** The latest implementation is on [`feature/state-editor-base`](https://github.com/PLNumber/HOI4-Map-Editor/tree/feature/state-editor-base). The default `main` branch is not the latest editor. The application does not include HOI4 or its copyrighted assets. You need your own installed copy of the game. No claim of official Paradox affiliation or complete game compatibility is made.

## 1. Install / run

### Option A — Windows CI package (no development toolchain)

1. Open [GitHub Actions](https://github.com/PLNumber/HOI4-Map-Editor/actions/workflows/authoring-checks.yml).
2. Choose a successful run on `feature/state-editor-base` with a successful `windows-package` job.
3. Sign in to GitHub if required and download the `hoi4-map-editor-windows-<commit SHA>` artifact. Artifacts are retained for 14 days; if unavailable use Option B.
4. Extract the ZIP to a local folder. Run the NSIS installer or the packaged application executable. Windows may show a warning for an unsigned development build; verify the repository, commit and published build checks before running it. WebView2 must be available.
5. Launch the editor. A successful package build does not guarantee that every edit works in HOI4.

### Option B — build from source

Windows 10/11 is the primary target; CI runs on Windows. Other platforms are not currently verified.

Install:

- [Git](https://git-scm.com/downloads).
- [Node.js 24](https://nodejs.org/) (the same major version as CI; includes npm).
- [Rust stable via rustup](https://rustup.rs/), using the MSVC toolchain on Windows.
- [Visual Studio C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) with Desktop development with C++ and a Windows SDK.
- [Microsoft Edge WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).
- A local installation of Hearts of Iron IV.

See the [Tauri 2 prerequisites](https://v2.tauri.app/start/prerequisites/) for platform setup. VS Code, rust-analyzer and the Tauri extension are optional.

In PowerShell:

```powershell
git clone --branch feature/state-editor-base https://github.com/PLNumber/HOI4-Map-Editor.git
cd HOI4-Map-Editor
npm ci
npm run tauri dev
```

For an existing checkout, commit or stash local changes first:

```powershell
git fetch origin
git switch feature/state-editor-base
git pull --ff-only origin feature/state-editor-base
npm ci
npm run tauri dev
```

The first Rust build and map import can be slow. To create a Windows installer:

```powershell
npm ci
npm exec -- tauri build --bundles nsis
```

Outputs: `src-tauri/target/release/hoi4-map-editor.exe` and `src-tauri/target/release/bundle/nsis/`. `npm run dev` alone starts the frontend, not the complete desktop application. Native source loading and exporting require Tauri.

## 2. Connect the game

1. Start the desktop app and select English or 한국어.
2. Click **Load vanilla**. On the first connection, choose the actual game installation directory, for example `C:\Program Files (x86)\Steam\steamapps\common\Hearts of Iron IV`. For another Steam library, use Steam → Library → Hearts of Iron IV → Manage → Browse local files.
3. Select the directory containing `map/`, `common/`, `history/` and `localisation/`, not the Steam Workshop folder or the user mod directory.
4. Allow the editor to build/load its map cache and index its source files. Additional environment layers are loaded via **Load environment**.
5. Use **Change game folder** when available to select a different installation. Export validation is tied to the loaded source. Do not change the game files during an edit session.

Original files are read-only inputs; game data and generated caches are kept locally, not distributed through Git. The manual **Open JSON** and **Open SVGs** options are legacy/read-only inspection paths, not a substitute for loading the game when authoring.

## 3. Navigate and inspect

| Action | Control |
| --- | --- |
| Pan / zoom | Drag with the mouse / scroll wheel; +, − and Fit controls |
| Select | Click a map province; inspect the corresponding state and province |
| Find | Enter an appropriate ID in the map search and click Find |
| Change view | Select Province, State, Strategic region, Base owner, Terrain, Continent, Coastal, Impassable or Map attributes |
| Map overlays | Toggle boundaries, restrictions and available transport/facility layers independently |
| Sidebar | Hide inspector / Show inspector |
| Source files | Vanilla sources: search indexed files and inspect supported text |
| GPU rendering | Use WebGL 2 when available; SVG is the fallback |

Map values are base/undated source data rather than a live simulation. Rail links, city/port markers and some other map anchors are schematic. Elevation values represent raw heightmap samples, not meters.

## 4. Author mod content

Load vanilla on the desktop first. Wait for the relevant definitions to be indexed. Select a map entity or open a domain editor (e.g. Countries, Ideologies or Characters), then use its available editing actions. An inactive control usually indicates missing definitions, unsupported source syntax or a restriction on the current session.

Typical workflow:

1. Select the desired province, state, region or content ID.
2. Open the corresponding editor. Change only the fields you intend to override.
3. Review validation messages and click Apply changes (or the relevant creation action); Cancel does not apply the edit.
4. Inspect the effective data and related map layers. Use Undo/Redo to review changes.
5. Export before closing the app or changing the loaded source. Drafts are session-based; do not rely on reopening an editable project from an exported package.

### Current implemented scope (bounded operations)

| Domain | Available examples |
| --- | --- |
| State | Manpower, resources, local supplies, buildings, category, ownership/control/core/claim, VP and supported names/history; province transfer, state split/create and restricted merge/removal |
| Province | Existing terrain/continent properties, inland raster edits, sequential inland creation/splits, restricted merge |
| Strategic region | Membership and bounded lifecycle, weather periods, naval terrain and selected modifiers |
| Transport/environment | Railways, supply nodes, adjacencies, passage rules; indexed terrain/height/rivers/trees/cities raster drafts |
| Placement | Supported building/unit/weather/ambient/city-group source records |
| Countries | Registration, independent/static/dormant creation, selected history/politics, flags, cultures, names and bounded identity operations |
| Ideologies | New groups/subtypes, selected existing fields, icons, faction names, direct rules/modifiers and localisation |
| Characters | Independent characters, leader/commander/advisor roles, source-defined advisor slots, traits, portraits, initial recruitment, bounded triggered transfer events and selected original fields |

These are **not** unrestricted CRUD editors. Some operations cannot be combined, depend on unique direct assignments, or require an unchanged session. Unsupported scripts, dynamic scopes, original hard deletion, arbitrary geometry changes, existing-mod import, general focus/event/decision/idea editors, complete project persistence, and full engine/DLC validation remain work in progress. Consult the [authoring roadmap](docs/authoring-roadmap.md) and [development history](HISTORY.md) for precise boundaries.

### D01-C4-1 — 복수 내륙 프로빈스 생성·분리

지도 조회와 편집 모드는 분리되어 있다. 편집 모드에서 원본 육지 프로빈스 선택 → 신규 프로빈스 생성 → 내륙 사각형 선택 → 적용을 반복한다. 같은 원본을 여러 번 또는 서로 다른 원본을 분리할 수 있다. 새 프로빈스를 다시 분리하는 기능은 아직 지원하지 않는다.

- 순서대로 중복 없는 ID/RGB를 예약하고, 픽셀·잔여 연결성·주/전략지역 소속을 검증한다. 생성마다 Undo/Redo 한 단계이며 체크포인트 복원은 한 묶음이다. 기존 단일 계획 체크포인트도 유지한다. 최대 32개, 합계 50,000픽셀, ID 20,000은 편집기 제한이다.
- File의 체크포인트 저장/저장본에서 생성 세션을 저장·복원하고, 내보내기로 별도 네이티브 모드 패키지를 만든다. 복원은 기존 단일 생성과 같이 소속 토큰만 변경된 생성 기록을 대상으로 한다. 다른 지도 속성·소속 변경과 혼합한 복원은 여전히 제한된다. 원본 설치에는 쓰지 않는다.
- 브러시·병합·교통·배치·전략지역 구조 편집과 혼합할 수 없다. 기존 ID의 VP·시설·현지화·스크립트·위치 참조는 자동 복제/이관하지 않는다. 신규 영역의 위치·철도·보급 및 게임 로드 검증은 수동 후속 작업이다. 임의 ID 삭제와 해안 변경은 허용하지 않는다.

실제 자료 근거와 형식 호환 정책은 [D01 연구](docs/research/d01-map-domain-audit.md), 검수 결과는 [HISTORY](HISTORY.md)를 참조한다. 모델/native 통과는 게임 호환성 인증이 아니다.

### Example: change a state's manpower

Load vanilla → State view → select a land province in the desired state → Edit → Basic properties → change Manpower → Apply changes → inspect Map attributes → Undo/Redo if necessary → Export.

### Example: create a character

Open Characters → create an independent character with a unique ID and name → select supported roles, traits and portraits → apply. Use the country editor's initial recruitment controls to associate the character with an eligible country. If creating a country in the same session, create it first. Newly authored supported identities can become available in dependent editors; not every reference type is supported.

## 5. Export and test in HOI4

1. Click **Export (n)** to review the staged changes.
2. Click **Create mod package**. Resolve any validation errors instead of bypassing them.
3. Read the returned output path. The editor generates native files in a separate package; it does not overwrite vanilla.
4. Copy both the generated `.mod` descriptor and matching mod folder to your HOI4 user mod directory (usually `Documents\Paradox Interactive\Hearts of Iron IV\mod` on Windows; redirected Documents/OneDrive paths may differ).
5. Check the descriptor path points to the copied mod folder. Start the Paradox launcher, add/enable the mod in a test playset, and initially disable unrelated mods.
6. Launch HOI4, start an appropriate bookmark, verify the edited content in-game and inspect the game's logs (usually `Documents\Paradox Interactive\Hearts of Iron IV\logs\error.log`) for new errors.
7. Keep a separate backup of your exported package. An exported mod is not automatically an editable project file.

The exporter's static checks and CI are not a substitute for actual game testing. Some supported operations use replacement folders; review descriptor `replace_path` entries and interactions with other mods.

## 6. Troubleshooting

| Problem | Check |
| --- | --- |
| No vanilla found / load fails | Use the desktop app, select the game root (not a parent folder), check missing or modified game resources and the exact error |
| Editing disabled | Manual JSON/SVG is read-only; load vanilla, let source indexing finish, choose a supported entity and check session restrictions |
| Slow map interaction | Try WebGL 2, update graphics drivers, reduce optional overlays; SVG remains a fallback |
| Rust or linker build fails | Verify Rust MSVC, C++ Build Tools, Windows SDK and WebView2 prerequisites |
| npm build fails | Use Node 24 and `npm ci`; do not arbitrarily regenerate lockfiles |
| Export rejected | Review stale source, duplicate IDs, conflicting edits and unresolved references; restore or undo offending changes |
| Mod missing in launcher | Copy both descriptor and directory, verify the descriptor path and launcher playset |
| Game crashes / mod not working | Disable unrelated mods, reproduce with the generated package, inspect error.log and report the exact game/editor version |

When reporting an issue, include the editor commit, Windows version, HOI4 version/DLCs, reproduction steps, exact error and relevant logs. Do not upload game assets or private files.

## 7. Developer checks

```powershell
npm ci
node --experimental-strip-types --test
npm run build
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm exec -- tauri build --bundles nsis
```

CI runs frontend model tests/build, Rust tests and Windows NSIS packaging. See [AGENTS.md](AGENTS.md) for repository rules, [HISTORY.md](HISTORY.md) for verification history, [research notes](docs/research/) for evidence and [roadmap](docs/authoring-roadmap.md) for remaining coverage. Do not commit original game/mod data, local caches or generated user packages.

## 한국어 빠른 시작

1. [Actions](https://github.com/PLNumber/HOI4-Map-Editor/actions/workflows/authoring-checks.yml)에서 성공한 개발 브랜치의 Windows 패키지를 받거나, Git·Node.js 24·Rust·C++ 빌드 도구·WebView2 설치 후 위의 소스 실행 명령을 사용합니다.
2. 앱의 언어를 한국어로 바꾸고 **바닐라 불러오기(Load vanilla)**에서 HOI4 설치 폴더를 선택합니다. 원본 게임 파일은 수정하지 않습니다.
3. 지도에서 주/프로빈스를 선택하고 편집 버튼으로 들어갑니다. 국가·이념·인물은 별도 편집기에서 작업합니다. 적용 후 실행 취소/다시 실행으로 확인합니다.
4. **Export → Create mod package**로 변경된 모딩 파일을 별도 출력합니다. 생성된 .mod 파일과 폴더를 사용자 HOI4 mod 폴더에 복사하고 런처에서 활성화합니다.
5. 게임에서 직접 검증하고 오류 로그를 확인합니다. 편집은 아직 개발 단계이며, 세션을 종료하기 전에 내보내야 합니다.

상세 설치 명령, 기능별 범위, 문제 해결, 테스트 방법은 위의 각 절을 참조하세요. 최신 개발 브랜치는 `feature/state-editor-base`입니다.

## Character-system smoke test (I10-6L)

Before further authoring, run the latest development branch with `npm ci` and `npm run tauri dev` (or use a successful CI Windows artifact). Use a disposable mod and keep the original game files unchanged.

1. Load installed vanilla, switch to the Korean interface if preferred, inspect map and province/state selection.
2. Open Characters. Verify source catalog and search, inspect duplicate or unavailable definition warnings; do not ignore errors.
3. Create a uniquely named independent test character, assign a leader subtype, commander or scientist role, advisor slot and valid trait. Set a supported visibility condition if desired.
4. Apply, inspect generated script, undo and redo. Edit a separate original character's supported field, restore it, and confirm unrelated fields stay unchanged.
5. Recruit the new character in a country history. Export using the native mod output workflow; inspect generated character, history, localisation and any event files. Never copy output over vanilla.
6. Enable only the disposable mod in the HOI4 launcher. Start a fresh game, verify the expected character/role and inspect `Documents/Paradox Interactive/Hearts of Iron IV/logs/error.log`. Record exact game version, DLC, editor commit and reproduction steps for issues. A successful CI package is not an actual GUI or engine test.

## Studio UI preview (UI-1a)

After loading vanilla, use the top File/Edit/View/Settings menus for global operations and the left navigation for country, ideology, character and trait editors. The map toolbar contains only contextual controls. Country, ideology and character dialogs have functional tabs; character and ideology draft forms have nested role/settings tabs. Existing apply actions and session Undo/Redo are unchanged. Docked multi-editor workspaces and full translation remain future work.

UI-1b: use the left navigation or opened work tabs to switch between the map and six domain editors. Switching preserves unapplied inputs when no other shared edits occur. If another domain changes data, reload the stale tab before editing; reload/close can discard unapplied inputs, but applied session drafts remain in the journal. Undo/Redo invalidates open domain snapshots. One tab per domain; map operation dialogs remain modal.

UI-2a: country, character, ideology and trait workspaces use a left entity list and right property area. Search filters displayed options while retaining selected values; trait and advisor forms have functional tabs. Apply still commits the entire current draft to the session journal, not a separate file per tab.

UI-2b: multi-reference fields use searchable checkboxes and removable selected chips. Selection remains intact while filtering or paging. Invalid native inputs reveal their functional tab; script/model validation errors are displayed as alerts. Some complex model errors remain section-level rather than field-specific.

UI-3a: the map Layers panel groups borders, rendering, transport, cities/economy, military facilities and environment. Inspector tabs separate province, state, strategic region, transport, environment and placements, displaying only available sections. State and province edit actions remain tied to the selected region. Geometry, transport and other specialized editing dialogs remain separate.

UI-3b: railway, supply node and adjacency editors use typed properties with generated native-row preview and a Validate record button. Railway count is derived from ordered IDs. Passage rules remain script text. State and region membership selection has search and selected counts; target and placement records have search. The existing native transaction/export validators still apply.

UI-4a: choose an original country to inspect/edit its properties, use Create independent country or Create from selected country to author a new country, and select existing session drafts to reconfigure. Creation tabs divide identity, territory, politics, research/economy, ideas, characters, military, flags and template inheritance; one Apply/Create transaction validates the full form. Territory search is paginated, and Select all filtered states includes every eligible matching state across pages.

UI-4b: filter the country list by original, session draft, dynamic or unresolved registration. Review country configuration displays the current input before applying; it is not a native export dry run. Original-country reference audit and native tag replacement are separate sections. Popularity displays the exact total and must equal 100% for existing popularity edits.

UI-5a: ideology groups can be filtered by source/draft. Overview shows the selected group's subtypes; select a draft subtype to reach its supported edit form. Rules, modifiers and AI fields show original and current session values. Icons are scoped to the selected group/subtypes; Raw source is the original group definition, not generated export output.

UI-6a: character list filters distinguish original definitions, independent drafts and generated characters. Recruitment country filters use direct initial country-history references only, not name prefixes or runtime events. Original editing groups supported fields by identity, portrait, leader, military, advisor, scientist and role lifecycle. Existing source restrictions and validators remain in force.

UI-6b: condition helpers insert supported AND/OR flag/focus conditions into the existing text fields; advisor effects have a bounded flag-effect helper. Preview shows generated condition or runtime event script without executing it. Portrait categories switch between civilian, army and navy; all prepared slots remain included when applying. Original portrait replacement is restricted to its selected slot.

UI-7: trait editors list original definitions (read-only) alongside session drafts. Unit traits include source scope/kind and references from session trait drafts; the parent helper inserts the existing threshold/ID grammar. Advisor categories show the original slot catalog and a slot/capacity insertion helper. One advisor category draft per session remains the supported limit.

UI-8a: frontend CI includes an isolated Chromium smoke fixture for shared tabs, validation, references and workspace guards. See [UI acceptance checklist](docs/ui-acceptance.md) for actual Windows WebView2 and HOI4 checks. Korean/English static domain chrome is translated before source data loads; script keys and game data remain native. CI packaging does not prove game execution.

## R3 — 설치 데이터 회귀 검사

실제 설치 경로에서 `npm run test:vanilla` 및 opt-in Rust 검사를 실행할 수 있습니다. 게임 원본은 읽기 전용이며, 부분 카탈로그는 정상 전체 검증으로 취급하지 않습니다. [실행 명령과 감사 기준](docs/vanilla-regression.md)을 참고하세요.

## R5a — 체크포인트 저장 (개발 중)

File → Save checkpoint (파일 → 체크포인트 저장)는 현재 적용된 변경사항을 앱의 로컬 데이터 폴더 `project-checkpoints`에 버전·체크섬이 포함된 별도 JSON으로 저장합니다. 게임 원본은 변경하지 않습니다. 이전 파일을 덮어쓰지 않으며, 저장 파일에 원본 스크립트와 이미지 데이터가 포함될 수 있으므로 공개 저장소에 올리지 마세요. 현재는 저장 및 네이티브 읽기 기반만 구현되어 있으며, 편집기에서 다시 열기·자동 저장·실행 취소 이력 복원은 아직 지원하지 않습니다. 기존 종료 경고는 유지합니다.

File → Saved checkpoints (파일 → 저장된 체크포인트)에서 최신 500개 저장본을 확인하고 검사할 수 있습니다. 검사는 체크섬·스키마·지도 기준 일치 여부와 분야별 변경 레코드 수를 확인합니다. 지도 외 원본의 완전한 일치나 실제 편집 복원은 아직 보장하지 않으며 현재 세션은 수정되지 않습니다.

R5c1: 검사 후 **Restore checkpoint(체크포인트 복원)** 버튼으로 기존 주의 인력·지역 보급량·주 이름 및 육상 프로빈스 지형·대륙 변경을 새 세션에 복원할 수 있습니다. 다른 변경사항이 포함된 저장본은 전체 복원을 거부합니다. 복원은 한 번의 실행 취소/다시 실행 작업으로 기록되며 이전 세션의 상세 이력은 아직 복원하지 않습니다.

R5c2a: 기존 주의 분류·통행불가·건물 상한 보정·자원·주 단위 건물·직접 정치 속성과 전략지역 이름·해상 지형도 검증 후 복원합니다. 구조·교통·환경 등 미지원 변경이 포함되면 복원을 전부 거부합니다.

R5c2b: 검증 가능한 승점·승점 이름·프로빈스 시설·날짜별 주 역사 편집도 복원합니다. 시설 상한 및 해안 조건, 원본 주 소속과 날짜 블록을 검사하며 재현할 수 없는 변경은 전체 복원을 거부합니다.

R5c2c1: 철도·보급 노드·특수 인접·규칙 및 지원되는 지도 배치 파일과 전략지역 날씨 속성도 복원합니다. 교통/배치는 실제 원본과 Rust 검증기를 통과해야 적용됩니다. 지도 구조·래스터·환경 비트맵 복원은 아직 지원하지 않습니다.

R5c2c2a: 지형·고도·하천·수목·도시의 지원되는 환경 비트맵 픽셀 편집도 복원합니다. 원본 인덱스·팔레트·보호 픽셀을 검사하며, 프로빈스 경계 및 주/전략지역 구조 변경은 아직 복원하지 않습니다.

R5c2c2b1: 기존 프로빈스 ID를 유지하는 내륙 경계 픽셀 변경을 복원합니다. 원본 BMP와 일치하는 픽셀만 적용하며 교통·배치 변경과의 혼합 복원 및 프로빈스 ID 생성·병합은 아직 지원하지 않습니다.

R5c2c2b2: 주 또는 전략지역 두 개 사이의 소속 이동·분리·생성·최고 ID 병합/삭제 저장본을 기존 편집 함수로 정확히 재현할 수 있는 경우 복원합니다. 다른 종류의 변경과 혼합된 구조 저장본 및 복합 구조 변경은 아직 지원하지 않습니다.

R5c2c2b3: 기존 기능이 허용하는 단일 내륙 프로빈스 분리 또는 최고 ID 병합 저장본을 재검증해 복원합니다. 다른 편집이 섞인 저장본은 아직 거부합니다.

R5c3a: 원본 국가 수도·지도 색상·국가명·그래픽 문화·기존 국기 교체 저장본을 함께 복원합니다. 원본 파일 및 이미지 바이트의 네이티브 검증을 거치며, 지도 또는 다른 미지원 분야가 섞인 저장본은 현재 거부합니다.

R5c3b1: 원본 국가의 기본·날짜별 정치 설정, 초기 기술·아이디어·인물 모집·OOB 참조를 수도 등 기존 국가 편집과 함께 복원합니다. 실제 정의 카탈로그를 Rust에서 검사하므로 불완전하거나 손상된 원본 참조는 차단됩니다. 신규 국가 및 다른 분야 혼합 복원은 아직 지원하지 않습니다.

R5c3b2a–b: 신규 국가 저장본(영토 보유·미보유, 복수 국가)을 기존 네이티브 생성 검증기로 재검사한 뒤 하나의 실행취소 가능한 작업으로 복원합니다. 국가 생성과 직접 연동된 주 변경만 허용하며 별도 지도·다른 분야 수정이 섞이면 거부합니다. 실제 Windows 및 게임 검증은 별도입니다.

R5c4a–b: 이념 생성·색상·현지화, 하위 유형·규칙·보정치·속성·동적 세력명·아이콘의 저장본을 네이티브 재검증 후 하나의 작업으로 복원합니다. 다른 편집 분야와 혼합된 저장본은 현재 차단하며 실제 Windows 및 게임 검증은 별도입니다.

R5c5a–b: 신규 인물·역할·초상화, 기존 인물 수정 및 신규 인물의 초기 모집/런타임 이벤트 저장본을 재검증하고 일괄 복원합니다. 다른 분야와 혼합된 편집은 아직 제한됩니다.

R5c6a–b: 국가 지도자·고문 특성, 군사 특성(아이콘·성장·해금 포함), 고문 직책/슬롯 저장본을 하나의 작업으로 복원합니다. 기존 원본 특성 직접 수정과 타 분야 혼합 복원은 현재 지원하지 않습니다.

R5c7a–b: 이념·특성·원본 국가·인물 및 기존 지도 속성의 혼합 저장본을 전체 네이티브 내보내기 사전검증 후 한 작업으로 복원합니다. 신규 국가·프로빈스 생성/병합, 경계 및 주/전략지역 구조 변경이 혼합된 경우 아직 차단됩니다. 실제 출력 패키지 작성과 게임 검증은 별도입니다.

R5c7c–d: 신규 국가와 종속 이념·인물·특성 및 별도 주 수정의 혼합 복원, 지도 경계·지원되는 단일 구조 변경과 비지도 분야의 혼합 복원을 추가합니다. 신규 국가/수도 변경과 지도 구조 변경의 동시 복원, 프로빈스 생성·병합과 추가 지도 수정, 경계 수정과 철도·배치 수정의 혼합은 제한됩니다.

R5c8a–b: 복원 직후 전체 저장 데이터 일치 검증, 실패 시 일괄 롤백, 복구 실패 시 편집·저장·내보내기 차단, 출력 경로 충돌 검증을 추가합니다. 지원 범위를 벗어나는 복합 지도 편집 및 실제 게임 검증은 별도입니다.

저장본 선택 시 자동 미리보기, 변경 분야별 건수 표시, 복원 버튼으로 최종 검증 및 적용. 변경사항 없는 저장본은 복원할 수 없습니다. 지원되는 범위의 R5 구현을 마무리하였으나 실제 Windows GUI/HOI4 검증과 전체 소스 계층 프로젝트 지원은 별도입니다.

R6a–b: 내보내기는 임시 `.partial` 폴더에서 작성·검증 후 완료 폴더로 이동합니다. `export-manifest.json`은 파일별 크기와 SHA-256 검증 기록으로, 게임에 설치할 대상은 기존과 동일하게 `.mod` 파일 및 짝이 맞는 모드 폴더입니다. 자동 설치하지 않습니다. 강제 종료 시 임시 폴더가 남을 수 있습니다.

R6c–d: 파일 메뉴의 **내보낸 모드**에서 기존 패키지를 선택하고 파일 검증을 실행할 수 있습니다. 검증 기록이 없는 이전 출력물은 별도로 표시됩니다. 파일 검증은 게임 호환성을 보증하지 않으며, 표시된 `.mod` 파일과 모드 폴더를 직접 설치해야 합니다.

R7a–b: 파일 메뉴의 이미지 에셋에서 원본 gfx 이미지를 경로로 검색하고 PNG·TGA·일부 DDS(DXT1/3/5)를 미리 볼 수 있습니다. 공통 참조 해석 기반을 추가했으며 국가·인물 편집 화면과의 연결은 다음 단계입니다.

R7c–d: 국가 선택 시 국기, 인물 선택 시 역할별 초상화를 데이터 편집 화면에서 함께 표시합니다. 기존 수정 방식과 원본·수정본 미리보기를 연결했으며 복잡한 GFX 및 미지원 DDS 형식은 별도입니다.

R7e–f: 이념·장군 특성 아이콘과 신규 국가 특성의 지정 프레임을 미리 보고, 기존 국기·초상화·아이콘 편집기에서 공통 이미지 가져오기를 사용합니다. 기존 적용/실행취소/저장/내보내기 흐름은 유지됩니다. 원본 국가 특성 프레임 조회와 범용 임의 에셋 편집은 별도입니다.

R7g/R8a: 이미지 조회와 가져오기가 동일한 제한·디코더를 사용하며 JPEG 조회도 지원합니다. 기존 국가 특성의 명시적 아이콘 프레임 조회를 추가했습니다. 실제 게임 렌더링과 모든 이미지 형식 지원은 별도입니다.

### Linux verification package (experimental)
[Linux AppImage Actions](https://github.com/PLNumber/HOI4-Map-Editor/actions/workflows/linux-appimage.yml) builds the x86-64 AppImage from the development branch. Download `hoi4-map-editor-linux-x86_64` from the successful run's Artifacts. Extract, verify `SHA256SUMS`, then run `chmod +x HOI4-Map-Editor-linux-x86_64.AppImage` and `./HOI4-Map-Editor-linux-x86_64.AppImage --appimage-extract-and-run` (no FUSE mount needed). Linux build/launch and game compatibility must be confirmed separately; the artifact contains no game assets.

### 실제 바닐라 기반 검수

기존 제공 원본 ZIP 재사용, 설치 폴더 연결, 실제 데이터 회귀 및 화면 캡처 절차는 [바닐라 검수 절차](docs/vanilla-regression.md), 영역별 인수검증은 [UI 체크리스트](docs/ui-acceptance.md), 이전 검수 결과는 [기술 감사 보고서](AUDIT_REPORT.md)를 참고합니다. 합성 CI 성공과 실제 원본 GUI/게임 검증 성공은 별개입니다.


### D01-C4-2 참조 영향 조회

복수 내륙 분리 6481185 원격 모델 658/658 및 Rust 190 통과(2 제외). 분리·병합 대화상자에 선택형 참조 영향 상세를 추가했다. 원본 교통/VP/시설 참조와 건물·unitstack 좌표 후보를 구분하며 자동 이관하지 않는다. [검수 CI](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48935830270) 모델 660/660·기존 합성 UI 23/23 통과. 신규 상세 대화상자의 실제 GUI 검수는 미실시. 다음은 참조 범위 확장 및 병합/삭제 설계.
