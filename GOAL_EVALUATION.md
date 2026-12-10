# HOI4 통합 모딩 IDE — 5대 목표 평가표

평가 기준일: 2026-12-10. 대상: feature/m1-content-authoring / 0c19228faf52257654ff0db34a50fb0616fa5e68.

## 범위와 평가 방법

PROJECT_GOALS.md의 필수 목표 5개를 기준으로 현재 코드의 연결 상태와 기존 검수 기록을 평가한다. 이번 평가는 저장소 및 기록 감사이며 새로운 실제 GUI·게임 실행·네이티브 빌드는 수행하지 않았다. 과거 검사 성공은 해당 커밋과 범위에만 적용한다.

성숙도 척도(이번 감사에서 설정): 0 미구현, 1 연구/기초 모델, 2 부분 통합, 3 대표 실제 데이터/앱 흐름 검증, 4 목표 전체 인수검증. 기능 비율이나 완료 예상 기간이 아니다. 분야별 분모가 확정되지 않았으므로 총점 백분율을 산출하지 않는다. 미확립은 현재 연결 또는 검수 증거가 부족한 상태이며 모든 관련 코드의 부재를 뜻하지 않는다.

## 1. 목표별 종합 평가

| ID | 필수 목표 | 성숙도 | 확인한 근거 | 남은 완료 조건 |
| --- | --- | --- | --- | --- |
| G1 | 바닐라 폴더 조회 | 3/4 | 실제 설치 폴더 연결, 13,413 프로빈스·1,081 주·304 지역의 이전 native GUI 검수; 여러 분야 조회 | 전체 모딩 데이터/이미지/참조 및 최신 앱 실검증 |
| G2 | 기존 모드 폴더 조회 | 1/4 | private mod 연구, in-memory source layer 기반 | 실제 mod root 선택, descriptor/의존성/replace_path/로드 순서, 모든 분야 공통 소스 연결 및 실제 모드 검증 |
| G3 | 내 모드 제작 | 2/4 | 제한된 신규 정의 작성과 native package export, 실제 일부 export round-trip 이력 | 독립 프로젝트 생성·열기·저장, mod metadata와 파일 수명주기, 실제 게임 로드 |
| G4 | 제작한 모드 조회 | 2/4 | checkpoint 저장 및 새 앱 세션 restore, 일부 실제 출력 바이트 비교 | 저장된 네이티브 모드 폴더 재열기, 모든 정의/이미지/현지화 조회, 외부 변경 감지 및 재편집 |
| G5 | 통합 모딩 | 2/4 | 지도·국가·이념·인물·중점·국민정신·일부 그래픽/현지화의 제한된 저작 | 나머지 모든 native domain 및 전체 CRUD·참조·출력·게임 검증 |

**판정: 5대 목표 전체 미달성.** 가장 중요한 제품 기반 공백은 G2–G4의 일반 mod folder → project → save → reopen 흐름이다. G3/G4의 체크포인트/패키지는 유용한 기반이나 일반 모드 폴더 편집을 대체하지 않는다.

## 2. 세부 평가표

| ID | 항목 | 판정 |
| --- | --- | --- |
| G1-01 | 설치 폴더 선택 및 경로 저장 | 대표 실검증 |
| G1-02 | 실제 전체 지도 표시 | 대표 실검증 |
| G1-03 | 프로빈스·주·전략지역 조회 | 대표 실검증 |
| G1-04 | 국가·인물·이념·중점 조회 | 부분 |
| G1-05 | 이미지·현지화 연동 | 부분 |
| G1-06 | 모든 모딩 데이터 조회 | 미완료 |
| G2-01 | 실제 모드 문법/자료 연구 | 수행 이력 |
| G2-02 | 명시적 source layer 모델 | 기초 구현 |
| G2-03 | 창작마당 모드 폴더 직접 선택/로드 | 미구현(등록된 native command 기준) |
| G2-04 | 로컬 모드 폴더 직접 선택/로드 | 미구현(등록된 native command 기준) |
| G2-05 | 파일 대체 및 replace_path | 기초 모델/제한된 출력 구현; effective load 미확립 |
| G2-06 | 의존 모드 및 로드 순서 | 미확립 |
| G3-01 | 네이티브 모드 폴더 출력 | 대표 실검증 |
| G3-02 | descriptor.mod 및 외부 .mod 생성 | 대표 패키지 출력 이력 |
| G3-03 | 신규 콘텐츠 제작 | 부분 |
| G3-04 | 독립 프로젝트 관리 | 부분: checkpoint/export 기반 |
| G3-05 | 선택된 네이티브 프로젝트 폴더에 지속 편집·저장 | 미확립 |
| G4-01 | 작업 상태 저장 | 대표 실검증 |
| G4-02 | 종료 후 새 세션 복원 | 대표 실검증 |
| G4-03 | 제작 콘텐츠 재조회 | 부분 |
| G4-04 | 내보낸 mod folder 직접 재로드 | 미구현(등록된 native command 기준) |
| G4-05 | 외부에서 수정한 파일의 재조회·충돌 처리 | 미확립; 기존 stale-source 검사는 별개 |
| G5-01 | 분야별 전용 편집기 | 부분 |
| G5-02 | 신규 정의 생성·기존 정의 수정 | 부분 |
| G5-03 | 삭제 및 전체 참조 검증 | 부분 |
| G5-04 | 통합 저장·내보내기 | 부분 |
| G5-05 | 실제 HOI4 실행 검증 | 미검증 |

## 3. 모딩 분야별 평가

다음은 기록 및 주요 구현 경로 기반의 보수적 범위 요약이다. 각 분야의 모든 기능이나 현재 커밋에서의 실제 GUI를 다시 검사한 것이 아니다. 미확립은 전용 통합 편집 기능의 충분한 근거가 없음을 뜻한다.

| 분야 | 현재 근거 | 주요 공백 |
| --- | --- | --- |
| 지도 | 실제 지도 조회, 제한된 주/프로빈스/지역/교통/환경 편집 및 native output | 일반 모드 지도 로드, 전체 지리 참조 및 자유로운 구조 변경, 실제 게임 검증 |
| 국가·이념 | 실제 카탈로그, 제한된 생성·수정·정치/영토/국기 편집 | 임의 native mod 정의, 전체 관계 및 lifecycle |
| 인물·특성 | 실제 조회 이력, 제한된 역할·특성·초상화 저작 | 모든 역할·복합 문법·신규 정의 lifecycle 및 실제 게임 |
| 국가중점 | 일반/공유/공동 조회, 제한된 작성/관계/전환/출력, 지속 중점 source 조회 | 정확한 engine 분기/배치·조건부 아이콘, native continuous/inlay 저작, 전체 tree lifecycle |
| 국민정신·아이디어 | 제한된 생성/복제/효과/아이콘/현지화 | 임의 그룹·파일 생성/삭제와 모든 효과/참조 |
| 이벤트·디시전 | 일부 관련 script/effect 및 참조 연구 | 독립 catalog/editor, 전체 native 저작 |
| 군사 | 제한된 country starting OOB/관련 정의 | 독립 유닛·장비·편제·교리·전체 군사 저작 |
| 기술·특수 프로젝트 | 기존 기술 참조/관련 source inventory | 전용 tree/project editor 및 lifecycle |
| 경제·외교 | 지도 자원/시설, 일부 국가 정치·관계 | 전체 경제·외교 독립 편집 |
| AI | 일부 관련 raw/script 조회 | 전용 native AI authoring |
| 그래픽·GFX | 이미지 조회, 제한된 생성·교체 및 출력 | 모든 sprite, GUI, 복합 texture 및 전체 ref lifecycle |
| 현지화 | 언어별 조회, 일부 이름/설명 편집·출력 | 전역 key 관리 및 native override semantics |
| 음악·사운드·기타 | 전용 통합 편집 근거 부족 | 전용 조회/저작 및 출력 |

## 4. 개발 우선순위 제안

- P1 — 공통 소스: vanilla, existing mod, own mod를 명확히 구분하는 native folder selection 및 실제 파일 inventory, descriptor와 의존성 연구/검증, 모든 카탈로그/asset resolver가 동일한 검증된 effective source를 읽는 구조. 기존 vanilla 경로는 보존한다.
- P1 — 프로젝트 생명주기: 독립 신규 모드 생성, 지정 project root, native save/reopen, 외부 변경 및 stale conflict 검출. 기존 checkpoint와 atomic export를 재사용하되 native folder round-trip의 대체물로 보지 않는다.
- P2 — 기존 편집기 통합: 지도, 국가, 인물, 중점 등 기존 편집기를 공통 source/project에 연결하고 신규 custom IDs/asset/localisation/ref를 반영한다.
- P2 — 모딩 전수 기능 확장: 분야별 누락 기능을 조사하고 native system과 동일하게 구현한다. 기존 사용 가능한 기능을 폐기하지 않는다.
- P3 — 통합 인수검증: 실제 설치본 + 대표 기존 모드 + 생성한 내 모드의 save/reopen/edit/export/game 흐름을 동일 후보 커밋에서 확인한다. 게임 검증은 최종 필수 gate다.

이는 향후 순서 제안이며 이번 문서 작업에서 로드맵, 앱 코드 또는 브랜치 병합 정책을 변경하지 않는다.

## 5. 증거

- [PROJECT_GOALS.md](PROJECT_GOALS.md): 5대 요구사항 및 완료 기준.
- [AUDIT_REPORT.md](AUDIT_REPORT.md): 2026-12-06 이전 Windows 설치본 감사. 100행의 이전 분류를 현재 점수로 재사용하지 않았다.
- [HISTORY.md](HISTORY.md): B1.1, R5 checkpoint/export 기록, M1-24d3 native Linux 실제 부분 자료/restore/export, R09 reference mod 연구, M1-25f 및 M1-26a/b.
- [docs/authoring-roadmap.md](docs/authoring-roadmap.md): A/G 공통 source 및 mod integration 목표. 일부 초기 문단은 역사적 상태이며 최신 구현 확인은 소스와 HISTORY 우선.
- [src-tauri/src/lib.rs](src-tauri/src/lib.rs): 등록 IPC 확인, vanilla root/inventory, checkpoint, package export; 일반 mod root load command 확인되지 않음.
- [src/vanilla.ts](src/vanilla.ts): vanilla load 및 checkpoint browser restore 연결 확인.
- [docs/vanilla-regression.md](docs/vanilla-regression.md): 실제 데이터와 mock CI 구분.
- [CI 48329402435](https://github.com/PLNumber/HOI4-Map-Editor/actions/runs/48329402435): M1-26a/b quick CI PASS. full native/GUI/game 검증은 아님.

실제 HOI4 엔진 실행, 전체 설치본 최신 GUI, 일반 모드 폴더 round-trip이 미검증이다. 목표별 점수와 우선순위는 현 증거에 따른 감사 판단이며 사용자 승인된 목표 자체를 변경하지 않는다.


## Follow-up research
[R10 native mod folder inventory](docs/research/10-native-mod-folder-inventory.md) records the observed archive paths and current inventory gaps as the evidence baseline for G2–G4. Research only; goal maturity unchanged.


[R11 full mod inventory implementation plan](docs/research/11-full-mod-inventory-implementation-plan.md) verifies all 12 listing counts and proposes shared-source, project, script and domain work packages. No new implementation evidence; maturity unchanged.
