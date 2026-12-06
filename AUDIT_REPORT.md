# HOI4 Map Editor 종합 검수 및 기술 감사

검수일: 2026-12-06 (한국 표준시). 대상: `7a7541c14c5c4c6d4903c05213a769e4e8ca70aa`, `feature/state-editor-base`.

## 1. 판정과 범위

**지도 기반과 일부 제한된 편집·출력은 실제 동작하지만, 현재 바닐라에서 인물·특성 저작을 정상적으로 사용할 수 없다. 통합 모딩 IDE의 완성 또는 게임 호환성 인수검증은 미완료다.** 이번 작업은 감사이며 기능·UI·의존성 코드를 수정하지 않았다.

100개 검수 단위의 결과는 정상 12, 부분 구현 72, 오류 발생 10, 미구현 4, 검증 불가 2다. UI만 구현 및 백엔드만 구현으로 단정한 항목은 각각 0개다. 문제 등록은 P0 0, P1 6, P2 14, P3 1, 합계 21건이다. 같은 원인에 의존하는 여러 기능 행과 문제 건수는 서로 다른 집계다. **P0 0은 모든 데이터 손실 가능성이 제거됐다는 뜻이 아니다.**

이 보고서에서 정상은 해당 행에 명시한 좁은 동작을 실제 설치 데이터 또는 실제 Windows GUI로 확인했다는 의미다. 부분 구현에는 의도적인 제한, 모델/네이티브 구현은 있지만 실제 GUI 전 과정을 실행하지 않은 경우가 포함된다. 정상 행도 엔진 검증을 뜻하지 않는다. 정적 조사, 합성 테스트, 바닐라 데이터 함수 실행, Chromium 픽스처, Windows WebView2 조작, 게임 실행 시도를 구분했다.

전수 목록은 `src` TypeScript 118개, `src-tauri/src` Rust 15개, 모델 테스트 파일 92개와 예제·설정·워크플로를 대상으로 작성했다. 규칙, HISTORY, 개발 로드맵, UI 수용 체크리스트, 지도·국가·이념·인물 연구, 최근 Git 이력을 확인했다. 모든 코드 행이나 모든 조합을 수동 검증했다는 주장은 하지 않는다. 주요 파서·카탈로그·트랜잭션·렌더러·IPC·내보내기 경로를 집중 조사하고 전체 기존 모델/Rust 테스트를 실행했다. 외부 모드 연구 저장소는 이번 감사에서 열지 않았다. 로컬 바닐라만으로 주요 문제를 재현할 수 있었다.

## 2. 환경과 출처

| 항목 | 확인값 |
| --- | --- |
| OS | Windows 11 Education, 10.0.26300, x64 |
| CPU / RAM | Intel Core i5-13500HX, 14코어/20논리 CPU, 물리 메모리 약 15.7 GiB |
| GPU | Intel UHD Graphics 및 NVIDIA RTX 4060 Laptop GPU 설치 |
| 실제 지도 렌더러 | ANGLE / Intel UHD / Direct3D11, WebGL 2 |
| Node / npm | 24.22.2 / 11.19.1 |
| Rust / Cargo | 1.100.1 / 1.100.1, MSVC Windows 빌드 |
| 프런트엔드 | TypeScript 6 계열, 설치된 Vite 8.4.1 |
| HOI4 | `Operation Postern v1.20.1.0.0fd1 (724a)`, rawVersion `1.20.1.0` |
| 버전 근거 | 설치 루트의 `launcher-settings.json`; exe의 일반 파일 버전으로 추정하지 않음 |
| 검수 앱 | 해당 소스에서 `tauri build --debug --no-bundle`로 새로 빌드한 실제 Tauri 실행 파일 |
| 실행 파일 SHA256 | `F21E342728B035F75141A44EB6A012AA5BBF04CAA0FBF988518766B99BCCDEF9` |
| 네이티브 화면 | 시작 시 약 802×631, 최대화 캡처 1536×816; 캡처 좌표와 물리 디스플레이 해상도를 동일시하지 않음 |
| 브라우저 픽스처 | Playwright 1.58.2, 설치된 Edge Chromium, headless 1280×720 |

경로는 `<GAME_ROOT>`(선택 설치), `<APP_DATA>`(앱 로컬 데이터), `<AUDIT_TMP>`(OS 임시 검수 폴더)로 표기한다. 개인 계정명·불필요한 절대 경로는 공개 증거에서 제외했다. 원본 게임 파일, 생성 지도, 모드 패키지, 원본 소스 본문은 커밋하지 않는다. 스크린샷은 오류/편집 UI만 잘라 보존했으며 지도와 에셋은 제외했다. 출력 결과 화면의 개인 경로는 가렸다.

## 3. 실제 데이터 재산출

| 대상 | 관찰 결과와 해석 |
| --- | --- |
| 원본 지도 | 5632×2048, 11,534,336픽셀 |
| 실제 프로빈스 | 13,413; 정의의 ID 0 같은 비표시 행과 구분 |
| 주 | 1,081, 주 멤버십 10,272개 |
| 전략 지역 | 304개 정의, 비어 있지 않은 지역 301, 빈 지역 3 |
| 멤버십 | 전략 지역에 실제 프로빈스 13,413개 전부 할당; 중복·누락·주가 여러 전략 지역에 걸침 검사 통과 |
| 국가 등록 | 439개: normal 364, dynamic 75; 등록 경로 문제 0 |
| 원본 인벤토리 | 허용된 23개 루트에서 5,641개 파일; 완전 해석 파일 수가 아님 |
| 인물 | TXT 232개 중 15개가 카탈로그 모델에서 파일 단위 제외; 수용된 정의·유일 ID 각각 5,067 |
| 제외 인물 블록 | 제외된 15개 파일에 직접 인물 블록 403개 존재. 5,067은 전체 원본 인물 블록 수가 아님 |
| 인물 자체 이슈 | 수용된 레코드 중 이름 진단 레코드 1개(`NOR_skule_storheil`); 33명이 아님 |
| GUI 인물 진단 | 33건 = 인물 파일 진단 15 + 부속 카탈로그 오류 3 + 모집/국가 역사 진단 15 |
| 군 특성 | 특성 루트가 있는 6개 파일에서 196개 레코드; 같은 폴더의 능력치 파일 7개는 다른 루트 |
| 철도 / 보급 / 특수 인접 | GUI 924 / 727 / 251 레코드; 엔진 유효 노선 수로 해석하지 않음 |
| 고문 슬롯 | 6종; political_advisor/high_command는 각각 관찰 정원 3 |
| 원본 문법 검사 | 선정한 13개 영역 TXT 2,311개에 실제 `parseScript` 적용; 실패 파일 6개 |

문법 실패 6개는 국가 역사 NOR 1, 중점 germany 및 TSR joint branch 2, 국민정신 SOV/persia/switzerland 3이다. 인물의 비ASCII ID나 특성의 하이픈 ID는 기본 문법 트리 생성 후 도메인 식별자 검증에서 실패한다. 이 둘을 같은 파싱 단계로 분류하지 않는다. 인벤토리의 233개 Characters 파일 중 TXT는 232개인 차이도 구분했다.

## 4. 기능별 검수표

증거 표기: **정** 정적 코드 확인, **합** 기존 합성 테스트, **바** 실제 바닐라 함수/파일 검증, **GUI** 실제 Tauri/WebView2 조작. 각 행의 상태는 기능 전체의 무제한 지원을 뜻하지 않는다.

### 지도: M01–M31

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| M01 | 저장된 설치 경로에서 바닐라 로드 | 정상 | GUI+바; 저장 경로 사용, 최초 폴더 피커 경로는 이번에 실행하지 않음 |
| M02 | 정확한 원본 벡터/RGB 커버리지 | 정상 | 바; 11,534,336픽셀 전부 일치, 겹침/누락/중복 검사 |
| M03 | 주·전략 지역 멤버십 읽기 | 정상 | 바; 전체 실제 ID를 검사한 기존 native audit 예제 실행 |
| M04 | 전체 지도 WebGL 2 표시 | 정상 | GUI; Intel ANGLE, 13,413 프로빈스 표시 |
| M05 | 확대 및 지도 이동 | 정상 | GUI; +로 100→125%, drag 이동, 경계 표시 관찰. 연속 프레임 성능 보증 아님 |
| M06 | 정확한 선택/검색/hover | 부분 | 정+합; 원본 픽킹 보존 설계, 모든 배율·경계 클릭 GUI 미실행 |
| M07 | SVG fallback 및 양 렌더러 동등성 | 부분 | 정+합; GPU 실패 사유·fallback 구현, 실제 강제 context loss 비교 미실행 |
| M08 | 주/국가/지역/지형/대륙 지도 모드 | 부분 | 정+합; 모든 모드 실제 GUI 순회 미실행 |
| M09 | 경계 계층/불가침/특수 링크 | 부분 | 정+합+GUI 기본 표시; 전 상태 렌더러 동등성 미검증 |
| M10 | 수량 등급·범례·시설 마커 | 부분 | 정+합; 분포·부재/0/미해석 구분, 전체 시각 비교 미검증 |
| M11 | 주 인구/보급 등 기본 수치 | 부분 | 정+합; 제한된 직접 할당, 실제 편집·출력 미실행 |
| M12 | 정의 기반 주 자원 | 부분 | 정+합; 고유 정의·소수·명시적 제거, 프로빈스 자원 아님 |
| M13 | 주 시설/공장/기반시설 | 부분 | 정+합; 정적 상한과 게임 유효 건설 용량 구분 |
| M14 | 프로빈스 시설 | 부분 | 정+합; 멤버십·스코프 검증, 모델 배치 자동 생성 없음 |
| M15 | 주 분류/상한 계수 | 부분 | 정+합; 원본 정의 기반, 실효 건설 용량 시뮬레이션 없음 |
| M16 | 소유/통제/핵심/영유권 | 부분 | 정+합; 미날짜 직접 효과, 북마크 시뮬레이션 아님 |
| M17 | 승점/승점명 | 부분 | 정+합; 직접 VP와 별도 현지화, GUI 전 과정 미실행 |
| M18 | 주/전략 지역 현지화 | 부분 | 정+합; 고유 표준 키/plain 이름 제약 |
| M19 | 주 날짜 역사 블록 | 부분 | 정+합; 직접 날짜 블록 및 달력 검사, 임의 효과 의미 검증 없음 |
| M20 | 기존 주 사이 프로빈스 이동 | 부분 | 정+합; VP/시설 동반, 광역 참조·연결성 완전 검증 없음 |
| M21 | 주 생성/복수 프로빈스 분할 | 부분 | 정+합; 비어 있지 않은 잔여 주, 원자적 journal, 실제 게임 미검증 |
| M22 | 주 병합/삭제 | 부분 | 정+합; 최고 활성 ID 등 제한, 임의 중간 ID 삭제 아님 |
| M23 | 기존 프로빈스 지형/대륙 | 부분 | 정+합; ID/RGB/type/coast 유지 |
| M24 | 내륙 픽셀/경계 및 통합 geometry 재생성 | 부분 | 정+합; 희소 제한, 해안·신규 ID 변경 분리 |
| M25 | 신규 내륙 프로빈스 | 부분 | 정+합; 세션 하나·검증된 계획·max+1·참조 제한 |
| M26 | 원본 프로빈스 병합 | 부분 | 정+합; 깨끗한 세션/최고 ID/같은 주·지역 등 제한 |
| M27 | 전략 지역 속성/이름 | 부분 | 정+합; 직접 scalar·표준 현지화 키 |
| M28 | 전략 지역 멤버십/생성/병합/기후 | 부분 | 정+합; 육지는 주 단위, ordered weather period, 엔진 의미 미검증 |
| M29 | 철도/보급/인접/통행 규칙 편집 | 부분 | 정+합+바 로드; 합법적 바닐라 예외와 임의 복합 규칙 전부 지원 아님 |
| M30 | terrain/height/rivers/trees/cities | 부분 | 바 5종 decode 통과+합; 페인트/restore/출력 GUI 전 과정 미실행 |
| M31 | 건물/unitstack/weather/ambient/city 배치 | 부분 | 정+합; 좌표·소속 검증, 3D/자동 높이/전체 배치 의미 없음 |

### 국가: C01–C25

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| C01 | 국가 태그/정의 카탈로그 | 정상 | GUI+바; 439개, 등록 경로 진단 0 |
| C02 | normal/dynamic 분류 | 부분 | 바+합; 364/75 구분, 신규 동적 국가 생성은 별도 미구현 |
| C03 | 직접 수도 편집/진단 | 부분 | 정+합+바; NOR 문법 불균형과 PRC 조건부 set_capital 구분 필요 |
| C04 | ruling party/선거/안정/전쟁 지지도 | 부분 | 정+합; 직접/지원 날짜 값, 시나리오 계산 없음 |
| C05 | 인기도 및 선거 날짜 | 부분 | 정+합; 명시적 총합 100 정책, 자동 재분배 없음 |
| C06 | 연구/수송선/정치력/군 경험 초기값 | 부분 | 정+합; 지원 직접 효과에 한정 |
| C07 | 초기 기술 참조 | 부분 | 정+합+바 문법 읽기; 실제 Apply/native 출력 미실행 |
| C08 | 초기 국민정신 참조 로드 | 오류 | 바; SOV/persia/switzerland 파일로 전 카탈로그 로드 중단 경로, AUD-05 |
| C09 | OOB 참조/제한된 육군 복제 | 부분 | 정+합; 해·공군/장비/임의 편제 전체 복제 아님 |
| C10 | 직접 인물 모집 참조 | 부분 | 정+합+바; 비ASCII·동적 참조·날짜/조건 제약 |
| C11 | 기존 국가 날짜 역사 | 부분 | 정+합; 지원 직접 scalar 위주, 일반 파일 편집기 아님 |
| C12 | 영토/핵심/영유권 일괄 변경 | 부분 | 정+합; 하나의 배치 journal, 종속관계 시뮬레이션 없음 |
| C13 | 기존 국가 plain 이름 수정 | 정상 | GUI Apply 및 3파일 native 패키지 확인; English AFG 기본 키 1건만 실제 출력 |
| C14 | 국가명 표시 및 변형 이름 | 부분 | GUI+바; normal 39개에 TAG 기본 키 없음, 변형 키가 있어도 태그 표시 |
| C15 | 중앙 RGB/지도 색상 | 부분 | 정+합; 공유 개별 정의와 분리, GUI 출력 미실행 |
| C16 | 문화/2D 문화 | 부분 | 정+합; 관찰된 식별자/공유 정의 보호 |
| C17 | 3크기 국기/변형 | 부분 | 정+합; TGA 등 제한된 자산 흐름, 전체 그래픽 관리 아님 |
| C18 | 독립 국가 생성 | 부분 | 정+합+GUI 진입 버튼; native 생성 전체 절차 미실행 |
| C19 | 선택 템플릿 기반 생성/복제 | 부분 | 정+합; 지원 초기값·자산·인물·육군 일부, 깊은 종속 복제 아님 |
| C20 | 생성 국가 재설정/복수 초안 | 부분 | 정+합; 충돌/영토 preflight, 실제 여러 국가 생성 미실행 |
| C21 | 세션 국가 삭제 | 부분 | 정+합; 생성한 draft 제거, 원본 국가 삭제와 구분 |
| C22 | draft 태그 변경 | 부분 | 정+합; 계획 재생성과 참조 제한 |
| C23 | 원본 국가 태그 변경 | 부분 | 정+합; 독립 패키지, lexical blocker·명시적 유지 결정, 무제한 rename 아님 |
| C24 | 임의 원본 국가 완전 삭제 | 미구현 | 제한/보류 상태; 전체 참조·속국/이벤트/자산 이관 포함 CRUD 없음 |
| C25 | 범용 내전/동적 국가 생성·활성화 | 미구현 | 제한된 인물 전달 이벤트와 전체 국가 lifecycle은 다름 |

### 이념: I01–I10

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| I01 | 원본 이념 그룹 탐색 | 정상 | GUI+바; 원본 4개 그룹 표시 |
| I02 | 하위 이념 이름 표시 | 부분 | GUI+정; 원본 행 이름을 빈 문자열로 만드는 모델, AUD-09 |
| I03 | 원본 그룹/타입 RGB | 부분 | 합+바 실제 파일 patch/재파싱 성공; GUI Apply/native 출력 미실행 |
| I04 | 새 이념 그룹 | 부분 | 정+합; 충돌·본래 그룹과 타입 구분 |
| I05 | 기존 그룹에 타입 추가 | 부분 | 정+합; 원본 타입의 임의 CRUD 아님 |
| I06 | 이념 규칙 | 부분 | 정+합; 고정 지원 boolean 필드 |
| I07 | 이념 모디파이어 | 부분 | 정+합; 지원 키·스코프·숫자 문법만 |
| I08 | AI/외교 속성 | 부분 | 정+합; 직접 필드, 실행 결과 시뮬레이션 없음 |
| I09 | 현지화/세력명 | 부분 | 정+합; plain 이름·지원 파일·추가 규칙 |
| I10 | 원본 이념 아이콘 조회/교체 | 오류 | GUI+바; unrelated GFX 불균형으로 전체 조회 실패, AUD-07 |

### 인물: H01–H14

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| H01 | 원본 인물 탐색/역할/모집 목록 | 부분 | GUI+바; 5,067개 표시하지만 403개 원본 블록 제외 |
| H02 | 독립 인물 생성 | 오류 | GUI; 버튼 disabled, 전역 catalogReady false, AUD-03 |
| H03 | 원본 이름/성별/스킬 수정 | 오류 | GUI; 오카다를 포함해 전체 편집 gate 차단 |
| H04 | 기존 역할 추가/제거 | 오류 | GUI gate+정+합; 모델 구현이 있어도 현재 바닐라 UI 접근 불가 |
| H05 | 신규 정치 고문 역할/직책 참조 | 부분 | 정+합; 전역 인물 생성 차단 상태에서 실제 Apply 미실행 |
| H06 | 신규 군 지도자 역할/스킬 | 부분 | 정+합; 병종·스코프·스킬 제한 |
| H07 | 과학자/전문화/trait | 부분 | 정+합; 기존 과학자 전체 CRUD/새 전문화 아님 |
| H08 | 템플릿 인물 복제 | 부분 | 정+합; 허용 역할/식별자, 자산·종속 전체 복제 아님 |
| H09 | 원본/생성 국가에 초기 모집 | 부분 | 정+합; 독립 인물 one-country 정책, 동적 모집 전체 아님 |
| H10 | 이벤트 기반 국적 전달/내전 이탈 | 부분 | 정+합; triggered-only 생성, 일반 이벤트 편집·자동 실행 없음 |
| H11 | 신규 6슬롯 초상화 및 DDS 입력 | 부분 | 정+합; legacy BC1/2/3 등 제한, 실제 게임 표시 미검증 |
| H12 | 조건/효과/AI/중점 참조 | 부분 | 정+합+바 catalog 오류; bounded grammar이며 전체 Clausewitz 아님 |
| H13 | 원본 초상화/trait 목록 교체 | 오류 | GUI 전역 gate+정+합; 원본 자체 필드가 있어도 UI 차단 |
| H14 | 임의 원본 인물 삭제/일반 역할·효과 CRUD | 미구현 | 보수적 일부 역할 lifecycle과 다름 |

### 특성/직책: T01–T06

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| T01 | 국가 지도자·고문 특성 탐색 | 오류 | GUI 0/0, 하이픈 ID로 전체 로드 실패 |
| T02 | 국가 지도자·고문 특성 생성 | 오류 | GUI disabled; 지원 모디파이어 draft 코드는 존재 |
| T03 | 군 지도자 특성 탐색 | 오류 | GUI 0/0, 앞단 국가 trait 오류와 뒤의 ability-file 오류 모두 존재 |
| T04 | 군 trait 생성/해제/성장/아이콘 | 오류 | GUI disabled; 모델/native 지원분과 실제 가용성 구분 |
| T05 | 고문 직책 원본 탐색 | 정상 | GUI+바; 6슬롯과 정원 표 확인 |
| T06 | 고문 분류/슬롯 생성·확장 | 부분 | 정+합; 세션 draft 하나, 게임 GUI·현지화 자동 생성 없음 |

### 공통: S01–S14

| ID | 기능 | 상태 | 증거 및 제한 |
| --- | --- | --- | --- |
| S01 | 원본 인벤토리·탐색 UI | 정상 | GUI+바; 5,641개, 검색/분류 UI와 진단 확인; 전체 native 파일 탐색은 아님 |
| S02 | UTF-8/BOM/원문 읽기 | 부분 | 바 주요 5영역 614 TXT 모두 UTF-8; 모든 확장자·인코딩 해석 보증 없음 |
| S03 | span 편집·미지원 원문 보존 | 부분 | 정+합; 미지원 파일 전체 파싱 실패가 정상 필드 편집도 차단 |
| S04 | 프로젝트 저장/재열기/자동 복구 | 미구현 | ProjectFiles는 메모리 모델, 영속 프로젝트 연결 없음 |
| S05 | source layer/replace_path 모델 | 부분 | 정+합; 모델 존재, 임의 whole-mod import·DLC 유효 합성 UI 없음 |
| S06 | shared journal/Undo/Redo | 부분 | 합+GUI 메뉴·stale 전환; 변경값 재수화 전체 검증 미실행 |
| S07 | 작업 탭/검색·선택 유지 | 부분 | 합+GUI; 필터 후 속성 유지, cross-domain edit/undo 후 명시적 reload |
| S08 | 메뉴·6개 도메인 작업 영역 | 정상 | GUI; 지도/국가/이념/인물/직책/두 trait 화면 진입 확인 |
| S09 | 키보드·필수 필드 reveal·참조 선택 | 부분 | 합+Chromium 픽스처; 모든 WebView2 키보드 경로 아님 |
| S10 | 한국어/영어 UI 및 콘텐츠 언어 분리 | 부분 | GUI 실제 전환; 동적 요약/Category ID 등 영문 잔존 |
| S11 | 정확한 두 목표 해상도·모든 editor layout | 검증 불가 | native 캡처 크기가 목표 두 해상도와 다름; 대표 상태만 검수 |
| S12 | native 모드 패키지 생성 | 정상 | GUI+바; 국가명 1건, 별도 3파일·BOM·descriptor 확인 |
| S13 | stale 원본/실패 정리/경로 안전 | 부분 | 정+합+실제 원본 hash; disk-full/강제 종료/동시 호출 미검증 |
| S14 | 실제 HOI4 mod 로딩/동작 | 검증 불가 | 격리 실행 시도, 대상 창·격리 로그·모드 적용 증거 확보 실패 |

## 5. 문제 목록과 재현·원인

### AUD-01 · P1 · 국가 특성 식별자 제약이 전체 로드를 중단

재현: Load vanilla → Country traits. `Unsupported country leader trait definition`, 0/0 및 Create trait disabled. `<GAME_ROOT>/common/country_leader/taog_traits.txt:859`의 하이픈 포함 `AST_standard-bearer`가 원인이다. 같은 ID가 원본 중점에서도 참조된다. 나머지 3개 파일은 각각 1,862/93/95개를 반환하지만 한 파일의 예외로 전체 목록이 비워진다.

위치: `src/character-advisor.ts:9,34–39`의 ASCII 영숫자/밑줄 전용 `ident`, `src/vanilla.ts:292`의 `loadAdvisorTraits`, `src/country-trait-browser.ts` 로드 catch. 이는 원본에 trait가 없는 문제가 아니라 **도메인 파서 정책과 오류 격리의 문제**다. 해당 ID의 게임 허용 여부 자체를 이번 게임 실행으로 확정한 것은 아니다. [화면](docs/audit/2026-12-06/country-traits-error.png).

### AUD-02 · P1 · 군 trait가 국가 trait와 잘못 결합되고 ability 파일도 trait로 가정

재현: Unit leader traits에서도 AUD-01과 동일한 오류/0개가 먼저 발생한다. `src/vanilla.ts:317`은 `loadAdvisorTraits()` 성공 뒤에만 군 trait를 로드한다. 별도 바닐라 함수 검증에서는 `00_attack_skills`, `00_coordination_skills`, `00_defense_skills`, `00_logistics_skills`, `00_maneuvering_skills`, `00_planning_skills`, `00_skills` 7개 파일에 `leader_traits`가 없어서 `Expected unique unit leader traits root`가 발생한다. `src/unit-trait-create.ts:25–27`, `src/vanilla.ts:288`, native `src-tauri/src/mod_export.rs:1432–1447`도 폴더 단위 가정을 사용한다.

국가 trait 한 곳만 수정해도 군 trait가 정상화된다고 결론내릴 수 없다. 원본 6개 실제 trait 파일의 총 196개는 각각 읽을 수 있다. [화면](docs/audit/2026-12-06/unit-traits-error.png).

### AUD-03 · P1 · 비ASCII 인물 한 명으로 파일 전체가 제외되고 모든 원본/신규 인물 편집 차단

재현: Characters → Create character disabled. `JAP_keisuke_okada` 검색 → 결과를 명시적으로 선택 → Edit → `No editable fields for this selection`.

`src/character-catalog.ts:8,11–14`가 accented ID를 거부한다. COL의 `COL_alfonso_lópez_pumarejo`, CHL 등의 ID가 해당한다. `characterCatalog`의 파일 단위 catch 때문에 **15개 파일의 403개 직접 인물 블록 전체**가 목록에서 빠진다. `src/character-browser.ts:88`의 `catalogReady = ... && !errors.length` 때문에 관련 없는 JAP 원본 편집 및 새 인물 생성까지 막힌다(`:73,77,81`). 실제 오카다 원본에는 이름/초상화/trait 등 편집 가능 필드 9개가 모델에서 반환되며 자체 catalog issue는 0개다. 오카다의 정의가 미지원이라서 필드가 없는 것이 아니다.

모집 참조 식별자 제한은 같은 종류의 비ASCII 국가 역사 14개에서 추가 오류를 만든다. NOR의 문법 오류 1개는 별도 원인이다. [인물 진단](docs/audit/2026-12-06/character-catalog-diagnostics.png), [오카다 편집](docs/audit/2026-12-06/okada-edit-unavailable.png).

### AUD-04 · P1 · 중점 참조 카탈로그의 문법·ID 가정 불일치

바닐라 `focusDefinitionIds` 파일별 적용 시 5개 파일이 실패했다. australia_taog/ethiopia/horn_of_africa는 허용 ID 정책, germany는 `:18694`의 `[?…]` 동적 값 중 `?` 토큰 처리, TSR joint branch는 괄호 불균형이다. 기본 `parseScript` 실패 파일은 이 중 뒤의 2개다. `src/script-document.ts:11`의 토큰 정규식이 unquoted `?`를 소비하지 못하며, `src/focus-catalog.ts:4`는 ID를 좁게 제한한다. `src/vanilla.ts:277`의 `loadFocusIds`가 파일 하나의 오류를 전체 실패로 올린다. GUI 인물 진단에 National focus IDs 오류가 포함된다.

조건부/변수 구문을 임의로 제거하거나 안전한 구문이라고 자동 승인하면 안 된다. 정확한 문법 수용, 원문 보존, 불완전 참조 표시를 분리할 필요가 있다.

### AUD-05 · P1 · 국민정신 참조 카탈로그가 바닐라 전체에서 성립하지 않음

`common/ideas/SOV.txt`, `persia.txt`, `switzerland.txt`에 `parseScript`가 `Unclosed script block`을 반환했고 독립 brace scan도 각각 +1이었다. `src/country-initial-refs.ts:9–16`의 `referenceCatalog`는 각 파일을 완전히 파싱하므로 국가 초기 add_ideas 선택 로드가 중단되는 경로다. 실제 함수 검증과 연결 코드로 확인했으며 해당 GUI 버튼을 누른 재현까지 완료하지는 않았다. 원본 구문 불균형과 **독립적인 정상 파일을 전부 포기하는 앱 정책**은 구분한다. 엔진의 회복 파싱 여부는 미검증이다.

### AUD-06 · P1 · 편집 프로젝트 영속 저장/재열기 부재

`src/project-files.ts`는 메모리 overlay와 undo 모델이다. 현재 앱은 별도의 프로젝트 저장/열기 IPC나 journal 직렬화·복원 UI가 없다. `beforeunload` 경고는 `src/vanilla.ts:1732`에 있지만 프로세스 종료/오류 이후 복구 수단은 아니다. `readme.md`도 session-based draft임을 명시한다. native mod export를 편집 프로젝트 저장으로 오인해서는 안 된다. 강제 종료로 실제 사용자 데이터 손실을 유발하는 실험은 하지 않았다.

### AUD-07 · P2 · 무관한 GFX 불균형으로 원본 이념 아이콘 조회 전부 실패

재현: Ideologies 진입 → `Original sprite scan unavailable: Unbalanced GFX script`. 실제 interface 전체 brace scan에서 `interface/powerbalanceview.gfx` 하나만 최종 depth +1이었다. `src-tauri/src/mod_export.rs:711–724`의 `original_icon_slots`가 모든 GFX를 순회하며 어떤 파일이든 불균형이면 전부 Err를 반환한다. 파일명/행 정보 없이 실패해서 원인 추적도 어렵다. 이념 그룹 4개는 계속 보이며 다른 편집 전체가 실패했다고 단정하면 안 된다. 원본 파일을 자동 수정하지 않았다. [화면](docs/audit/2026-12-06/ideology-gfx-error.png).

### AUD-08 · P2 · 국가명 표시가 TAG 기본 키만 수용

`src/map-details.ts:26`의 `countryNames`는 정확히 세 글자 키만 수용하고, `src/vanilla.ts:396,410`은 기본 countries 파일 위주로 읽는다. 바닐라 normal 등록 364개 중 39개는 그 파일의 TAG 기본 키가 없어 태그로 표시된다. ABK/AFA/ALT는 같은 파일에 이념 변형 키가 실제 존재한다. dynamic 75개의 기본 이름 부재는 그와 별도로 취급해야 한다. 특정 북마크·정권명을 임의로 확정하지 않고, 변형 이름을 탐색 가능한 표시 모델이 필요하다. 게임 현지화 파일 전체가 누락됐다는 결론은 틀리다.

### AUD-09 · P2 · 원본 하위 이념 이름을 빈 값으로 생성

재현: democratic 선택 → Overview의 conservatism/liberalism/socialism/populism Name 열 모두 `—`. `src/studio-ideology-model.ts:8`이 원본 subtype의 `name:''`를 고정 생성한다. `src/ideology-browser.ts`의 `renderOverview`는 빈 이름을 `—`로 표시하며 현지화 조회를 하지 않는다. 데이터 원본의 이름 부재 여부를 확인하기 전에 UI 모델이 이미 값을 버린다. [화면](docs/audit/2026-12-06/ideology-subtype-names.png).

### AUD-10 · P2 · NOR/PRC 수도 진단이 서로 다른 원인을 구분하지 못함

NOR 원본 국가 역사에 독립 brace scan +1, `countryScalar`는 Unclosed block을 반환했다. PRC는 직접 `capital` 자체가 없고 DLC 조건부 `set_capital={state=…}`을 사용한다. `src/map-details.ts:18–24`의 `capitalDefinition`은 두 경우 모두 `Missing, ambiguous or invalid direct capital`로 요약한다. PRC를 잘못된 게임 데이터라고 판정해서는 안 된다. 직접 수도 편집을 비활성화하는 제한은 타당하지만 원인 표시가 불충분하다. [진단 화면](docs/audit/2026-12-06/source-capital-diagnostics.png).

### AUD-11 · P2 · 인물 진단 33건과 편집 차단 사유의 설명 부족

`src/character-browser.ts:89`는 파일/부속 카탈로그/모집 오류를 하나의 `errors.length`로 표시한다. 수용 레코드의 issues 수나 제외 인물 수와 다르다. 오카다 Edit의 일반 빈 상태 문구는 전역 catalogReady false라는 원인을 설명하지 않는다. 사용자는 선택 인물이 지원되지 않는 것으로 오해할 수 있다. 버튼에 필요한 선행 조건, 제외 파일·레코드 수와 부속 카탈로그 실패를 분리해 보여야 한다.

### AUD-12 · P2 · 긴 리스트·기능 탭·전체 workspace 스크롤의 사용성

최대화 국가 화면 12개 기능 탭, 이념 11개 기능 탭이 관찰됐고 이념 Raw source 탭은 다음 줄로 넘어갔다. 인물·국가 목록에는 긴 ID가 잘리며 오른쪽 상세 영역은 넓은 빈 공간과 원시 텍스트 요약을 보인다. 인물 화면에는 목록 내부와 workspace 바깥 세로 스크롤이 함께 있다. 약 802×631로 돌아온 고문 직책 화면에서는 작업 탭의 가로 스크롤과 본문 세로 스크롤, 좁은 탐색 라벨 줄바꿈도 확인했다. `src/studio-components.ts`의 `editorLayout`, `src/styles.css` studio/editor 규칙, 각 browser의 고정 list size가 관련된다. 모든 작은 화면이나 모든 editor에서 같은 문제라고 일반화하지 않는다. 정확한 두 목표 해상도 비교는 남아 있다. [작은 창](docs/audit/2026-12-06/small-editor-layout.png).

### AUD-13 · P2 · 한국어 UI의 동적 문자열 잔존

실제 한국어 전환 시 상단·탐색·주요 버튼은 번역되지만 인스펙터의 `Buildings definition blocks`, `Resources definition blocks`, `Adjacency rules definition blocks`, 직책의 `Category ID`, 원본 인벤토리 문장 등은 영어다. native 스크립트 키를 번역하지 않는 것은 정상이며, 여기서 지적하는 것은 설명용 UI chrome이다. `src/vanilla.ts`의 sourceSummary/inspector 메시지, `src/advisor-category-browser.ts`, `src/atlas-i18n.ts`를 대조해야 한다. [화면](docs/audit/2026-12-06/korean-inspector-labels.png).

### AUD-14 · P2 · 내보내기 설명이 실제 지원 범위와 다름

국가 이름만 내보냈는데 대화상자 제목은 `Export changed state files`, 본문은 base state overrides only였다. `src/vanilla.ts`의 exportDialog 초기 텍스트는 국가/이념/인물 등 합쳐진 native payload와 맞지 않는다. 패키지 자체의 실제 관찰 결과는 성공이었다. [화면](docs/audit/2026-12-06/country-export-result.png).

### AUD-15 · P2 · 일반 소스·자산 편집 fallback과 전체 도메인 CRUD 부재

native inventory는 allowlist로 한정된다(`src-tauri/src/vanilla_sources.rs:4`). 원본 탐색기는 read-only다. 중점/일반 이벤트/결정/국민정신/기술/AI/규칙/오디오/GUI/일반 자산에 대한 독립적인 완전 편집기가 없다. 인물 전달 이벤트 출력이나 중점 ID 읽기를 일반 이벤트·중점 저작 기능으로 세면 안 된다. 광범위한 인벤토리는 읽기 능력이며 최종 제품의 end-to-end 지원과 다르다.

### AUD-16 · P2 · 자동화가 실제 바닐라 실패 입력을 놓침

432개 TS 및 130개 Rust 테스트가 모두 통과했지만 AUD-01–05/07은 실제 데이터에서 재현됐다. 현재 CI의 브라우저 검사는 `tests/ui-smoke.html` 위에 합성 DOM·공통 컴포넌트를 조립한다. 실제 `mountCharacterBrowser` 전체 vanilla load, 모든 native IPC, 파일 탐색, source precedence, 게임 로딩을 대신하지 못한다. 문법·ID 분포·unrelated malformed file을 포함한 **작은 합성 회귀 케이스**와 설치 데이터 opt-in smoke가 필요하다. 줄/분기 커버리지 백분율은 측정하지 않았다.

### AUD-17 · P2 · 종속성 검증은 제한된 typed/lexical 기반

`country_dependencies.rs`, `country_rename.rs`, `country-lifecycle.ts` 및 structural operation의 차단 조건은 보수적 lexical 후보·알려진 참조에 의존한다. 원본 국가 arbitrary deletion, 구조 변경 후 모델·철도·보급·스크립트의 완전 자동 이관은 제공하지 않는다. 알려지지 않은 참조가 없다는 보증이 아니다. 테스트 통과가 완전한 의미 그래프를 증명하지 않으며, 제한을 제거하는 단순 패치는 부적절하다.

### AUD-18 · P3 · 큰 결합 모듈과 lint 부채

`src/vanilla.ts` 약 271 KB, `src/country-browser.ts` 약 86 KB, `src-tauri/src/mod_export.rs` 약 2,900행에 여러 도메인이 결합돼 있다. native export IPC는 많은 optional payload를 받는다. Clippy는 exit 0이지만 lib 104개, lib test 106개(중복 포함)의 경고를 보고했다. 복잡한 타입·인자 수, else-if 형태, 불필요 import/dead code 등이 포함된다. 이번 감사에서는 정리·분할·포맷 변경을 하지 않았다. 누수나 성능 저하를 이 사실만으로 단정하지 않는다.

### AUD-19 · P2 · 성능 합격 근거가 부족

이벤트 기반 camera frame, immutable mesh batching/culling, hover throttle, GPU dispose는 구현돼 있다. 하지만 전체 세계 연속 pan/zoom p50/p95/p99, shader GPU 시간, renderer parity, 장시간 메모리 추세는 이번에 측정하지 못했다. UI `CPU ms`와 프레임 간격은 GPU 완료 시간/FPS 보증이 아니다. 최초 cold import와 cache hit 로드도 분리된 벤치마크가 없다. 개발 기록의 성능 목표를 실제 달성 결과로 대체하면 안 된다.

### AUD-20 · P2 · 게임 인수검증 공백

국가명 1건 패키지를 `<AUDIT_TMP>/game-user/mod`에 복사하고 별도 dlc_load 설정으로 실제 `hoi4.exe`를 실행했다. 최종 시도는 `-debug -userdir=<AUDIT_TMP>/game-user -windowed`, 약 109.6초 관찰 후 검수 프로세스만 종료했다. 대상 창과 해당 임시 폴더의 로그가 확인되지 않았다. 시작 인자 구성의 첫 시도 오류는 수정 후 재시도했다. 실행 경로·사용자 환경·Steam/런처·userdir 적용 여부를 확정하지 못했고 게임 오류라고 단정하지 않는다. 게임 성공, 모드 로딩, 변경 이름 적용, error.log 정상을 전혀 확인하지 못했다.

### AUD-21 · P2 · 출력 실패/강제 종료에 대한 원자성 검증 부족

`src-tauri/src/mod_export.rs:2257–2284`는 새 패키지 폴더를 만들고 create_new/write/sync 후, 정상적으로 Err가 전달되면 remove_dir_all을 시도한다. 기존 파일 overwrite 방지와 검증 후 쓰기는 장점이다. 다만 프로세스 중단에는 closure cleanup이 실행되지 않으며 cleanup 실패도 무시한다. staging 디렉터리의 완성 후 rename 방식은 아니다. **불완전 출력의 실제 발생을 이번에 재현한 것은 아니다.** disk-full, write 실패, 중간 강제 종료, 동시 내보내기 실패 주입과 복구 확인이 필요하다. 원본 게임 손상 관찰은 없었다.

## 6. 파서·모델·안전성 평가

- `parseScript`는 순서·반복 키·주석 사이 source span·날짜·중첩 블록·인용 문자열·비교 연산자·tagged value를 보존하는 트리다. 구문 트리가 곧 게임 의미 해석기는 아니다. unquoted 동적 값, 도메인별 ID, 함수별 정규식과 native tokenizer가 서로 다른 허용 범위를 갖는다.
- 주요 5영역 614 TXT를 fatal UTF-8 decode한 결과 잘못된 UTF-8은 0개였다. character 2개, country history 336개에는 BOM이 있었다. 그 표본의 CRLF 파일은 0개였다. BOM/CRLF 보존의 합성 회귀 테스트와 실제 입력 관찰을 구분한다.
- 관찰된 괄호 불균형은 NOR/SOV/persia/switzerland +1, TSR joint branch -1, powerbalanceview.gfx +1이다. 주석/문자열을 제외한 독립 scan으로 대조했다. 원본 설치의 lexical 관찰이며 엔진 부적합 판정이 아니다. 바닐라 자동 복구·자동 정규화를 하지 않았다.
- 인물/특성/중점/ideas의 한 파일 실패가 다른 정상 레코드 및 전역 편집 조건에 번진다. catalog completeness, unique identity, display availability, bounded edit eligibility는 분리할 필요가 있다. 정상 필드가 있다고 source integrity 검증을 건너뛰어서는 안 된다.
- Rust read 경로는 허용 루트·canonical containment·크기 제한을 검사하고 다수 IPC는 spawn_blocking을 사용한다. native export는 핀된 source fingerprint 및 변경 파일 원문 비교, 각 도메인의 재구성과 identity/path 충돌 검사를 수행한다. 이 방어는 긍정적이지만 실제 fault injection이나 모든 악성 IPC payload 증명은 아니다.
- 실제 GUI 편집/출력 및 게임 실행 시도 전후 `map`, `history`, `common`, `localisation`, `interface` 기존 파일 7,513개의 SHA256을 비교해 변경 0개를 확인했다. 초기 read-only load 이후 baseline을 만들었으므로 최초 로드 이전 상태, 다른 설치 트리, 새로 생긴 파일의 부재까지 증명하지는 않는다.
- 국가명 테스트는 설치에 쓰지 않고 `<APP_DATA>/exports`에 새 패키지를 만들었다. 108바이트 외부 .mod, 57바이트 descriptor, 41바이트 English replace 현지화 파일로 구성됐고 BOM은 EF-BB-BF였다. gameplay 값·지도·국기 자산은 포함하지 않았다. 게임에 실제 적용됐다는 뜻은 아니다.
- Undo→Redo→Undo를 실제 메뉴로 조작했다. Undo/Redo 활성 상태 반전과 stale workspace 차단을 관찰했다. 다시 로드한 모든 원본/현재 필드 값의 UI 비교는 완료하지 않았다. 현재 상태 모델·공통 검증 픽스처는 통과했지만 완전한 Undo/Redo GUI 인수검증은 남아 있다.

## 7. 빌드·자동화·실행 결과

| 검사 | 실제 결과 | 한계 |
| --- | --- | --- |
| `node --experimental-strip-types --test` | 432 passed, 0 failed/skip, 약 3.34초 | 합성 모델 테스트; 실제 vanilla 전체 GUI 아님 |
| `npm run build` | 성공, TS 타입 검사 포함 | JS 623.05 kB / gzip 185.01 kB; 500 kB chunk 경고 |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml` | lib 130 passed, 0 failed; main/doc 0개, test 실행 0.21초 | 합성 native 테스트. 예제는 빌드됐으나 예제 `#[test]` 전체 별도 실행은 하지 않음 |
| `cargo check --locked --manifest-path src-tauri/Cargo.toml` | 성공, 약 0.76초; lib 경고 2 | 경고 없는 빌드 아님 |
| `cargo clippy --locked --all-targets --manifest-path src-tauri/Cargo.toml` | 성공(exit 0), 약 49.54초; 다수 경고 | `-D warnings`를 사용하지 않았으므로 lint clean 판정 아님 |
| `npm exec -- tauri build --debug --no-bundle` | 성공, native 빌드 45.44초 | release 최적화/새 NSIS installer는 로컬에서 빌드하지 않음 |
| 새 debug exe 실행 | 실제 Windows/WebView2 GUI 성공 | 원본 연결·대표 도메인과 특정 편집만 검수 |
| 기존 UI smoke runner | Edge Chromium headless 1280×720에서 성공, pageerror assert 통과 | 임시 복사본에서 import 절대 URL과 `channel:'msedge'`만 교체. 원본 코드/lock 무변경. 최초 임시 import 경로 오류 수정 후 실행 |
| `audit_vanilla.exe <GAME_ROOT>` | 전체 멤버십 검사 성공, 약 21.18초 | read-only native 데이터 검사; 엔진 검사 아님 |
| 실제 바닐라 script/catalog 검사 | 2,311파일 parser, 별도 도메인 catalog/encoding/GFX 조사 | 범용 parser의 모든 파일/구문 완전 지원 아님 |
| 기존 cache 벡터 vs 현재 provinces.bmp | exactGrid 전체 11,534,336픽셀 성공 | cache를 신뢰만 한 것이 아니라 실제 현재 RGB와 전수 비교 |
| 환경 레이어 decode | 5종 성공 | 페인트·모든 native 출력의 GUI 검수 아님 |
| 국가명 Apply/native export | 성공, 출력 3파일·BOM 확인 | 국가/이념/인물 복합 패키지 전체를 검증한 것은 아님 |
| 실제 게임 프로세스 실행 | 시도; usable GUI/격리 로그 확보 실패 | 게임 호환성 미검증 |
| 대상 커밋 GitHub Actions | [run 47542990841](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/47542990841) frontend/native/windows-package 모두 success | 이전 대상 소스의 CI 결과; 실제 게임 결과가 아님 |

임시 검수 스크립트/원본 stdout/전체 캡처는 OS 임시 디렉터리에서 사용했으며 정리 대상이다. 저장소에는 선별한 집계 결과와 UI 캡처만 남긴다. `npm ci`, dependency 업데이트, 앱 코드 수정, 게임 원본 수정, 커밋된 테스트 추가는 하지 않았다.

## 8. 실측 성능과 자원

| 측정/관찰 | 값 | 해석 |
| --- | --- | --- |
| exactGrid 전체 검증 | 약 463.15 ms | Node 단일 실행 wall time; GPU 렌더 시간 아님 |
| 강 raster 진단 | 약 239.89 ms | 같은 grid에 auditRivers 1회; flow network 검증 아님 |
| 강 셀 | 90,353; interior 12,558 / boundary 77,795 | 원본 팔레트 위치의 로컬 관찰 |
| 강 링크/성분 | transitions 28,882 / following 36,755, components 328, isolated 3 | 게임 도하 효과·합법성으로 해석하지 않음 |
| 환경 이미지 크기 | terrain/height/rivers/cities 5632×2048, trees 1650×600 | tree를 지도 크기로 늘려 해석하지 않음 |
| 관찰된 palette / 허용 index 수 | terrain 255/30, height 256/256, rivers 256/13, trees 256/8, cities 255/5 | 허용 index는 편집기 정책; 원본 254 river 보호 포함 |
| 기본 GPU 제출량 | 351,203 rectangles / 504,528 edges | 인스펙터 최대화 관찰 시점; 전체 프레임 매번 고정 아님 |
| 125% 확대 시 관찰량 | 316,181 rectangles / 454,093 edges | offscreen culling 변화를 관찰; FPS 개선 주장 아님 |
| UI CPU 표시 | 예: 0.1/6.4/9.9/17.4/20.2 ms | 서로 다른 idle/조작 직후 스냅샷; 평균·percentile·GPU 시간 아님 |
| 바닐라 로드 관찰 상한 | 클릭 후 다음 완료 관찰까지 약 24.4초 이하 | 캐시 파일이 기존 존재. 정확한 완료 시간·cold import 측정 아님 |
| native export 관찰 상한 | 클릭 후 성공 관찰까지 약 19.3초 이하 | 중간 별도 조사 시간 포함, 처리시간 벤치마크 아님 |
| 앱 본체 working set | 관찰 시 약 44 MiB | WebView2 프로세스 제외. 전체 앱 메모리로 오인 금지 |
| 앱+식별된 WebView2 6개 합산 | 한 시점 working set 약 685 MiB | 공유 메모리 중복 포함 가능; 장시간 누수/peak 수치 아님 |

최초 실행 시간, 캐시 미사용 import 시간, 검색 latency, 반복 탭 전환 percentile, 연속 pan/zoom FPS, CPU/GPU 사용률 추세, VRAM, 장시간 leak slope는 측정하지 않았다. 실행 중 다른 감사·빌드 작업도 있었으므로 위 단일 관찰을 성능 합격 기준으로 쓰지 않는다.

## 9. 증거와 재현 자료

- 기계 판독 집계: [results.json](docs/audit/2026-12-06/results.json). 원본 스크립트 본문 없이 경로·오류·숫자·실행 한계를 보존했다.
- 오류 UI: [국가 특성](docs/audit/2026-12-06/country-traits-error.png), [군 특성](docs/audit/2026-12-06/unit-traits-error.png), [이념 GFX](docs/audit/2026-12-06/ideology-gfx-error.png).
- 인물: [카탈로그/disabled](docs/audit/2026-12-06/character-catalog-diagnostics.png), [오카다 Edit](docs/audit/2026-12-06/okada-edit-unavailable.png).
- 표시/현지화: [하위 이념](docs/audit/2026-12-06/ideology-subtype-names.png), [한국어 동적 라벨](docs/audit/2026-12-06/korean-inspector-labels.png), [NOR/PRC](docs/audit/2026-12-06/source-capital-diagnostics.png).
- 작은 창 레이아웃: [고문 직책 802×631 창의 상단 부분](docs/audit/2026-12-06/small-editor-layout.png). 전체 화면 캡처에서 UI 영역만 잘랐다.
- 출력 UI: [국가명 패키지 결과](docs/audit/2026-12-06/country-export-result.png). 개인 경로 가림; 실제 파일 검증은 results.json 및 위 결과 표에 기록했다.

재현 스크립트는 프로젝트 밖에서 기존 export 함수를 동적 import해 실행했다. 공통 절차는 해당 설치의 TXT를 읽어 `parseScript`, `countryLeaderTraitIds`, `parseUnitTraitSource`, `characterCatalog`, `directCharacterRecruitments`, `originalCharacterFields`, `countryCatalog`, `countryScalar`, `focusDefinitionIds`에 전달하고 예외·숫자만 집계하는 것이다. `exactGrid`에는 실제 provinces.bmp 바이트와 cache의 원본 province path/RGB/area를 제공했다. 임시 스크립트는 영구 프로젝트 파일로 남기지 않는다. 보고서의 함수명·경로·문제 입력 위치와 집계 JSON으로 후속 회귀 테스트를 구성할 수 있다.

외부 웹 검색은 문법/실행 인자의 자료 존재 여부 확인에 사용했으며 검색 결과·미러를 엔진 검증 근거로 채택하지 않았다. 버전·문법·오류의 주 근거는 로컬 파일과 실행이다. 현행 구현의 선행 연구 출처는 [지도 연구](docs/research/01-map-mechanics.md), [국가 시스템](docs/research/08-country-authoring-system.md), [이념](docs/research/12-ideology-authoring.md), [인물](docs/research/13-character-authoring.md)에서 추적할 수 있다.

## 10. 남은 검증과 후속 개발 순서

1. **P1 카탈로그 복구:** AUD-01–05를 작은 synthetic fixture로 고정한다. 신규 ID authoring 정책과 원본 ID 읽기를 분리하고, ability/trait 파일 분류, 동적 토큰, unrelated 파일 오류 격리, completeness/편집 eligibility를 설계한다. malformed 원본을 자동 수정하지 않는다. 바닐라 인물 총 블록·제외 수를 함께 표시한다.
2. **인물·특성 실제 통합:** 바닐라에서 오카다 원본 scalar, 독립 leader/advisor/commander/scientist, 신규 trait, 직책, 초기 모집, portrait, runtime event를 각각 Apply/Cancel/Undo/Redo/native export로 검수한다. 실패 원인이 다른 경로를 한 번에 정상화됐다고 가정하지 않는다. 국가 기술/ideas/OOB/정치, 이념 scalar·규칙·현지화도 개별 출력 검증을 이어간다.
3. **프로젝트·안전성:** source manifest와 journal/draft 영속 모델, 저장/복원, 원본 fingerprint 충돌 처리, 임시 출력의 원자적 승격과 fault injection을 구현·검증한다. lexical 보고서를 의미 참조 그래프로 오인하지 않도록 보호한다.
4. **대표 UI 수용:** 1280×720/1920×1080 실제 WebView2에서 개별 스크롤, 많은 탭, 긴 ID, 빈 상태·disabled 사유, dirty form 보호, 모든 언어 변경 후 동적 텍스트를 확인한다. export 문구를 실제 payload에 맞춘다. 선행 오류 복구 없이 무관한 대규모 UI 개편을 먼저 하지는 않는다.
5. **성능·게임 게이트:** cold/warm load와 연속 카메라/검색/탭 전환을 재현 가능한 조건에서 측정한다. 격리된 게임 userdir/활성 mod/DLC 상태를 먼저 확인하고 바닐라 대조군·작은 단일 변경 모드·복합 모드를 런처/게임에서 검증한다. 새 package 빌드 성공과 엔진 성공을 구분한다.
6. **전체 제품 확장:** 검증된 raw source/asset fallback 및 typed dependency 기반을 확보한 후 focus/events/decisions/ideas/technology/AI/audio/GUI 등 모듈의 생성·복제·편집·삭제·현지화·패키징 범위를 넓힌다. 인벤토리 숫자로 완성률을 주장하지 않는다.

이 감사의 완료는 **현황·재현 증거·한계의 기록 완료**다. 100개 기능의 전체 실제 런타임 수용이나 최종 제품 완성을 의미하지 않는다. 소스 대상 SHA는 상단에 고정했다. 보고서 자체 커밋 SHA는 자기 참조 대신 이 파일을 도입한 Git 커밋으로 식별하며 최종 채팅에 별도 기록한다. 일반 push 및 그 커밋의 Actions 상태는 커밋 후 실제 원격 조회 결과로 보고한다.
