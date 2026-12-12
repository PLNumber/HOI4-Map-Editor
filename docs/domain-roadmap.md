# 통합 모딩 IDE — 분야별 개발 체계

2026-12-10. 사용자와 합의한 18개 대분류. 아래 경로는 조사 시작점이며 완전한 게임 파일 목록이나 구현 완료 표가 아니다. 기존 M1/M2 및 지도 작업 번호는 이 분류에 대응시키되 폐기하지 않는다.

| ID | 대분류 | 중분류 예시 | 원본 연구 경로 예시 |
|---|---|---|---|
| 01 | 지도 | 프로빈스·주·전략지역·지형·강·철도·항구·보급 | map, history/states |
| 02 | 국가 | 국가 등록·영토·핵심 주·수도·국기·국가 역사 | common/countries, common/country_tags, history/countries |
| 03 | 정치 | 이념·정당·법률·국민정신·세력 균형 | common/ideologies, common/ideas, common/bop |
| 04 | 인물 | 지도자·장군·제독·고문·과학자·특성 | common/characters, common/country_leader, common/unit_leader |
| 05 | 국가중점 | 일반·공유·공동·지속 중점 | common/national_focus, common/continuous_focus |
| 06 | 이벤트·디시전 | 이벤트·뉴스·카테고리·미션 | events, common/decisions |
| 07 | 외교 | 세력·종속국·자치도·전쟁 목표·평화 | common/factions, common/autonomous_states, common/wargoals, common/peace_conference |
| 08 | 군사 | 사단·장비·유닛·교리·전술·OOB | common/units, common/doctrines, history/units |
| 09 | 경제·산업 | 건물·자원·생산·무역·MIO | common/buildings, common/resources, common/military_industrial_organization |
| 10 | 기술·연구 | 기술·특수 프로젝트·연구 분야 | common/technologies, common/special_projects |
| 11 | 정보기관 | 첩보원·정보기관·작전 | common/intelligence_agencies, common/operations |
| 12 | AI | 전략·행동·편제·장비·계획 | common/ai_strategy, common/ai_strategy_plans, common/ai_templates |
| 13 | 그래픽 | 국기·초상화·아이콘·모델·애니메이션 | gfx, interface |
| 14 | 인터페이스 | GUI·GFX·Scripted GUI | interface, common/scripted_guis |
| 15 | 음악·사운드 | 음악·라디오·효과음 | music, sound |
| 16 | 현지화 | 언어·이름·설명·동적 현지화 | localisation, common/scripted_localisation |
| 17 | 게임 시스템 | 규칙·북마크·업적·난이도·Defines | common/game_rules, common/bookmarks, common/achievements, common/defines |
| 18 | 공통 스크립트 | 효과·조건·변수·스코프·보정치·자동 실행 | common/scripted_effects, common/scripted_triggers, common/dynamic_modifiers, common/on_actions |

## 공통 기반 (별도)

프로젝트·원본 관리·정의 인덱스·참조·저장/복원·실행취소/다시 실행·내보내기·검증은 모든 분야에 공통 적용한다. 지도에 연결된 국가/경제/그래픽 등은 한쪽에만 구현하는 대신 공통 데이터와 편집기를 연결한다.

## 분야별 완료 기준

1. 원본 문법 연구 (바닐라/대표 모드, Inventory는 목록 근거에 한정)
2. 원본 조회 및 출처/누락 진단
3. 기존 정의 수정
4. 신규 정의 생성
5. 삭제/제거의 참조 안전성 (해당 기능에 적용 가능할 때)
6. 관련 분야와 유효 정의 연동
7. 이미지와 현지화 동시 편집 (해당될 때)
8. 프로젝트 저장·복원·Undo/Redo
9. 네이티브 통합 모드 출력
10. 실제 프로그램 및 게임 검수

각 항목은 미착수/부분/구현/검수완료/해당없음으로 별도 기록한다. 추정 진척률이나 CI 컴파일을 전체 완성으로 취급하지 않는다. 현재 표는 분류 기준이며 180개 항목 전체 감사는 별도로 진행한다.

## 개발 순서 (2026-12-11 갱신)

18개 대분류 ID는 유지한다. 다음 순서는 신규 분야의 전수 감사 및 핵심 기능 보완 우선순위이며, 기존 구현을 폐기하거나 처음부터 재작성하는 계획이 아니다.

| 순서 | 개발 분야 | 범위 |
|---|---|---|
| 0 | 공통 프로젝트 기반 + 18 공통 스크립트 | 지속 병행: 원본/유효 소스 인덱스, 참조, 파서, journal, checkpoint, native export |
| 1 | 01 지도 | 현재 집중 개발; 아래 D01-A~L |
| 2 | 02 국가 | 국가 등록, 영토·수도·국기·역사 |
| 3 | 03 정치 / 04 인물 | 이념·법률·국민정신·인물·특성 |
| 4 | 05 국가중점 | 일반·공유·공동·지속 중점 |
| 5 | 06 이벤트·디시전 / 07 외교 | 콘텐츠 생성, 참조, 실제 게임 동작 |
| 6 | 08 군사 / 09 경제·산업 / 10 기술·연구 | 정의·편제·생산·연구 편집 |
| 7 | 11 정보기관 / 12 AI | 기관·작전·전략·계획 |
| 8 | 13 그래픽 / 14 인터페이스 / 15 음악·사운드 / 16 현지화 / 17 게임 시스템 | 각 분야 전수 감사 및 편집·출력 완성; 다른 분야에 필요한 기능은 선행 병행 |
| 9 | 전체 통합 검수 | 실제 바닐라·대표 모드, 생성·수정·재열기, 복합 Undo/Redo, 네이티브 모드 출력 및 게임 검수 |

## D01 — 지도 분야 세부 로드맵

기존 작업 번호 D01-1a~D01-2d 및 authoring roadmap B~H 등은 계속 유효하다. 아래 A~L은 남은 과제를 묶은 상위 작업 단위이며, 각 단계 착수 전에 기존 구현/연구를 재확인한다. 의존성에 따라 일부 병행 가능하다.

D01-C4-1은 [복수 내륙 분리 설계](research/d01-map-domain-audit.md#d01-c4-1-설계--복수-내륙-분리-2026-12-12)에 따라 TS/native/checkpoint/export를 함께 확장한다. 단일 형식 호환과 원본 불변을 유지한다.

| ID | 작업 | 완료 조건 | 현 상태 (D01-A 수정 반영) |
|---|---|---|---|
| D01-A | 코드 안정화 | D01-2c 중복 번역 키 수정; 혼합 checkpoint 회귀 테스트 제거 사유 및 Linux CI 차이 검토; quick CI 통과 | 수정 및 quick CI 통과 |
| D01-B | 지도 UI 마무리 | D01-2d: 작업 탭·조회/편집 구분, 선택·도구 가능 상태, 레이어·범례, 독립 패널과 한국어 UI 검증 | 통합 CI/패키징 및 부분 바닐라 GUI 조회 통과; 전체 편집/게임 검수 미완료 |
| D01-C | 프로빈스 생명주기 | 생성·삭제·분리·병합, RGB/ID·경계·유형·해안·참조를 원자적으로 검증 | C4-1 복수 내륙 분리 로컬/원격 검사 통과; C4-2 참조 영향 조회 quick/UI 통과, 일반 삭제·참조 이관·엔진 미완료 |
| D01-D | 주 생명주기 | 생성·삭제·분리·병합, 인구·시설·소유권·핵심주·수도·외부 참조 검증 | 제한 구현 |
| D01-E | 전략지역·대륙 | 지역 편집, 기후·해군 속성·대륙 정의 및 ID 참조 검증 | 부분 구현 |
| D01-F | 환경 | 강 연속성·합류·해안·지형·고도·수목·도시 레이어와 원본 BMP 팔레트/좌표 정확도 | 부분 구현 |
| D01-G | 교통·보급·통행 | 철도 경로, 보급 거점, 해협, 통행불가 및 인접성·참조 검증 | 부분 구현 |
| D01-H | 시설·배치 | 건물·항구·공항 및 기타 원본 배치의 좌표·주/프로빈스 정합성 | 부분 구현 |
| D01-I | 지도 설정·커스텀 원본 | default.map 선언 경로, custom terrain/continent, descriptor 및 의존성/유효 소스 규칙 연구 후 안전한 조회·편집·출력 | 부분 구현; 현재 원본 비교/미리보기 위주 |
| D01-J | 파일 간 무결성 | 지도·국가·전략지역·수도·교통·시설 참조, 누락/중복/충돌 검증 | 부분 구현 |
| D01-K | 저장·복원·모드 출력 | 원본 불변, 복합 journal/checkpoint, v1→v2 호환성 또는 명시적 안전 대응, 별도 네이티브 패키지 재열기 | 부분 구현 |
| D01-L | 통합 인수검수 | 최신 동일 SHA의 quick/frontend/native/browser CI, Windows/Linux 패키지, 실제 GUI 및 HOI4 엔진 검증 | 미완료 |

현재 재개점은 D01-C4-2의 참조·배치 영향 조회 및 후속 검수다. A/B의 이전 검수와 이번 C4-1 로컬 검수를 구별한다. 임의 ID 삭제·해안 변경·참조 자동 이관은 아직 허용하지 않으며, 중간 통합/게임 검수 없이 다음 범위를 완성으로 간주하지 않는다.

## 분야별 상세 모딩 기능 카탈로그 (2026-12-11)

이 절은 전체 기능 개발의 단일 상세 관리표다. 00은 공통 기반이며 기존 01~18의 ID는 변경하지 않는다. 아래 기능 ID는 범위 추적용이고 기존 D01-A~L, B~I, M1/M2 등 구현 작업 ID와 별개다. 각 항목의 상태는 현재 기록과 주요 경로를 대조한 **보수적 초기 판정**으로, 모든 코드/실행을 새로 감사한 결과가 아니다.

- **연구**: 원본 문법·전용 편집 근거가 부족해 추가 조사 필요 (관련 코드가 전혀 없다는 뜻은 아님).
- **조회**: 원본 조회의 구현 이력이 있으나 독립 저작 미완료.
- **부분**: 관련 기반 또는 일부 동작 구현, 전체 범위 미완료.
- **제한**: 명시된 범위에서 구조화된 저작·검증·출력 일부 구현 이력; 자유로운 CRUD 또는 전체 출력 미보장.
- **진행**: 현재 집중 작업. **검수완료**는 동일 후보 커밋의 실제 앱·게임 근거까지 갖춘 항목에만 부여한다. 이번 카탈로그에는 그러한 전체 완료 판정 없음.

경로는 [R11 인벤토리](research/11-full-mod-inventory-implementation-plan.md), [R10](research/10-native-mod-folder-inventory.md), [기존 구현 로드맵](authoring-roadmap.md), [목표 평가](../GOAL_EVALUATION.md), [변경 이력](../HISTORY.md)에 근거한 연구 시작점이다. 경로 존재는 엔진 로드 또는 편집 지원을 보장하지 않는다. 실제 경로/버전/DLC 차이는 조사 후 확정한다.

### 00 공통 프로젝트 기반

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F00-01 | 원본 선택·파일 인벤토리 | vanilla / Workshop / local mod | 부분 | 바닐라 및 일부 실제 원본 읽기; 임의 모드와 전체 경로 인덱스 |
| F00-02 | 디스크립터·의존성·로드 계층 | descriptor.mod, 외부 .mod, DLC, integrated_dlc | 부분 | 물리 원본 비교 및 가상 두 원본; 실제 유효 로드 순서, archive, 의존성 해결 |
| F00-03 | 프로젝트 생성·열기·저장·재열기 | 사용자 모드 루트 | 부분 | checkpoint와 별도 export; 일반 native mod 폴더 지속 편집/재열기 |
| F00-04 | 공통 파서·원본 보존 | common, history, events, interface 등 | 제한 | 반복 키·주석·문법 보존 및 안전 편집; 전체 CST 및 인코딩 |
| F00-05 | ID·참조·유효 카탈로그 | 모든 분야 | 부분 | 분야별 등록 및 후보 검색; 전체 scope-aware 참조, 신규 정의 즉시 연동 |
| F00-06 | 트랜잭션·Undo/Redo·체크포인트 | journal / checkpoint | 부분 | 제한된 혼합 복원; 회귀 테스트 복원, v1/v2 호환 대응 필요 |
| F00-07 | 내보내기·파일 수명주기 | native mod package / replace_path | 부분 | 일부 native package; 일반 파일 생성/이동/삭제, 원자적 출력 및 재열기 |
| F00-08 | UI·검색·오류·검수 | 전체 작업공간 | 부분 | 한국어/영어, 작업 탭, 그래픽 연동, lazy index, 전체 GUI·게임 검수 |

### 01 지도

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F01-01 | 프로빈스 조회·경계·색상 | map/provinces.bmp, definition.csv | 부분 | SVG/WebGL 및 실제 픽셀 복원 이력; 최신 GUI, 전체 편집 검수 |
| F01-02 | 프로빈스 ID·RGB·유형·지형·대륙·해안 | map/definition.csv, continent.txt | 제한 | 일부 속성 및 제한된 생명주기; 육지/해양/호수 전환, 해안 정합성 |
| F01-03 | 프로빈스 생성·삭제·분리·병합·픽셀 경계 | map/provinces.bmp, definition.csv | 제한 | C4-1 순차 복수 내륙 분리·Undo/Redo·체크포인트·native 출력 및 로컬 바닐라 검수; 생성/병합/브러시 혼합, 임의 ID 삭제·해안·참조 이관·엔진 미완료 |
| F01-04 | 주 생성·삭제·분리·병합·소속 | history/states | 제한 | C1~C3 기반; 임의 삭제 및 외부 참조, 복합 원자성 |
| F01-05 | 주 인력·유형·건설 계수·자원·지역 보급 | history/states, common/state_category, resources | 제한 | 기존 직접 값 수정; 날짜/조건 및 신규 정의 연동 |
| F01-06 | 주 이름·승점·도시·국가 소유/통제/핵심/영유권 | history/states, localisation | 제한 | 직접 설정 및 일부 날짜 편집; 시나리오·외부 참조 |
| F01-07 | 전략지역·날씨·해군 지형 | map/strategicregions | 제한 | E1~E5; 전체 기후/날씨 및 임의 ID 생명주기 |
| F01-08 | 대륙·지형 카테고리·지도 모드 | map/continent.txt, common/terrain, map_modes | 부분 | 물리 카탈로그 및 원본 속성; 사용자 정의 등록, 실제 지도 모드 문법 |
| F01-09 | 강·합류·지형 래스터·고도·수목·도시 | map/rivers.bmp, terrain.bmp, heightmap.bmp, trees.bmp, cities.bmp | 제한 | G1~G6; 원본 팔레트, 강 연결성, 경계·복합 수정 |
| F01-10 | 철도·보급 거점·레거시 보급 구역 | map/railways.txt, supply_nodes.txt, supplyareas | 제한 | F1~F6; 연결성, legacy/current 실제 로드 연구 |
| F01-11 | 해협·운하·인접 규칙·통행불가 | map/adjacencies.csv, adjacency_rules.txt | 제한 | 선언 조회 및 일부 편집; 통행 의미·실제 검수 |
| F01-12 | 시설·항만·공항·요새·승점 배치 | history/states, map/buildings.txt, cities.txt | 제한 | H1~H7 및 주/프로빈스 시설; 건설 레벨과 모델 배치 분리 |
| F01-13 | 유닛·날씨·환경 오브젝트 좌표 | map/unitstacks.txt, weatherpositions.txt, ambient_object.txt | 제한 | 좌표 레코드 편집; 실제 위치·신규 구조 연동 |
| F01-14 | 지도 설정·계절·색상·노멀·지형 리소스 | map/default.map, colors.txt, seasons.txt, positions.txt, world_normal.bmp, terrain | 부분 | 물리 조회 및 안전 경로 검사; 커스텀 편집/출력, 파일 의미 연구 |
| F01-15 | 레이어·범례·작업 탭·조회/편집 | studio-map-ui, vanilla atlas | 진행 | D01-2d 선택/도구 상태·레이어 검색·번역 개선; 중간 quick/browser 통과, 최종 통합 검수 필요 |
| F01-16 | 지도 전체 참조·출력·게임 검수 | D01-A~L | 부분 | 기존 제한 출력; 전체 지도 변환·실제 모드 round-trip 및 게임 |

### 02 국가

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F02-01 | 국가 등록·TAG·별칭·동적/휴면 국가 | common/country_tags, country_tag_aliases, countries | 제한 | I8~I10; 신규/휴면 생성, 제한된 rename/delete; 동적·내전 활성화 및 전체 참조 |
| F02-02 | 국가명·형용사·국기·색상·그래픽 문화 | common/countries, localisation, gfx/flags | 제한 | 국가명·색상·3크기 국기 일부; 모든 이념/변형과 자산 연동 |
| F02-03 | 영토·수도·핵심주·영유권·통제 | history/countries, history/states | 제한 | 일부 직접 정치·영토 편집; 복합 생명주기와 시나리오 |
| F02-04 | 초기 정치·인력·장비·기술·국민정신·OOB | history/countries | 제한 | I6/I7 및 날짜 설정; 전체 native history 필드 |
| F02-05 | 국가 생성 템플릿·복제·삭제·내전 | country history, events, scripted_effects | 제한 | 선택적 상속/복제; 임의 삭제, 내전 활성화 및 자산/참조 이관 |
| F02-06 | 국가 메타데이터·이름 풀 | country_metadata, common/names | 연구 | 실제 경로·구조·로드 규칙 및 전용 편집기 |

### 03 정치

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F03-01 | 이념 그룹·하위 이념·규칙·색상·아이콘 | common/ideologies, gfx, localisation | 제한 | I10-5; 등록·일부 값 및 아이콘; 전체 문법/참조 |
| F03-02 | 정당·지지도·집권·선거 | history/countries, localisation | 제한 | 직접 정치 값, 선거 날짜, 정당명; 실제 날짜/조건 효과 |
| F03-03 | 국민정신·아이디어·법률·내각 | common/ideas, idea_tags | 제한 | M1 제한된 생성/복제/효과/아이콘; 임의 그룹·삭제·조건 |
| F03-04 | 세력 균형·저항·순응·점령 법률 | common/bop, occupation_laws, resistance_activity, resistance_compliance_modifiers | 연구 | 독립 구조 편집, 연결된 정치/외교/군사 스크립트 |

### 04 인물

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F04-01 | 인물 ID·이름·국적·모집·초상화 | common/characters, history/countries, portraits, gfx | 제한 | I10-6; 역할별 조회·일부 생성·모집·초상화; 복합 참조 |
| F04-02 | 국가 지도자·고문·고문 직책/슬롯 | common/country_leader, ideas, characters | 제한 | 역할·직책·조건·효과 일부; 임의 역할 및 삭제 |
| F04-03 | 장군·제독·군사 특성·성장 | common/unit_leader, characters | 제한 | 일부 지휘관과 특성 편집; 승진/해금/모든 역할 |
| F04-04 | 과학자·과학자 특성 | common/scientist_traits, characters | 제한 | 과학자 역할 기반; 프로젝트 및 trait 전수 편집 |
| F04-05 | 에이스·훈장·리본·인물 변경 | common/aces, medals, unit_medals, ribbons, events | 연구 | 역할 및 국가 이동·획득 조건·그래픽·실제 게임 검수 |

### 05 국가중점

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F05-01 | 중점 트리·국가 선택 조건·메타데이터 | common/national_focus | 제한 | M1: 트리/필드 조회·제한 편집; 전체 트리 생명주기 |
| F05-02 | 일반·공유·공동 중점과 참조 | common/national_focus | 제한 | import 및 cross-kind 관계 기반; 정확한 실제 분기·offset·충돌 처리 |
| F05-03 | 노드 좌표·선행·상호배타·보상·전환 | common/national_focus | 제한 | 드래그·관계·트리 전환 일부; 조건 및 실제 GUI fidelity |
| F05-04 | 아이콘·이름·설명·조건부 변형 | gfx, interface, localisation | 제한 | 이미지 및 현지화 일부 편집; native 조건별 icon·원본 표현 |
| F05-05 | 지속 중점·팔레트·인레이 | common/continuous_focus, focus_inlay_windows, interface | 조회 | 지속 중점 원본 조회 이력; 실제 native GUI 및 생성/수정/출력 |

### 06 이벤트·디시전

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F06-01 | 국가·뉴스 이벤트·이벤트 ID/namespace | events | 연구 | 독립 카탈로그/에디터, 이벤트 체인 및 원본 문법 |
| F06-02 | 옵션·조건·효과·발생 타이밍·이미지 | events, gfx, localisation, common/mtth | 연구 | scope, trigger/effect, 선택지, 텍스트/이미지 및 native 테스트 |
| F06-03 | 디시전 카테고리·결정·미션·타이머 | common/decisions, timed_activities | 연구 | 전용 생성/수정/삭제, 표시/가능 조건 및 보상 |
| F06-04 | on_action·스크립트·연쇄 참조 | common/on_actions, scripted_effects, scripted_triggers | 부분 | 공통 스크립트 후보 참조 및 일부 native 초안; 이벤트/디시전 연결 전수 검수 |

### 07 외교

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F07-01 | 세력·가입·탈퇴·세력명·외교 행동 | common/factions, scripted_diplomatic_actions | 연구 | 국가/이념 기반과 연결; 전용 편집 |
| F07-02 | 종속국·자치도·외교 관계·의견 | common/autonomous_states, opinion_modifiers, history/countries | 연구 | 정의·시작 관계·동적 변화 및 참조 |
| F07-03 | 전쟁 목표·평화 회담·전쟁/휴전 | common/wargoals, peace_conference, history | 연구 | 실제 버전·DLC 조건 및 규칙/스크립트 편집 |

### 08 군사

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F08-01 | 육군·해군·공군 유닛/장비/모듈/태그 | common/units, equipment_groups, unit_tags | 연구 | 유닛·장비 계층 및 디자이너, native 정의 |
| F08-02 | 사단 템플릿·편제·초기 OOB·배치 | history/units | 제한 | 국가 시작 OOB 참조 및 일부 복제; 전용 편제 저작과 좌표 |
| F08-03 | 교리·전술·능력·습격 | common/doctrines, abilities, raids | 연구 | DLC/버전별 교리·전술·습격 경로와 기술/효과 연동 |
| F08-04 | 훈장·지휘관·해군/항공 관련 자산 | common/unit_medals, unit_leader, gfx | 연구 | 인물 편집과 연결; 군사 전용 UI 및 모델 |

### 09 경제·산업

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F09-01 | 건물·공장·자원·기반시설 | common/buildings, resources, history/states | 제한 | 지도 배치/수치 일부; 사용자 정의 건물/자원 및 전체 참조 |
| F09-02 | 생산·무역·시장·경제 법률 | common/ideas, units, defines 및 실제 관련 경로 | 연구 | 실제 modifiable 정의 vs 하드코딩 분리; 전용 편집 |
| F09-03 | 군수산업조직(MIO)·산업 특성 | common/military_industrial_organization | 연구 | 조직·trait·장비 참조, 그래픽·현지화 |

### 10 기술·연구

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F10-01 | 기술 트리·분야·선행·태그 | common/technologies, technology_tags | 연구 | 전용 그래프/정의 편집, native 트리 레이아웃 |
| F10-02 | 기술 공유·연구 효과 | common/technology_sharing, scripted_effects | 연구 | 연구 그룹·조건·보너스·국가 참조 |
| F10-03 | 특수 프로젝트·과학자·시설 | common/special_projects, scientist_traits | 연구 | 프로젝트 조건/단계/보상·시설과 인물 연동 |

### 11 정보기관

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F11-01 | 기관·업그레이드·정보 요원 | common/intelligence_agencies, intelligence_agency_upgrades, characters | 연구 | 기관/요원 정의·국가 및 초상화 참조 |
| F11-02 | 작전·단계·토큰·결과 | common/operations, operation_phases, operation_tokens | 연구 | 작전 체인/효과, 비용·조건·UI |

### 12 AI

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F12-01 | AI 전략·전략 계획·지역·중점 | common/ai_strategy, ai_strategy_plans, ai_areas, ai_focuses | 연구 | 조건/가중치/계획 및 원본 규칙, 임의 AI 시뮬레이션 금지 |
| F12-02 | AI 편제·장비·해군·세력 전구 | common/ai_templates, ai_equipment, ai_navy, ai_faction_theaters | 연구 | 유닛/장비/외교 참조, 독립 authoring |
| F12-03 | AI 점수·행동 관련 공통 정의 | common/scorers, scripted_triggers, scripted_effects | 연구 | 실제 scope 및 게임 동작 검수 |

### 13 그래픽

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F13-01 | 국기·크기·이념/국가 변형 | gfx/flags | 제한 | 3크기 및 일부 variant/교체; 전체 우선순위·생성/삭제 |
| F13-02 | 초상화·중점·국민정신·이념·이벤트 등 이미지 | gfx, portraits | 제한 | 실제 이미지 일부 조회·교체·가져오기; 모든 도메인 연동 |
| F13-03 | DDS/TGA/PNG·크롭·리사이즈·일괄 작업 | gfx | 제한 | R7/R8 미리보기 및 제한된 준비; 모든 포맷/슬롯 규격 |
| F13-04 | GFX sprite·텍스처·프레임·참조 | interface/*.gfx, gfx | 제한 | 일부 GFX draft 및 output; 복합 스프라이트/프레임/참조 |
| F13-05 | 3D 모델·메시·애니메이션·이펙트·셰이더·폰트 | gfx, interface 및 실제 자산 경로 | 연구 | 형식/도구/로더별 안전한 편집 및 출력 |
| F13-06 | 프로필 이미지·관련 아이콘 정의 | common/profile_pictures, gfx | 연구 | 실제 문법 및 자산 참조 |

### 14 인터페이스

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F14-01 | GUI 창·컨트롤·좌표·레이아웃 | interface/*.gui | 연구 | 실제 UI source 및 레이아웃 preview/편집 |
| F14-02 | GFX 연결·Scripted GUI·조건부 표시 | interface, common/scripted_guis | 부분 | 제한된 GFX 편집; scripted GUI 연결 및 native 동작 |
| F14-03 | 프런트엔드·UI 자원·특수 창 | common/frontend, interface, gfx | 연구 | 메뉴/화면/게임 인터페이스의 실제 modifiable 범위 |

### 15 음악·사운드

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F15-01 | 음악 트랙·스테이션·재생 조건 | music | 연구 | 정의/오디오 미리듣기·가져오기·생성/수정/삭제 |
| F15-02 | 효과음·사운드 이벤트·연결 | sound, interface, events | 연구 | 실제 오디오 포맷/트리거/볼륨·참조 및 출력 |

### 16 현지화

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F16-01 | 언어·키·값·UTF-8 BOM·override | localisation | 제한 | 선택 이름/설명 조회·편집·출력; 전체 키/언어/중복 관리 |
| F16-02 | 동적 현지화·변수·색상·아이콘·문자열 포맷 | common/scripted_localisation, localisation | 부분 | 공통 스크립트 및 일부 원본 조회; 동적 표현의 native 참조 |
| F16-03 | 모든 분야의 이름/설명·이미지 동시 편집 | localisation, gfx | 부분 | 일부 국가·인물·중점·아이디어; 전체 언어 및 누락 검사 |

### 17 게임 시스템

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F17-01 | 게임 규칙·북마크·난이도·시나리오 | common/game_rules, bookmarks, difficulty_settings | 연구 | 실제 조건/시나리오 및 국가·지도·역사 연동 |
| F17-02 | Defines·업적·전략적 위치 | common/defines, achievements 또는 achievements.txt, strategic_locations | 연구 | 버전별 native 정의·상수 및 modifiable 경로 |
| F17-03 | 지도 외 확장·튜토리얼·테스트·생성 | common/generation, tutorial, tests, 기타 관측 경로 | 연구 | 실제 로더/지원 경로 확인; tooling/runtime과 구분 |

### 18 공통 스크립트

| 기능 ID | 세부 기능 | 원본 경로·연구 대상 | 상태 | 기존 근거 및 남은 일 |
|---|---|---|---|---|
| F18-01 | scripted effect·trigger·localisation | common/scripted_effects, scripted_triggers, scripted_localisation | 제한 | M2 catalog·일부 신규/수정/독립 출력; 전체 문법 및 scope/참조 |
| F18-02 | 동적 보정치·modifier 정의·상수 | common/dynamic_modifiers, modifiers, modifier_definitions, script_constants | 부분 | 공통 원본/초안 기반; 실제 타입·의미·등록·삭제 |
| F18-03 | on_action·동기화 토큰·컬렉션 | common/on_actions, synchronized_dynamic_tokens, collections | 연구 | 실제 호출 관계 및 원본 문법, 안전한 편집 |
| F18-04 | 조건·효과·변수·스코프·참조·raw fallback | 모든 native script | 부분 | 텍스트 후보·제한 parser/journal; 정확한 의미 기반 검증과 복합 출력 |

### 미분류·희귀 경로 및 범위 확장 규칙

R11에서 관측된 모든 81개 파일 포함 common 하위 경로를 위 기능군의 연구 대상으로 연결한다. 그 밖의 loose common 파일, history 하위, portraits, country_metadata, script, documentation, tests, tutorial, strategic_locations, DLC/integrated_dlc 및 모드 고유 경로도 실제 인벤토리로 검토한다. launcher/runtime/tooling/backup은 파일 존재만으로 게임 모딩 기능으로 간주하지 않는다. 새 native modifiable 요소를 발견하면 해당 분야에 기능 ID와 원본 근거를 추가하고, 필요 시 분류를 확장한다.

### 세부 기능 완료 체크 및 갱신 규칙

각 Fxx 항목에 대해 해당하는 10개 완료 기준(연구, 조회, 수정, 생성, 삭제, 참조, 이미지/현지화, 저장/복원, 출력, 실제 앱/게임 검수)을 세분화한다. 현재 집중 분야 01은 D01-A~L 표와 연결하고, 이후 분야는 착수 시 개별 기능의 체크리스트·근거 커밋·검수 결과·다음 작업을 이 절에 추가한다. 카탈로그는 기능 범위의 관리표이며 단일 상태를 모든 CRUD 성공으로 해석하지 않는다. 작업 종료마다 바뀐 상태를 이 표에 반영하고 HISTORY.md에 검수 근거를 남긴다. 관련 없는 분야를 추정 완료 처리하거나 상태 비율을 산출하지 않는다.

## 개발 운영 및 완료 판정

- 각 작업에서 바닐라 및 대표 모드 원본과 기존 연구 문서를 먼저 검토한다. 원본 목록은 실제 문법이나 엔진 검증을 대체하지 않는다.
- HOI4의 네이티브 동작을 보존하며 에디터가 임의의 게임 규칙, 충돌 해결 또는 렌더링 의미를 도입하지 않는다. 원본 파일은 수정하거나 저장소에 커밋하지 않는다.
- UI는 대분류 → 분야 작업공간 → 기능별 탭으로 구성한다. 지도 SVG/WebGL 렌더링, 조회/편집 분리, 좌우 패널과 이미지-내용 동시 편집을 유지한다.
- 관련 작업 2~3개를 묶어 진행하고 quick 검사를 우선하며, 통합 구간에서 native/frontend/browser와 Windows/Linux 패키징 및 실제 GUI를 검수한다. 실제 게임 검수는 별도로 기록한다.
- 기능 브랜치에서 작업하고 관련 변경만 커밋·푸시한다. develop 통합은 검수 후 진행하며 main 병합은 사용자 승인 전 금지한다.
- 각 단계 상태와 다음 작업을 이 로드맵에 갱신하고 실제 검사 결과·제약·결정 근거는 [HISTORY.md](../HISTORY.md)에 기록한다. 기존 [authoring roadmap](authoring-roadmap.md)의 세부 작업 번호를 유지한다. 완료는 위 10개 분야별 기준에 따라 판정한다.

## 재개 기준 및 검증 현황 (2026-12-11)

- 최신 지도 작업 브랜치: `feature/map-domain-audit`, 기준 커밋 [5dc7d17](https://github.com/PLNumber/HOI4-Map-Editor/commit/5dc7d17b2863fba9a7cda4133689dd0f0306cdad), D01-2c. develop보다 99개, M1/M2 통합 후보보다 9개 커밋 앞섬.
- [최신 quick CI 48526749968](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48526749968) 실패: src/atlas-i18n.ts(983,249) TS1117, 중복 Land 키. 후속 검수 미실행.
- 통합 후보 `feature/m1-m2-integration` 50d1974의 [통합 CI 48515669065](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48515669065) quick/frontend/native/studio-batch/Windows package 통과 및 [Linux 48515669152](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48515669152) 통과. 최신 지도 브랜치의 통과 근거는 아님.
- 통합 후보와 지도 브랜치 사이에서 tests/checkpoint-composite.test.mjs의 혼합 복원 회귀 테스트 29줄 제거 및 Linux workflow 변경을 확인했다. 사유 확인 전 회귀 검수 완료로 처리하지 않는다.
- M1/M2 통합 journal/checkpoint/export 및 지도 원본 브라우저는 구현 범위가 존재한다. 전체 유효 소스 해결, 자유로운 mod root 편집/재열기, 실제 Windows 및 엔진 검수는 미완료.
- 근거: [지도 감사](research/d01-map-domain-audit.md), [지도 원본 연구](research/d01-native-map-settings.md), [지도 UI](research/d01-map-workspace-ui.md), [Linux 실제 검수](research/m2-integrated-linux-acceptance.md).

### D01-A1/A2 안정화 갱신 (2026-12-11)

- [1b6ccad](https://github.com/PLNumber/HOI4-Map-Editor/commit/1b6ccad040d646cf32bf1a9af7f298ba00263a45): 중복 Land 번역 키 하나 제거, 기존 번역 유지.
- [b3a782b](https://github.com/PLNumber/HOI4-Map-Editor/commit/b3a782bb0cfcd4e319259796a96b6602fc475570): 삭제된 혼합 checkpoint rollback/undo/redo 회귀 테스트 복원. 통합 기준과 관련 6개 소스 파일 blob이 동일함을 확인.
- [c42c8fb](https://github.com/PLNumber/HOI4-Map-Editor/commit/c42c8fbc8a754899ce529b0c69308213aa8eea35): Linux source path 트리거 4개 복원, 명시적 [linux-check] 게이트 유지. 이번 Linux 패키지는 의도적으로 미실행.
- 삭제 사유는 확인되지 않았으므로 기존 검증 범위 복원을 선택했다. 신규 앱 동작이나 native 게임 의미는 변경하지 않았다.
- [Quick CI 48745588471](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48745588471) 통과 (b3a782b: 648/648 모델 테스트, TypeScript, lock 무변경). 복원한 혼합 체크포인트 테스트 통과. Linux 트리거 복원은 설정 변경이며 실제 패키지 미검증. 이후 D01-B (D01-2d) 진행 및 묶음 통합 빌드/GUI 검수.

다음 작업: **D01-C4-2 참조 범위 확장·대화상자 실제 검수 → C4-3 병합/삭제 설계**. 게임 인수검수는 별도.

### D01-B1/B2 갱신 (2026-12-11)

- D01-2d: 기존 선택 대상 표시, 작업 탭별 활성 도구 개수, 원본 읽기 전용/선택 없음/도구 없음/비활성 상태를 구분한다. 기존 native 검증 및 편집 콜백을 유지하며 새 편집 의미는 추가하지 않는다.
- 레이어 검색 결과 없음 표시, 검색 종료 시 기존 그룹 펼침 상태 복원, 초기 언어와 관계없이 원본 영어 레이어명과 현재 번역명 검색. 기존 D01-2c 범례/렌더러 유지.
- [ddbfd80](https://github.com/PLNumber/HOI4-Map-Editor/commit/ddbfd80d7dd4b91342d5542401b50b891fda86c7) [quick/browser CI 48747103083](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48747103083) 통과: 모델 650/650, synthetic studio-batch 성공.
- 후속 [834a730](https://github.com/PLNumber/HOI4-Map-Editor/commit/834a730ce271c22827ab97039f7f7789f4b2268e): 언어 전환과 읽기 전용 상태 갱신 보강, 한국어 브라우저 사례 추가. 동일 후보 [Windows/full 48747309836](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48747309836), [Linux 48747309821](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48747309821) 요청됨; quick/frontend/native 및 Linux 시작 검사 통과; studio-batch 한국어 언어 선택기 타임아웃으로 Windows 패키징 생략. 실제 GUI/게임 검수는 미완료.

### D01-B 통합 검수 보완 (2026-12-11)

- 834a730에서 모델 650/650, Rust 187/187 (1 ignored), frontend 통과, Linux AppImage 패키징 및 시작 캡처 통과. Studio-batch의 01d만 Settings 메뉴가 닫힌 상태의 숨겨진 언어 선택기에 접근하여 타임아웃. 한국어 전환 기능 자체의 검수는 아직 완료되지 않았다.
- [298d977](https://github.com/PLNumber/HOI4-Map-Editor/commit/298d97730ec13719ec751bbe695302ef23cb1b4f): 테스트가 실제 Settings 메뉴를 열어 한국어/영어를 전환하도록 수정; 문서 언어, 선택 요약, 영어/한국어 레이어 검색 확인, 한국어 캡처, finally에서 영어 복원 추가. 앱 코드 변경 없음. [Windows/full 48752079932](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48752079932) 재검수 요청. Linux workflow는 scripts-only 수정이 path filter 밖이므로 재실행되지 않음; 이전 Linux 결과는 834a730에 한정한다. 두 후보 사이 앱 소스 변경 없음. 실제 바닐라 GUI/게임 검수는 별도.

### D01-B 통합 재검수 결과 (2026-12-11)

- 298d977의 [Windows/full 48752079932](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48752079932) 5개 작업 모두 통과. 모델 650/650, Rust 187 passed/1 ignored, frontend/browser, studio-batch 22/22 (01d 한국어 전환 포함), Windows EXE/NSIS 패키징 및 SHA 검증 통과. Windows artifact 16504549703, studio-batch 캡처 artifact 16503976309. Linux package/startup은 앱 소스가 동일한 이전 834a730 run 48747309821의 결과이며 정확한 SHA 차이는 유지한다. 실제 바닐라 GUI·HOI4 엔진 검수 미실시. 다음은 실제 데이터 GUI 검수; 그 후 D01-C.

### D01-C1 및 UI 간소화 (2026-12-11)

- 직전 실제 Linux 검수에서 834a730 AppImage와 복구된 바닐라 15,538파일로 프로빈스 13,413/주 1,081/전략지역 304의 지도 로딩, 검색/선택, 편집 도구 표시, 한국어 전환과 영어 레이어 검색을 확인했다. 전체 설치본, 이번 편집 저장/내보내기, 게임 검수는 하지 않았다. 캡처는 비공개 대화에 보관; GitHub에 원본 자료를 업로드하지 않는다.
- [695972d](https://github.com/PLNumber/HOI4-Map-Editor/commit/695972d71ea77f39b4a538e785f29188766d7d5c): 중복 도구 안내 축소, 원본 경로/기술 정보 접기, 선택 상태 번역 보강. 프로빈스 픽셀/생성/병합의 기존 제약 사전 표시 및 비활성 도구 사유 접기. 기존 native 검사 및 출력 의미 변경 없음. [quick/browser 48757430335](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48757430335) 확인 필요. 새 패키지/실제 원본 검수는 아직 수행하지 않음.
- D01-C 후속: C2 기존 native 생성/병합/픽셀 편집과 export/checkpoint 제약 감사; C3 원본 기반 RGB/ID·형상·소속 및 참조 검증 보강; C4 안전한 복수 작업/삭제·분리·병합 확대 가능성 및 회귀 검사; C5 실제 원본 편집/저장/복원/출력과 게임 검수. 현 최고 ID 및 단일 생성 제약은 연구 없이 해제하지 않는다. 세부 ID는 실행 계획이며 구현 완료가 아니다.

### D01-C2 native 감사 및 C3 경계 검증 (2026-12-11)

- C1 CI 48757430335: 모델 651/651 및 합성 UI 23/23 (프로빈스 사전조건 포함) 통과. 새 실제 바닐라 GUI 미검수.
- native `province_create.rs`: split은 원본의 최대 ID+1/미사용 RGB, 20,000 ID 및 50,000 픽셀 실험 한도, 내륙 직사각형·원본 잔여 4방향 연결성·state/region membership·BMP round-trip. merge는 최고 정의 ID 육지, 동일 state/region의 인접 대상, 해안/외곽 금지, 합쳐진 영역의 4방향 연결성, 일부 원본 파일의 보수적 숫자 참조 검사. `default.map`의 명시적 max_provinces 차단. 전체 스크립트 참조 검증 아님.
- `mod_export.rs`와 checkpoint: 단일 `newProvince`/`mergedProvince` 계획 및 원본 재계산, brush와 identity 혼합 금지, 교통/배치 원본 형상 요구. membership conservation 및 복원 preflight/undo/redo는 유지. 다중 생성/임의 ID 삭제·해안 변경은 스키마/참조 재설계 없이 허용하지 않는다.
- `province_raster.rs` 및 TS 기존 브러시는 영역 소멸/해안/원본 RGB를 제한하지만 분리 영역 수 증가를 막지 않았다. [41aa73b](https://github.com/PLNumber/HOI4-Map-Editor/commit/41aa73b16e54793fc79bc62ca057cf2f65b4683c): TS Apply/restore/undo 경로와 Rust export에서 영향받은 프로빈스의 평면 4-neighbor 연결 성분 수를 원본과 비교, 증가 거부. 기존 섬은 허용하며 성분 수가 같다는 사실만으로 위치·게임 의미의 보존을 증명하지 않는다. Native BMP 재디코딩 후 전체 예상 ID 배열 비교. 새 회귀 사례 포함, [quick/native 48758917286](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48758917286) 검수 중. 전체 지도 규모 성능 및 실제 원본 편집/게임 검수는 후속. 신규 패키지 없음.
- C3 나머지: 정의 CSV/색상·ID 일관성 및 원본 참조/위치 영향 분석, 안전한 오류 안내. C4에서 복수 계획, 임의 ID 삭제 및 참조 이관 연구. native 제한 유지.

### D01-C3 — ID/RGB·분리 계획 무결성 (2026-12-12)

- 41aa73b quick/native 48758917286 통과: TS 모델 652/652, Rust 188 passed/1 ignored, 경계 분리 방지 회귀 포함. 실제 원본 편집 성능/게임 검수는 미실시.
- 928f4e7: 신규 분리 IPC 응답의 요청 source/state/region/rectangle, 원본 terrain/continent, visible ID/RGB 충돌 및 native 예약색/실험 한도 검증을 추가. 실제 할당은 미사용 definition 행도 보는 native allocator가 담당하므로 화면 최대 ID+1을 강제하지 않는다. 동일 검사를 identity checkpoint에 적용. native definition 속성 편집 전후에는 전체 CSV를 기존 exact loader로 다시 해석해 ID/RGB/type 매핑 보존을 비교하고 중복/잘못된 비대상 행도 거부. [quick/native 48929377285](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48929377285) 요청됨. 원본 전체 참조 이관을 구현한 것은 아니다. 로컬 실행 환경 접근 오류로 새 실제 바닐라 분석/검수 미실시.
- C4-1 권장 Codex 작업: 단일 split/merge 계획이 차지하는 TS session/projectPayload, Rust export/preflight, checkpoint validation/replay 및 UI guards 전체 의존관계와 실제 바닐라/선택 모드의 typed province references(철도/보급/인접/시설/위치/VP/현지화/스크립트)를 감사한다. 다중 계획의 후보 스키마와 버전 호환, 불변조건/테스트를 설계한 뒤 안전한 좁은 단위(복수 내륙 split부터)를 구현한다. 현재 원본 보호, ID 할당, 참조 차단, 단일 계획 호환은 우회하지 않는다. 임의 ID 삭제/해안 유형 전환은 후속 연구로 남긴다. 실제 Windows GUI 및 원본 회귀는 로컬 Codex 환경이 적합하다. 사용자 승인 없이 develop/main 병합 금지.

### D01-C4-1 — 복수 내륙 생성·분리 (2026-12-12)

- `044b9f3`에서 시작. [설계·실제 바닐라/TFR/TNO/R56 참조 조사](research/d01-map-domain-audit.md#d01-c4-1-설계--복수-내륙-분리-2026-12-12)를 바탕으로 최대 32계획/합계 50,000픽셀의 순차 분리, 전체 정의 기반 ID/RGB 예약, 누적 정확 격자·소속, native 재연산 및 출력 연결. 기존 단일 계획과 체크포인트 `/1` 유지, 복수는 `newProvince: {plans:[...]}` 확장 형식이다. 생성마다 journal 한 단계; 복원은 기존 최상위 group 안에서 실행한다.
- TS 전체 658/658 및 frontend build, Rust lib 190 passed/2 ignored, 실제 설치 opt-in 1개 통과. 합성 native 회귀는 미사용 정의 ID, 중복/겹침/오래된 계획/소속 위조, BOM·CRLF·BMP 헤더·패딩 및 패키지 저장/복원을 검사한다. GUI에서 발견한 nested group 복원 실패와 오래된 전체 개수 표시를 수정하고 재검수했다.
- Windows debug Tauri + 실제 WebView2/Vite, 한국어 1536×816 창에서 바닐라 `1.20.2` 원본 ID 3으로 두 번 생성(13414/13415), 개별 Undo/Redo, 체크포인트 저장·새 세션 복원, 묶음 Undo/Redo, 실제 IPC native 출력 통과. 출력은 두 ID/18 BGR 픽셀만 추가하며 BMP의 나머지 바이트와 CSV 원본 접두부 동일. map/ 및 history/states 원본 1,472파일 SHA256 변경 0. 캡처/원본/생성 지도는 Git에 포함하지 않는다.
- 다음: 신규 영역의 배치·철도·보급·스크립트 영향 검토와 제한된 참조 연동, 정확한 후보 SHA의 CI/패키징·1280×720/1920×1080 GUI·게임 인수검수. 생성과 병합/브러시/교통/배치/전략지역 구조 혼합, 새 프로빈스 재분리, 임의 ID 삭제·해안 변경·자동 참조 이관은 계속 미지원. 생성 소속 토큰 이외의 지도 속성과 혼합한 체크포인트 복원은 기존처럼 제한된다. develop/main 병합 없음.

### D01-C4-2 — 참조 영향 사전 조회 (2026-12-12)

- Codex 6481185 원격 CI 48935388699 quick 658/658, Rust 190 passed/2 ignored 통과. 로컬 실제 Windows/바닐라와 원본 1,472파일 SHA 불변은 Codex의 이전 기록이며 이번에 독립 재실행하지 않았다.
- dfe5981: 분리/병합 기존 대화상자에 접힌 참조 영향 조회를 추가. 철도 경로, 보급, 특수 인접(from/to/through), 직접 VP·시설·불러온 VP 이름 자료를 기존 인덱스에서 조회. 건물/유닛 배치 자료는 상세를 열 때만 읽고 정확한 격자와 기존 worldToPixel 투영으로 명시적 참조와 변경 영역 좌표 후보를 별도로 계산한다. 건물의 주 ID와 프로빈스 참조 열을 혼동하지 않는다. 읽기 불가/미해석/지도 밖 행, 조건부 기록 및 미검사 스크립트는 별도 안내. 최대 12개 후보 행을 표시하며 어떠한 원본/참조도 변경하지 않는다.
- [quick/UI 48935830270](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48935830270) 요청. 신규 모델 검사는 합성 자료; 실제 대화상자/대규모 좌표 검사 및 엔진은 후속. 전역 스크립트 typed reverse index, adjacency endpoint 좌표, 철도 경로 연결 변화, 참조 자동 이관과 일반 병합/삭제 미지원. 기존 native guard 유지. TNO의 최대 ID 20,005는 편집기 한도 20,000 초과 관측값이며 엔진 제한을 뜻하지 않는다.

- C4-2 dfe5981 quick/UI 48935830270 최종 통과: 모델 660/660 (신규 배치 참조/좌표 모델 2개 포함), 기존 studio-batch 23/23. 신규 분리/병합 참조 상세 자체를 실제 GUI에서 실행한 것은 아니며, 네이티브 변경 없는 이번 커밋에 새 패키지/게임 검수 없음.
