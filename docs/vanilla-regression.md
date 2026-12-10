# R3 — 실제 설치 데이터 회귀 검증

일반 CI의 합성 테스트와 별개인 **로컬 opt-in 검사**다. 게임 파일을 복사·수정·업로드하지 않는다. 설치 데이터, 개인 절대 경로, 원본 스크립트 및 이미지가 포함된 로그는 GitHub에 커밋하지 않는다. 검사 출력은 개수, 상대 경로, 진단 및 검증 결과만 제공하며 공개 전 민감한 정보 여부를 확인한다.

## Windows PowerShell

```powershell
$env:HOI4_GAME_ROOT = 'C:\Program Files (x86)\Steam\steamapps\common\Hearts of Iron IV'
npm run test:vanilla
$tsExit = $LASTEXITCODE
cargo test --manifest-path src-tauri/Cargo.toml installed_vanilla_audit_regression -- --ignored --nocapture
$nativeExit = $LASTEXITCODE
"TS=$tsExit Native=$nativeExit"
```

2026-12-06 감사와 **동일한 설치 버전(Operation Postern v1.20.1.0.0fd1 (724a)) 및 파일 구성임을 직접 확인한 경우**에만 아래 기준 검사를 사용한다. 스크립트는 게임 버전 자체를 자동 판정하지 않는다.

```powershell
npm run test:vanilla -- --audit-baseline
$env:HOI4_AUDIT_BASELINE = '1'
cargo test --manifest-path src-tauri/Cargo.toml installed_vanilla_audit_regression -- --ignored --nocapture
Remove-Item Env:HOI4_AUDIT_BASELINE
```

- TS: 7개 원본 폴더, 실제 모델 파서·카탈로그, Unicode 인물 ID, 오카다 편집 가능 필드, 동적 중점 토큰, 부분 카탈로그 진단을 검사한다. exit 0=완전, 1=필수 게이트 실패, 2=정상 조회가 있어도 부분 검증/편집 제한이 남음.
- Rust: 실제 특성/인물 참조와 GFX 슬롯 검색 및 strict 중점·국민정신 검증을 실행한다. native strict 차단이 남으면 의도적으로 실패한다. 일반 CI에서는 ignored 상태다.
- 기준 모드는 감사의 폴더 파일 수, 인물 최소 5,470개(5,067+403), 군 특성 196개, 하이픈 ID와 독일 파일 파싱, 알려진 오류 파일 범위를 비교한다. 원본이 업데이트되면 기준을 재검토하고 자동 수정하지 않는다.
- 실제 Windows GUI, 원본 해시 전후 비교, 게임 모드 내보내기/런처/엔진, 성능은 별도 인수검증이다. [UI 검수](ui-acceptance.md) 및 [감사 보고서](../AUDIT_REPORT.md)를 참고한다.

## 기존 참조 자료의 부분 검수

`npm run test:vanilla -- "F:\Projects_PL\HOI4-Mod-References\vanilla" --reference-only`

기존 원본 참조 파일은 실제 파서로 읽되 없는 폴더는 MISSING으로 표시한다. 부분 자료는 정상 파싱되어도 종료 코드 2(PARTIAL)이며 설치본 전체 PASS로 취급하지 않는다. 파일 읽기/파서 실패는 1이다. 전체 GUI 및 내보내기는 설치본의 실제 경로를 연결해야 한다. GitHub 호스팅 러너에는 사용자의 로컬 Steam 경로가 전달되지 않는다. 실제 게임 파일을 Git에 추가하지 않는다.

## 바닐라 원본 재사용 및 실기동 검수 절차 (2026-12-08)

### 1. 이전 자료를 먼저 찾는다 (재업로드 요청은 최후 수단)

이전 채팅/프로젝트 첨부 및 개인 Library의 ZIP 파일 목록에서 다음 파일명을 찾는다. 제목/내용 검색으로 ZIP이 나오지 않을 수 있으므로 파일 형식 ZIP의 목록 탐색도 사용한다. 파일이 확인되면 권한 있는 원본 바이트를 현재 검수 환경에 복사하고 실제 ZIP 헤더와 내부 경로를 확인한다. 메타데이터 존재와 원본 바이트 접근 성공은 별도다. 세션 임시 경로, 만료된 다운로드 주소, 개인 파일 식별자는 문서에 고정하지 않는다.

| 기존 자료 | 확인된 ZIP 크기 | 용도 |
| --- | ---: | --- |
| HOI4-Vanilla-Full-20261207-133803.zip | 438,268,603 B | 우선 재사용 후보; 이름만으로 전체 설치 구성이라고 단정하지 않는다 |
| HOI4-Vanilla-Map-Test.zip | 17,558,355 B | 지도 검수 후보 |
| 09-GFX-Interface.zip | 277,605,611 B | 이미지/GFX/GUI 검수 후보 |
| hoi4 resource.zip | 94,860,845 B | 12월 2일 원본 지도 연구 자료 |
| hoi4 resource v2.zip | 1,673,676 B | 추가 원본 참조 자료 |

2026-12-08 Library 메타데이터에서 위 파일을 재발견했다. Full ZIP, Map-Test ZIP, 이전 resource ZIP의 원본 복사 요청은 현재 프로젝트 권한 경로에서 실패했다. 따라서 이번 문서 개정에서는 ZIP 내부를 새로 확인하거나 앱을 연결하지 않았다. 다른 세션에서 권한 있는 원본 복사가 가능하면 재사용하고, 실패하면 사용자에게 기존 Library 파일을 현재 대화에 다시 첨부하도록 요청한다. 새 ZIP을 제작하도록 요구하기 전에 기존 파일을 우선 재사용한다.

별도 비공개 저장소 [HOI4-Mod-References/vanilla](https://github.com/PLNumber/HOI4-Mod-References/tree/main/vanilla)는 원본 일부의 연구 자료다. 확인한 트리 기준 1,119파일(인물 232, 국가 특성 4, 군 특성 13, interface GFX 162 등), 지도/중점/ideas/국가 역사/현지화/실제 DDS·TGA 없음. 전체 설치 대체 금지. 외부 모드 자료와 바닐라 원본을 섞어 단일 바닐라 카탈로그로 만들지 않는다.

### 2. 원본 경로 연결 (현재 구현)

- ZIP을 사용할 때는 현재 작업 환경의 별도 비공개 임시 디렉터리에 안전하게 해제한다. 절대 경로, 상위 경로 탈출, 심볼릭 링크, 중복 경로, 과도한 압축 해제 크기를 검사하고 기존 원본을 덮어쓰지 않는다. 서로 다른 버전의 ZIP을 임의로 합치지 않는다.
- 설치본/해제본의 실제 루트에서 map/provinces.bmp, map/definition.csv, common/countries/colors.txt, history/states/, map/strategicregions/, common/country_tags/, common/countries/가 존재해야 현재 native loader의 최소 게이트를 충족한다. 이것은 전체 콘텐츠 완전성 판정이 아니다. 추가 검수에는 history/countries/, common/characters/, common/ideologies/, common/national_focus/, common/ideas/, 특성, 현지화, interface/ 및 해당 gfx 실파일이 필요하다.
- 실제 앱을 실행하고 File → Load vanilla (또는 Change game folder)에서 루트를 선택한다. 최초 선택은 네이티브 폴더 대화상자, 이후 앱 로컬 settings.json에 JSON 문자열로 경로가 기억된다. load_default_vanilla가 원본 지문을 계산하고 앱 데이터의 generated/vanilla-<fingerprint>.json을 생성/재사용하며 해당 원본 세션을 고정한다. 원본 탐색·이미지·내보내기는 이 세션에 연결된다.
- 과거 local-data/vanilla → local-data/generated/vanilla.json 자동 탐색은 12월 3일 B1.1에서 대체되었다. 현재 폴더 선택이 표준이다. Open JSON/SVG는 지도 보기 전용이며 native 원본 조회/편집의 대체물이 아니다.
- Linux 자동 검수에서 GUI 폴더 선택이 어려우면 검수 전용 XDG_DATA_HOME/XDG_CONFIG_HOME/XDG_CACHE_HOME을 사용한다. 실제 Tauri app_local_data_dir를 확인한 후 그 아래 settings.json에 검수 원본 루트의 JSON 문자열을 기록하는 방법은 코드상 가능하다. 선택 경로 유효성/실제 native IPC/원본 로딩 성공을 확인한다. 이 문서 개정에서 사전 설정 방식 자체의 실제 실행은 미검증이며 사용자 실제 설정 파일을 덮어쓰지 않는다.

### 3. 이전에 수행한 실제 데이터 검수 재현

12월 2일 제공 ZIP을 직접 분석한 기록은 HISTORY.md 초기 항목에 있다: 원본 BMP 5632×2048, 실제 프로빈스 13,413개, 주 1,081개, 전체 11,534,336픽셀 비교. 12월 6일 감사는 AUDIT_REPORT.md §2–3, §6–9에 근거한다: 실제 설치본의 native GUI, audit_vanilla, 2,311개 TXT 파서 적용, 원본 기존 7,513파일 SHA256 비교(초기 로드 후 기준점), 실제 국가명 별도 출력. 모두 당시 결과이며 새 커밋에서 재현되었다고 간주하지 않는다. 실제 게임 로드 성공은 미확보였다.

저장소 루트에서 기존 명령을 재사용한다(새 검사 프레임워크를 기본으로 만들지 않는다).


```powershell
$env:HOI4_GAME_ROOT = '<GAME_ROOT>'
npm run test:vanilla
cargo test --locked --manifest-path src-tauri/Cargo.toml installed_vanilla_audit_regression -- --ignored --nocapture
cargo run --release --locked --manifest-path src-tauri/Cargo.toml --example audit_vanilla -- $env:HOI4_GAME_ROOT

```

동일한 실제 설치 버전에서만 --audit-baseline 사용. 부분 자료만 있다면 --reference-only로 읽되 결과는 PARTIAL/FAIL이다. 실제 지도는 audit_vanilla 및 exactGrid, 인물/특성/중점/ideas는 기존 TS/Rust 파서로 비교한다. 원본 누락/파싱 실패/구조 미지원/GUI 조작 실패를 따로 기록한다. 원본 전체를 수정하거나 정규화하지 않는다.

### 4. 실제 앱 화면 및 복합 검수 (일괄 수행)

소스 커밋과 패키지 SHA를 확인한다. 프로그램 코드가 동일하면 성공한 Windows EXE/NSIS 또는 Linux AppImage를 재사용한다. 코드 변경이 누적된 시점에 한 번 새 패키지를 만든다. Linux 실행은 압축 해제 후 sha256sum -c SHA256SUMS, chmod +x 및 --appimage-extract-and-run 사용. Xvfb 등 실제 GUI 표시 환경에서 창 최대화/크기 조절하고 캡처한다. 필요한 라이브러리와 실행 실패의 로그를 기록한다. Windows WebView2 검수는 Windows에서만 인정한다.

실제 원본 로딩 후 UI checklist의 전체 영역을 한 묶음으로 조회 및 조작한다. 특히 국가별 목록/원본 국기·초상화·중점·국민정신·현지화가 실제 파일 참조로 연결되는지 확인한다. 변경은 임시 프로젝트에만 작성하고 native 사전검증/Undo/Redo/체크포인트/별도 모드 출력 후 원본 해시와 경로 목록을 전후 비교한다. 가능하면 최초 로드 전부터 해시 기준을 확보한다. 실제 HOI4 실행과 격리 로그 확보까지는 별도 엔진 게이트다.

캡처 및 결과는 사용자에게 비공개로 보여주고 원본 데이터/지도/이미지 포함 캡처를 저장소나 호스팅 CI 공개 아티팩트에 업로드하지 않는다. 증거는 commit, 원본 자료명/버전/범위, 해상도, 검사별 PASS/FAIL/PARTIAL/BLOCKED 및 이유, 실행 로그/캡처 위치를 남긴다. 사용자가 보는 화면을 실제 데이터 없는 화면이나 합성 픽스처 이미지로 대체하지 않는다.

### 5. CI와 실제 원본 인수검증을 분리한다

- 일반 push: 기존 quick TS 모델 테스트 + 타입 검사.
- [ui-check]: 16개 mock IPC/합성 UI 회귀와 캡처. #389 성공은 실제 바닐라 조회 성공이 아니다.
- [full-check]: 누적 소스의 Windows frontend/native/package CI.
- [linux-check]: Linux AppImage/가상 화면 시작 검사. #34 성공은 실제 원본을 로딩했다는 뜻이 아니다.
- 실제 원본 + native GUI/출력 검수: 위 1–4단계. 호스팅 러너에 사용자 PC의 Steam 폴더가 자동으로 연결되지 않으므로 실제 접근 가능한 비공개 환경을 이용한다.

단순 문서 또는 검수 스크립트 변경 때문에 전체 패키지를 반복 빌드하지 않는다. 실제 원본 접근 불가/검수 차단을 가상 자료의 PASS로 바꾸지 않는다.

### 2026-12-08 실제 Linux 재현 성공

사용자가 `FULL(ACTUALLY NOT).zip`으로 재첨부한 9개 중첩 원본 ZIP(32,709파일)을 분리된 검수 루트에 해제했다. 기존 AppImage의 SHA256SUMS 확인 후 Xvfb 1440×900에서 실행했다. 앱 로컬 데이터 아래 com.plnumber.hoi4-map-editor/settings.json에 원본 루트의 JSON 문자열을 저장하는 방법으로 실제 원본 연결을 확인했다. WebGL 초기 로딩에서 libGLESv2.so.2가 없어 멈췄으므로 이전 제공 libgles2_1.7.0-1+b2_amd64.deb를 별도 의존성 폴더에 dpkg-deb -x로 해제하고 그 usr/lib/x86_64-linux-gnu를 LD_LIBRARY_PATH에 추가해 재실행했다. 시스템 설치나 재패키징 없이 작동했다. 실제 지도·국가·국기·이념·인물·중점·국민정신·특성 조회 결과와 남은 문제는 HISTORY.md의 M1-22e 참조. 캡처는 비공개 검수 환경에만 보관한다. Windows/게임 엔진/실제 편집 및 출력 검수는 별도다.

## 변경 범위 중심 검수 (2026-12-08 사용자 지시)

반복 개발 시에는 수정한 기능과 직접 영향을 받는 연관 기능만 실제 바닐라로 확인한다. 기존 정상 기능의 전수 조회·캡처·자료 분석은 생략하고 이전 검수 기록을 참조한다. 신규 오류, 공통 모듈 변경, 원본 버전 변경, 구체적 회귀 위험이 발견되면 해당 영역까지 검수 범위를 확장한다. 기존 미해결 문제는 관련 수정 시 재검수한다. 기존 quick CI는 유지하며 전체 통합 검수/패키징은 누적 변경 및 병합 인수검증 등 필요한 시점에만 시행한다. 이전 일괄 GUI 절차는 최초 기준 검수 또는 필요한 통합 검수에 적용하며 매 수정마다 모든 영역을 반복하는 규칙이 아니다. 결과 보고는 수정 범위·실행한 검사·결과·새 오류·미확인 사항 위주로 간결하게 기록한다.
