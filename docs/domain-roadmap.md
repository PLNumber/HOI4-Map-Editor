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

| ID | 작업 | 완료 조건 | 현 상태 (기준 5dc7d17) |
|---|---|---|---|
| D01-A | 코드 안정화 | D01-2c 중복 번역 키 수정; 혼합 checkpoint 회귀 테스트 제거 사유 및 Linux CI 차이 검토; quick CI 통과 | 차단 |
| D01-B | 지도 UI 마무리 | D01-2d: 작업 탭·조회/편집 구분, 선택·도구 가능 상태, 레이어·범례, 독립 패널과 한국어 UI 검증 | 부분 구현 |
| D01-C | 프로빈스 생명주기 | 생성·삭제·분리·병합, RGB/ID·경계·유형·해안·참조를 원자적으로 검증 | 제한 구현 |
| D01-D | 주 생명주기 | 생성·삭제·분리·병합, 인구·시설·소유권·핵심주·수도·외부 참조 검증 | 제한 구현 |
| D01-E | 전략지역·대륙 | 지역 편집, 기후·해군 속성·대륙 정의 및 ID 참조 검증 | 부분 구현 |
| D01-F | 환경 | 강 연속성·합류·해안·지형·고도·수목·도시 레이어와 원본 BMP 팔레트/좌표 정확도 | 부분 구현 |
| D01-G | 교통·보급·통행 | 철도 경로, 보급 거점, 해협, 통행불가 및 인접성·참조 검증 | 부분 구현 |
| D01-H | 시설·배치 | 건물·항구·공항 및 기타 원본 배치의 좌표·주/프로빈스 정합성 | 부분 구현 |
| D01-I | 지도 설정·커스텀 원본 | default.map 선언 경로, custom terrain/continent, descriptor 및 의존성/유효 소스 규칙 연구 후 안전한 조회·편집·출력 | 부분 구현; 현재 원본 비교/미리보기 위주 |
| D01-J | 파일 간 무결성 | 지도·국가·전략지역·수도·교통·시설 참조, 누락/중복/충돌 검증 | 부분 구현 |
| D01-K | 저장·복원·모드 출력 | 원본 불변, 복합 journal/checkpoint, v1→v2 호환성 또는 명시적 안전 대응, 별도 네이티브 패키지 재열기 | 부분 구현 |
| D01-L | 통합 인수검수 | 최신 동일 SHA의 quick/frontend/native/browser CI, Windows/Linux 패키지, 실제 GUI 및 HOI4 엔진 검증 | 미완료 |

D01-A → D01-B가 즉시 재개 순서다. D01-2d까지 묶어 통합 빌드/GUI 검수를 수행하고, 이후 C~L의 세부 구현을 기존 근거와 대조한다. 중간 통합 검수는 이후 단계로 미루지 않는다.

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

다음 작업: **D01-A (D01-2c FIX)**. 이후 D01-B (D01-2d).
