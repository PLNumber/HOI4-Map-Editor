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

## 개발 순서

공통 프로젝트 기반 → 지도 → 국가 → 정치·인물 → 중점 → 이벤트·디시전 → 외교 → 군사·경제·기술 → 정보기관·AI → 그래픽·인터페이스·음악·현지화·게임 시스템 → 통합 검수. 분야 간 의존성에 따라 연구/구현을 병행할 수 있다. UI는 대분류 선택 → 관련 작업공간 → 기능별 탭; 기존 UI는 아직 재편하지 않았다.

## 현재 브랜치

- develop: 통합 기준. M1(feature/m1-content-authoring)과 M2(feature/m2-source-script-core)는 별개이며 검증 후 통합.
- M2: 18번 공통 스크립트와 공통 기반. 기존 스크립트 조회·제한된 독립 내보내기·신규 초안·국가중점/인물/이념 참조 조회는 구현 중. 기존 정의 삭제는 가상 미리보기만 가능.
- M2-8c1: 통합 초안 데이터 계약과 네이티브 배치 preflight. 기존 프로젝트 journal/checkpoint/export 연결 전 단계. 다른 분야의 최신 상태는 전수 확인 후 기록한다.
