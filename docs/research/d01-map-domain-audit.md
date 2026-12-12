# 분야 01 — 지도 편집 전수 감사 시작 (2026-12-10)

## 근거와 판정 범위

- 기준 코드: 통합 후보 f94f8a37af3cc317d9135d5aa920896087a82ba4. develop 병합 전의 검수 전용 후속 브랜치이며 기존 두 기능 브랜치를 보존한다.
- 원본 목록: HOI4-Mod-References/inventories/HOI4_Vanilla_Inventory.txt, lines 58150–58950에서 map 파일 행을 전수 추출: 391개. 루트 22, strategicregions 304, supplyareas 1, terrain 64. TFR와 vanilla 목록에는 map/strategicregions, map/supplyareas, map/terrain 디렉터리가 관측되고 TFR Korea Plus에는 map 디렉터리가 없다. 이는 물리적 목록 증거이지 파일 문법/로드 규칙 검증이 아니다.
- 현 코드 및 docs/authoring-roadmap.md B1–H7, src-tauri/src/{environment,placement_edit,transport_edit,vanilla_loader}.rs를 대조했다. 아래 '기존 구현'은 문서/코드 근거이며 실제 엔진 동작의 합격이 아니다.
- 통합 CI 48503089137: quick, frontend, native, studio-batch PASS; native 176 passed, 0 failed, 1 ignored. Windows package 상태는 별도 CI 참조. 실행 환경 접근 실패로 실제 원본 GUI 재현 미실시. 현재 바닐라 원본 파일의 새 구문/픽셀 검증을 했다고 주장하지 않는다.

## 원본 루트 22개 및 하위 디렉터리 대응표

| 원본 경로 | 기존 구현/근거 | 남은 연구·검증 |
|---|---|---|
| map/provinces.bmp (34,603,062 B), definition.csv | D1–D4: 정확한 픽셀, 일부 RGB/ID 생명주기 및 지형/대륙 | 복수 생성·삭제, 해양/해안 전환, 일반 ID 참조 이관, 좌표/위상 검수 |
| history/states/ | B/C: 주 속성·정치·VP·날짜·분리/병합 | 임의 삭제, 외부 참조, 지역·국가와 원자적 정합성 |
| map/strategicregions/ (304 files) | E1–E5: 지역 편집·일부 기후/해군 속성 | 전체 날씨 및 참조, 임의 ID 생명주기 |
| map/railways.txt, supply_nodes.txt | F1–F6: 기존 경로/노드 | 철도 경로 연결성, 신규 지형 변경과 결합 |
| map/adjacencies.csv, adjacency_rules.txt | F1–F6: 기록/통행 규칙 | 실제 해협·통행 제한·운하 및 native 테스트 |
| map/terrain.bmp, rivers.bmp, heightmap.bmp, trees.bmp, cities.bmp | G/H: 5개 환경 레이어 편집 | 실제 팔레트·강 연속성·합류·경계·지형 연동, 복합 변경 |
| map/buildings.txt, unitstacks.txt, weatherpositions.txt, ambient_object.txt, cities.txt | H1–H7: 5개 배치 경로 | 좌표 정합성, 신규 프로빈스/주와 동시 변경, 3D 자산 |
| map/default.map (504 B) | loader fingerprint 경로 확인 | 원본 문법·외부 파일 참조·특수 지역 의미, 편집 지원 별도 조사 |
| map/continent.txt | loader 참조, 기존 대륙 선택 D1 | 사용자 정의 대륙 등록·참조 |
| map/colors.txt | 목록만 확인 | 의미와 실제 사용처 조사, 기존 국가 colors와 혼동 금지 |
| map/seasons.txt | 목록만 확인 | 계절/환경 연결과 원본 문법 |
| map/positions.txt (0 B) | 목록만 확인 | 빈 파일/구버전 및 모드 차이, 자동 생성 금지 |
| map/world_normal.bmp | 목록만 확인 | 방향/채널/크기 및 heightmap 연동, 실제 리소스 보존 |
| map/supplyareas/ (1 file) | 목록만 확인 | legacy/current 공급 체계 차이, 임의 생성 금지 |
| map/terrain/ (64 files) | 목록만 확인 | terrain definition/assets 상호 참조, DDS 및 custom terrain |

목록 경로 중 크기는 해당 인벤토리 스냅샷의 물리 바이트이며 현재 설치판 동일성은 미확인. 파일 수와 기능 완성도는 다른 지표다.

## 다음 작업 순서

1. D01-1: 실제 원본 default.map, continent, colors, seasons, supplyareas 및 terrain 정의와 TFR/TNO 비교. 원본별 로드 및 미지원 진단. 기존 원본이 접근 가능하면 재사용, 필요 시 선택 TXT만 요청.
2. D01-2: 프로빈스/주/전략지역 생명주기와 참조 범위 전수 검토. 임의 ID 삭제와 복수 생성은 검증된 규칙 이후 구현.
3. D01-3: 강/해안/해협/철도/보급 및 배치의 지도 통합 검수. 원본 BMP 및 참조 정확성을 우선.
4. D01-4: 대분류 지도 UI의 작업공간·탭 정리, 기존 읽기/편집 구분과 원본 보존 유지.
5. D01-5: 실제 설치본, 저장/복원, 내보내기, 원본 해시, 실제 게임 검사.

현재 감사 단계에서는 기능 코드를 변경하지 않는다. 상위 통합 후보가 검수/병합되기 전 이 브랜치의 개발 결과를 develop에 병합하지 않는다. 실제 GUI·게임 검수와 미완료인 모드 폴더 전체 편집, effective source resolver는 별도 유지.

## D01-C4-1 설계 — 복수 내륙 분리 (2026-12-12)

- 기준 `044b9f3`. TS `province-create`, `vanilla`, `checkpoint-province`와 Rust `province_create`, `project_checkpoint`, `mod_export`는 단일 계획을 공유한다. 병합은 최고 원본 ID만 제거하고 수치 참조 후보를 보수적으로 차단한다. 브러시는 원본 대비 연결 성분 증가를 차단한다. 이 두 작업의 허용 범위를 넓히지 않는다.
- 설치본 `Operation Postern v1.20.2.0.25c1 (1ca0)` 및 설치된 TFR/TNO/Road to 56를 읽기 전용으로 조사한다. 기존 R01/R05와 대조하며, 원본 버전이 달라 이전 감사 수치를 새 검증 결과로 재사용하지 않는다. 공개 Map modding wiki는 이번 조회에서 접근 실패했다. 아래 정책은 엔진 규칙이 아니라 제한된 편집기 정책이다.
- 참조는 definition ID/RGB, BMP 색상, 주/전략지역 membership, VP·프로빈스 시설, 철도·보급·adjacency, unitstacks·건물 좌표/참조, VP 현지화, 임의 스크립트로 분리한다. 추가 분리는 기존 ID와 모든 외부 참조 문서를 보존한다. 새 ID로 참조를 복제·이관하지 않는다. 좌표의 새 영역 포함 및 철도 접촉 변화는 별도 검수가 필요하며 게임 호환성을 보장하지 않는다.
- 체크포인트 외피 `/1` 및 기존 `newProvince: SplitPlan`을 보존한다. 복수일 때만 같은 object 슬롯에 `{plans: SplitPlan[]}`를 기록한다. 순서가 할당·픽셀 적용 의미이므로 재정렬하지 않는다. 구버전 앱은 복수 형식을 거부하며, 신버전은 기존 단일 형식을 계속 읽고 쓴다. 별도 자동 마이그레이션은 없다.
- native allocator는 미사용 행을 포함한 전체 definition을 기준으로 매 단계 max ID + 1과 미사용 RGB를 예약한다. 모든 이전 계획을 원본에서 재연산하고 완전히 비교한다. 원본 프로빈스만 다시 분리할 수 있고, 새 프로빈스 재분리는 보류한다. 최대 32계획/합계 50,000픽셀/ID 20,000은 편집기 제한이다.
- 각 계획을 유효 격자에 순서대로 적용해 겹침·해안·외곽·원본 소멸·잔여 연결성 위반을 거부한다. 변경 BMP를 재디코딩해 전체 예상 ID 배열과 비교한다. 주/지역 파일은 경로별로 누적하고 새 membership 전체를 보존 검사한다. 원본에는 쓰지 않으며 export/checkpoint 검증에서 같은 native batch planner를 사용한다.
- 세션은 직전 생성 스냅샷을 잇고 누적 sparse pixels/정확한 geometry를 보유한다. 생성 Apply마다 공유 journal 한 항목, Undo/Redo는 해당 단계의 ID·정의·소속·형상을 함께 되돌린다. 복원은 전체 preflight 뒤 grouped journal로 실행하고 실패 시 rollback한다. 조회 inspector와 기존 편집 도구 분리는 유지하고 새 버튼은 추가하지 않는다.
- 임의 ID 삭제, 해안/종류 변경, 참조 자동 이관, 생성과 병합/브러시/교통/배치/지역 구조 변경의 혼합은 계속 차단한다. 실제 Windows GUI와 엔진 인수검증은 모델/native 검증과 구별해 기록한다.

### 설치 원본 참조 조사 결과

게임 설치 및 Steam workshop `394360/{3350890356,2438003901,820260968}`를 직접 읽었다. 모드 자체의 물리 파일이며 의존 모드/DLC를 합성한 유효 로드 결과가 아니다. 행 수는 주석/비활성 자료를 포함할 수 있다.

| 물리 자료 | 바닐라 1.20.2 | TFR | TNO | Road to 56 |
|---|---:|---:|---:|---:|
| definition 숫자 행 / 최대 ID | 13414 / 13413 | 15079 / 15078 | 20006 / 20005 | 13535 / 13534 |
| 주 TXT | 1081 | 1502 | 2525 | 1143 |
| 전략지역 TXT / provinces 대입 관측 | 304 / 304 | 276 / 224 | 297 / 297 | 298 / 298 |
| supply_nodes 2열 기록 | 727 | 792 | 1460 | 734 |
| unitstacks 7열 기록 | 265355 | 288674 | 382442 | 263678 |
| buildings 7열 기록 | 66666 | 76059 | 140525 | 71863 |

- 네 CSV 모두 숫자 ID/RGB 중복 0. definition SHA256 접두사는 바닐라 `7fadcd0481edb1c2`, TFR `6415b20dfb9f1927`, TNO `f4599ad15a55d6a8`, R56 `005bb6052aedbaa8`. TNO 최대 ID는 편집기의 보수적 20,000 한도를 이미 초과한다. 이 값은 엔진 최대 ID의 근거가 아니며 현재 기능의 일반 모드 지원을 뜻하지 않는다.
- railway는 레벨/길이/순서 ID로 가변 폭, supply는 레벨/ID 2열, adjacencies는 헤더·끝행·주석을 포함한 세미콜론 형식, unitstacks와 buildings는 각각 프로빈스/주 및 배치 종류·좌표·추가 참조가 결합된 기록이다. 좌표가 새 프로빈스 영역에 들면 ID 문서가 그대로여도 배치 의미가 달라질 수 있다. 자동 이관 없이 수동 검토가 필요하다.
- `history/states`, `common/scripted_effects`, `common/national_focus`, `events`, `common/decisions`에서 `province`, `set_province_name`, `add_province_modifier`, `remove_province_modifier`, `add_to_array` 등의 대입을 직접 관측했다. 예를 들어 `set_province_name` 어휘 후보 수는 바닐라 242/TFR 82/TNO 4414/R56 345다. 주석·조건·scope를 해석하지 않은 어휘 집계이며 실제 참조 수나 전체 참조 그래프라고 주장하지 않는다. `transfer_state` 같은 주 참조를 프로빈스 참조로 오인하여 치환해서는 안 된다.
- 기존 ID, VP·시설·현지화·스크립트·교통·위치 자료는 출력 대상에 추가하지 않는다. membership 직접 토큰, 새 definition 행과 선택 BGR 픽셀만 추가하는 방식이 이 단계의 보존 범위다. 신규 프로빈스의 단위 배치·철도·보급 정비와 엔진 검증은 여전히 별도 작업이다.


## D01-C4-2 — typed placement candidate review

Based on C4-1 physical source observations and existing `placement-edit.ts`/`vanilla-sources.ts`/`state-data.ts`, distinguish direct ID references from projected coordinates and state/region IDs. Buildings use column 7 raw reference, not column 1 state; unitstacks use column 1 province. Existing worldToPixel floor/vertical flip is a geometric candidate projection, not proven engine semantics. Only coordinates within the current source and split rectangle (or whole merge source) count as changed-area candidates. Direct references outside the area are still reported. Malformed/out-of-map rows and missing files are not treated as complete zero-reference evidence. Lazy details retain minimal UI. Direct/coordinate overlap is separate, no double-count total implied. Transport indexes and base state history/VP name catalogs cover only loaded records. Dated history, event/focus/decision scripts, weather/ambient/cities, adjacency endpoint coordinate changes and full reverse-reference/migration remain outside scope. No new destructive edits or native guard relaxation.
