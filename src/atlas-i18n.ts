export type Language='en'|'ko';
const K:Record<string,string>={
 'Exact province pixels verified':'검증된 정확한 프로빈스 픽셀','River spatial audit':'하천 공간 검증','River cells':'하천 픽셀','Interior river cells':'내부 하천 픽셀','Boundary-contact river cells':'경계 접촉 하천 픽셀','Cross-province river links':'프로빈스 간 하천 연결','Boundary-following river links':'경계를 따라가는 하천 연결','Planar four-neighbor components':'평면 4방향 연결 요소','Isolated river cells':'고립 하천 픽셀','Cyclic components':'순환 포함 연결 요소','Four-province corners':'4개 프로빈스 교차점','River interpretation':'하천 해석 기준',
 'Load environment':'자연환경 불러오기','Rivers':'하천','Elevation (province mean)':'고도 (프로빈스 평균)','Elevation mean (raw)':'평균 고도 (원시값)','Elevation min / max (raw)':'최저 / 최고 고도 (원시값)','Mean raw heightmap byte, 0–255; not meters.':'고도 지도의 평균 원시값 (0–255), 미터 단위 아님.','Loading environment…':'자연환경 불러오는 중…','Environment loaded':'자연환경 불러오기 완료','Environment not fully loaded':'자연환경 미로드 / 일부 미로드',
 'Positive-value targets: 10/20/40/20/10% (five classes); ties stay together. Shown percentages are actual shares of all entities. Dated/conditional effects not applied.':'양수 5구간 목표 비율: 10/20/40/20/10%. 동일 값은 같은 색상. 표시 비율은 전체 지역 기준 실제 비율입니다. 날짜별·조건부 효과 미적용.',
 'Map viewer':'지도 뷰어','Load vanilla':'바닐라 불러오기','Open JSON':'JSON 열기','Open SVGs':'SVG 열기','Map layer and geometry':'지도 레이어 및 형상','Choose maps':'지도 선택','Map colors':'지도 색상','Land / sea':'육지 / 해양','Map colors / RGB':'원본 색상 / RGB','Boundaries':'경계선','Land':'육지','Water':'해역','Open a map':'지도 열기','Load the local vanilla map, or open an existing JSON/SVG file.':'로컬 바닐라 지도 또는 기존 JSON/SVG 파일을 불러오세요.','No map loaded':'불러온 지도 없음','No region selected':'선택한 지역 없음','Map zoom':'지도 확대/축소','Zoom in':'확대','Zoom out':'축소','Language':'언어','Vector map':'벡터 지도','Unified vanilla map':'통합 바닐라 지도','GPU vector map':'GPU 벡터 지도','Loading local vanilla map; generating cache if missing…':'로컬 바닐라 지도 불러오는 중… (필요 시 캐시 생성)','Loading vanilla bundle…':'바닐라 번들 불러오는 중…',
 'Vanilla atlas · read only':'바닐라 지도 · 읽기 전용','Province':'프로빈스','State':'주','Strategic region':'전략 지역','Base owner (raw)':'기본 소유국 (원본)','Terrain':'지형','Continent':'대륙','Coastal (raw)':'해안 여부 (원본)','Impassable states':'통행 불가 주','Map attributes (base)':'지도 속성 (기본값)','Map mode':'지도 모드','Map attribute':'지도 속성','Search':'검색','Province ID':'프로빈스 ID','State ID':'주 ID','Region ID':'전략 지역 ID','Country TAG':'국가 태그','Find':'찾기','Layers':'레이어','Province borders':'프로빈스 경계','State borders':'주 경계','Base owner borders':'국가 경계','Strategic region borders':'전략 지역 경계','Coast / land edge':'해안선','Water borders':'해역 경계','Blocked province edges':'통행 불가 프로빈스 경계','Simplify overview':'축소 시 경계 간소화','Reduce SVG seams':'SVG 이음새 감소','Hover highlight':'마우스 강조','Railways':'철도','Supply nodes':'보급 거점','Victory points (base)':'승점 (기본값)','City names (base VP)':'도시 이름 (기본 승점)','Railway level numbers':'철도 레벨 숫자','Factory counts (C / M / D)':'공장 수 (민간 / 군수 / 조선소)','Base capital states':'기본 수도 주','Naval bases (base)':'해군기지 (기본값)','Air bases (base)':'공군기지 (기본값)','Land forts (base)':'육상 요새 (기본값)','Coastal forts (base)':'해안 요새 (기본값)','Special sea links':'특수 해상 연결','Map renderer':'지도 렌더러','Vanilla sources':'바닐라 원본','Hide inspector':'상세 정보 숨기기','Show inspector':'상세 정보 보기','Legacy viewer':'기존 뷰어','Fit':'전체 보기','Region inspector':'지역 상세 정보','Vanilla source inventory':'바닐라 원본 목록','Source category':'원본 분류','Search source paths':'원본 경로 검색','Find file…':'파일 찾기…','Close':'닫기','Select a source.':'원본 파일을 선택하세요.','All sources':'전체 원본','Map':'지도','State history':'주 역사','Country history':'국가 역사','Buildings':'시설','Resources':'자원','State categories':'주 유형','Strategic locations':'전략적 위치','Country definitions':'국가 정의','Country tags':'국가 태그','Bookmarks':'시나리오','Localisation':'번역','Display name':'표시 이름','Source label':'파일명 기반 이름','Name key':'이름 키','Members':'소속 프로빈스 수','Source':'원본 경로','Manpower':'인력','Category':'유형','Local supplies':'지역 보급량','Impassable':'통행 불가','Resources · base quantities':'자원 · 기본 수량','State facilities · base levels':'주 시설 · 기본 레벨','Factories C / M / D (base)':'공장 수 (민간 / 군수 / 조선소)','Declared capital of':'수도 지정 국가','Model placement rows (not built levels)':'모델 배치 레코드 (건설 수치 아님)','Placement slots by type':'유형별 배치 슬롯','Direct cores':'직접 핵심주 지정','Direct claims':'직접 영유권 주장','Direct controller':'직접 통제국','Dated / conditional history blocks':'날짜별 / 조건부 역사 블록','Province facilities & victory points':'프로빈스 시설 및 승점','Structured data diagnostics':'구조화 데이터 진단','Resources & economic definitions':'자원 및 경제 정의','Base politics & facilities (raw)':'기본 정치·시설 (원본)','Access restrictions (raw)':'통행 제한 (원본)','All direct history assignments':'직접 역사 설정 전체','Weather & region definitions':'날씨 및 지역 정의','All top-level assignments':'최상위 설정 전체','Raw source':'원본 스크립트','Inspect a region':'지역을 선택하세요','Provinces':'프로빈스','States':'주','Strategic regions':'전략 지역','Indexed source files':'원본 파일 수','Railway definitions':'철도 정의','Supply records':'보급 기록','Special adjacencies':'특수 인접 관계','Blocked province pairs':'통행 불가 프로빈스 쌍','Blocked pairs without shared edge':'공유 경계 없는 통행 불가 쌍','Country tag':'국가 태그','Land provinces':'육지 프로빈스','Color':'색상','Game color':'게임 색상','Fallback display color':'대체 표시 색상','Interpretation':'해석 기준','Type':'종류','Area (pixels)':'면적 (픽셀)','Shared-edge neighbors':'경계 공유 이웃','Explicit blocked neighbors':'명시적 통행 불가 이웃','Continent ID':'대륙 ID','Victory point name':'승점 지역명','Railway paths':'철도 경로 수','Supply node levels':'보급 거점 레벨','Special adjacency references':'특수 인접 참조','Direct victory points':'직접 승점','Not defined':'미정의','Not specified':'미지정','Not loaded':'미로드','Unresolved':'해석 보류','Unresolved / unsupported':'해석 보류 / 미지원','None':'없음','Explicit 0':'명시적 0','Geometry':'기하학 정보','No provinces assigned':'소속 프로빈스 없음','Region not found':'지역을 찾을 수 없음','Select a province or search an ID.':'프로빈스를 선택하거나 ID를 검색하세요.','land':'육지','sea':'해양','lake':'호수','plains':'평원','forest':'삼림','mountain':'산악','hills':'구릉','desert':'사막','jungle':'정글','urban':'도시','marsh':'습지','ocean':'대양','lakes':'호수','yes':'예','no':'아니요','true':'예','false':'아니요','Building cap factor':'건물 상한 배율','Victory points (province)':'승점 (프로빈스)','Civilian factory':'민간공장','Military factory':'군수공장','Dockyard':'조선소','Infrastructure':'기반시설','Air base':'공군기지','Naval base':'해군기지','Land fort':'육상 요새','Coastal fort':'해안 요새','oil':'석유','steel':'철강','aluminium':'알루미늄','rubber':'고무','tungsten':'텅스텐','chromium':'크로뮴','coal':'석탄','Map overlays · base data':'지도 레이어 · 기본 데이터','Railway · thickness = level; purple = conflicting levels':'철도 · 굵기 = 레벨, 보라색 = 복수 레벨','Gold square · supply node':'금색 사각형 · 보급 거점','Dark circle · victory points (larger ≥ 10)':'진한 원 · 승점 (10 이상은 큰 원)','English VP names · zoom in for labels':'승점 지역명 · 확대 시 표시','Numbers = declared rail levels':'숫자 = 원본 철도 레벨','C / M / D = civilian / military / dockyard; – absent, ? unresolved':'민간 / 군수 / 조선소 · – 미지정, ? 해석 보류','Red square · base capital state of matching raw owner':'붉은 사각형 · 기본 수도 주','Blue square · naval base N':'파란 사각형 · 해군기지 N','Purple circle · state air base A':'보라색 원 · 공군기지 A','Brown square · land fort F':'갈색 사각형 · 육상 요새 F','Teal circle · coastal fort C':'청록색 원 · 해안 요새 C','Blue dashed · special sea connection (schematic)':'파란 점선 · 특수 해상 연결 (개략)','Schematic links and interior province anchors, not game model positions.':'개략 연결선 및 내부 대표점이며 실제 게임 모델 위치가 아닙니다.','Positive values grouped by observed ranks; ties stay together. Dated/conditional effects not applied.':'양수는 실제 순위에 따라 분류하며 같은 값은 같은 색을 사용합니다. 날짜별·조건부 효과 미적용.','Weather periods':'기후 기간별 설정','Weather diagnostics':'기후 데이터 진단','Period':'기간','Temperature range':'기온 범위','no_phenomenon':'맑음 가중치','rain_light':'약한 비','rain_heavy':'폭우','snow':'눈','blizzard':'눈보라','arctic_water':'극지 해역','mud':'진흙','sandstorm':'모래폭풍','min_snow_level':'최소 적설량','Weather weights, not live weather or normalized probabilities.':'기상 가중치이며 실시간 날씨나 정규화 확률이 아닙니다.',
 "Vanilla atlas · base state editing (experimental)":"바닐라 지도 · 주 기본값 편집 (실험적)",
 "Undo":"실행 취소",
 "Redo":"다시 실행",
 "Export":"내보내기",
 "Export changed files as a separate mod":"변경 파일을 별도 모드로 출력",
 "Edit base state values":"주 기본값 편집",
 "Experimental session draft. Only manpower and local supplies. Export before closing.":"실험적 세션 편집입니다. 인력 및 지역 보급량만 지원합니다. 종료 전 내보내세요.",
 "State attribute":"주 속성",
 "New value":"새 값",
 "Apply":"적용",
 "Remove assignment":"속성 제거",
 "Whole number, 0–2147483647":"정수, 0–2147483647",
 "Nonnegative decimal, max 2147483647":"음이 아닌 소수, 최대 2147483647",
 "Remove local supplies assignment?":"지역 보급량 설정을 제거하시겠습니까?",
 "Full source comparison":"전체 원본 비교",
 "Export changed state files":"변경된 주 파일 출력",
 "Create mod package":"모드 패키지 생성",
 "Exports experimental base state overrides only. Dated and conditional history is unchanged. Review before copying the mod package into the game mod folder.":"실험적 주 기본값 변경만 출력합니다. 날짜별·조건부 역사는 변경하지 않습니다. 게임 모드 폴더에 복사하기 전 확인하세요.",
 "Change game folder":"게임 폴더 변경",
 "No game folder connected":"연결된 게임 폴더 없음",
 "Game folder selection cancelled":"게임 폴더 선택 취소",
 "Load vanilla to connect your Hearts of Iron IV installation, or open an existing JSON/SVG file.":"바닐라 불러오기로 HOI4 설치 폴더를 연결하거나 기존 JSON/SVG 파일을 여세요.",
 "Game files are read-only. Edited files are exported separately.":"게임 원본은 읽기 전용이며 변경된 파일은 별도로 출력됩니다.",
 "State editor":"주 편집기",
 "Population and supply":"인구 및 보급",
 "Only the supported fields are editable. Other source data is preserved. Apply saves to this session draft; Export creates native mod files.":"지원되는 속성만 편집할 수 있습니다. 다른 원본 데이터는 유지됩니다. 적용은 세션에 반영하며, 내보내기는 실제 모드 파일을 생성합니다.",
 "Apply changes":"변경사항 적용",
 "Edit state":"주 편집",
 "No supported editable fields":"편집 가능한 속성이 없습니다.",
 "Cancel":"취소",
 "Resource definitions unavailable. Reopen after source loading completes.":"자원 정의를 사용할 수 없습니다. 원본 로딩 완료 후 편집 창을 다시 여세요.",
 "Blank means not defined; zero is an explicit value. Unknown and ambiguous resource definitions are not editable.":"빈칸은 미정의, 0은 명시적인 값입니다. 알 수 없거나 중복된 자원 정의는 편집할 수 없습니다.",
 "State editor sections":"주 편집기 항목",
 "Basic properties":"기본 정보",
 "State buildings":"주 단위 건물",
 "Building definitions unavailable. Reopen after source loading completes.":"건물 정의를 사용할 수 없습니다. 원본 로딩 완료 후 편집 창을 다시 여세요.",
 "Declared per-building caps only. Shared slots, technology, conditions and effective game limits are not evaluated. Province facilities are separate.":"건물별 선언 상한만 적용합니다. 공유 슬롯, 기술, 조건, 실제 게임의 건설 한도는 계산하지 않습니다. 프로빈스 시설은 별도입니다.",
 "Declared maximum":"정의상 최대 레벨",
 "Shared construction slots":"공유 건설 슬롯",
 "Province facilities":"프로빈스 시설",
 "Edit province facilities":"프로빈스 시설 편집",
 "Declared state total":"정의상 주 전체 상한",
 "Coastal province required":"해안 프로빈스 필요",
 "Select a land province in this state.":"이 주에 속한 육지 프로빈스를 선택하세요.",
 "Direct facility levels only. Coast and simple aggregate caps are checked. Transport, grouped caps, DLC facilities and model placement require separate editors.":"직접 시설 레벨만 편집합니다. 해안 조건과 단순 주 전체 상한을 검사합니다. 교통망, 그룹 제한, DLC 시설, 모델 배치는 별도 편집 대상입니다.",
 "Declared category slots and cap factor are not effective construction limits. Existing buildings and terrain are unchanged.":"주 유형의 기본 슬롯과 배율은 실제 게임의 건설 한도가 아닙니다. 기존 건물과 지형은 그대로 유지됩니다.",
 "State category definitions unavailable. Reopen after source loading completes.":"주 유형 정의를 사용할 수 없습니다. 원본 로딩 완료 후 편집 창을 다시 여세요.",
 "Declared base building slots":"정의상 기본 건설 슬롯",
 "Localised names":"다국어 이름",
 "Only unique standard state name keys are editable.":"고유한 표준 주 이름 키만 편집할 수 있습니다.",
 "Edit any available language. Clear an override to restore the original. Missing languages are not automatically translated.":"사용 가능한 언어만 수정하세요. 입력값을 비우면 원본으로 복원됩니다. 미번역 언어는 자동 번역하지 않습니다.",
 "Language source unavailable":"언어 원본 없음",
 "Original name":"원본 이름",
 "Politics":"정치",
 "Base political history":"기본 정치 역사",
 "Country tag definitions unavailable. Reopen after source loading completes.":"국가 태그 정의를 사용할 수 없습니다. 원본 로딩 후 편집 창을 다시 여세요.",
 "Undated directives only. Ownership, control, cores and claims are independent. Dated and conditional effects remain unchanged.":"날짜 없는 기본 명령만 편집합니다. 소유국·통제국·핵심주·영유권은 독립적이며 날짜별·조건부 효과는 유지됩니다.",
 "Owner":"소유국",
 "Controller":"통제국",
 "Cores":"핵심주",
 "Claims":"영유권",
 "Select country":"국가 선택",
 "Add country":"국가 추가",
 "Remove":"제거",
 "Victory points":"승점",
 "Edit victory points":"승점 편집",
 "Direct undated victory points only. Removing a score does not remove its localisation.":"날짜 없는 기본 승점만 편집합니다. 승점을 제거해도 지명 현지화는 삭제하지 않습니다.",
 "History":"역사",
 "Dated state history":"날짜별 주 역사",
 "Dated blocks use native script. Syntax is checked, not gameplay semantics. The map continues to show undated data.":"날짜별 기록은 원본 스크립트로 편집합니다. 구문만 검사하며 게임 효과의 의미는 검증하지 않습니다. 지도는 날짜 없는 기본 데이터를 표시합니다.",
 "New history date":"새 역사 날짜",
 "Add date":"날짜 추가",
 "History script":"역사 스크립트",
 "Delete date block":"날짜 기록 삭제",
 "Invalid or existing history date":"잘못되었거나 이미 존재하는 날짜",
 "Added":"추가",
 "Removed":"삭제",
 "Modified":"수정",
 "Changes the native state flag, not province adjacency rules.":"주 통행 불가 속성만 변경하며 프로빈스 인접 관계 규칙은 변경하지 않습니다."
};
export function tr(lang:Language,key:string):string{
 if(lang==='en')return key;
 if(Object.prototype.hasOwnProperty.call(K,key))return K[key];
 for(const [prefix,translation] of [['Resource: ','자원: '],['State: ','주: '],['Province: ','프로빈스: '],['Province ','프로빈스 '],['Railway line ','철도 원본 줄 '],['Adjacency line ','인접 관계 원본 줄 '],['Base owner: ','기본 소유국: '],['Selected ','선택: ']] as const)if(key.startsWith(prefix))return translation+tr(lang,key.slice(prefix.length));
 return key;
}
export function nameWithFallback(key:string,lang:Language,english:ReadonlyMap<string,string>,korean:ReadonlyMap<string,string>,fallback:string):string{
 return (lang==='ko'?korean.get(key):undefined)||english.get(key)||fallback;
}
// Only capture static interface text/attributes before any source data enters the DOM.
export function staticTranslator(root:HTMLElement){
 const texts:{node:Text;original:string}[]=[],attrs:{node:Element;name:string;original:string}[]=[];
 const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
 while(walker.nextNode()){const node=walker.currentNode as Text;if(node.data.trim())texts.push({node,original:node.data});}
 for(const node of Array.from(root.querySelectorAll('[aria-label],[placeholder]')))for(const name of ['aria-label','placeholder'])if(node.hasAttribute(name))attrs.push({node,name,original:node.getAttribute(name)!});
 return (lang:Language)=>{for(const {node,original} of texts)node.data=original.replace(/\S(?:.*\S)?/,s=>tr(lang,s));for(const a of attrs)a.node.setAttribute(a.name,tr(lang,a.original));};
}
