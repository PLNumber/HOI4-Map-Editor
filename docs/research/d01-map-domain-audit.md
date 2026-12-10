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
