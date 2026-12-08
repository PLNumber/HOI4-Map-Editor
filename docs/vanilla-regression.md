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
