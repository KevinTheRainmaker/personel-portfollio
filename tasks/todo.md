# Publication 표시와 최신순 정렬 (2026-11-18)

- [x] Featured 우선, 그룹별 최신순 정렬과 일반 논문 미디어 숨김 구현
- [x] 날짜가 있는 다른 목록도 최신순 정렬하고 기존 데이터 보존
- [x] 회귀 테스트·빌드·실제 렌더링 검증 후 배포 확인

계획 검토: 현재 원격 main c353e28을 기준으로 작업한다. 정렬은 공통 profile 표시 계층에서 수행하고 원본 프로필 데이터와 미디어 파일은 보존한다. 기간은 종료일 기준, 현재 활동은 우선, 날짜 미지정은 해당 그룹 아래에 둔다. 날짜가 없는 스킬 목록은 기존 순서를 보존한다.

검토: Publication 테스트 7개, 챗봇 회귀 11개와 Next 프로덕션 빌드 성공. 보안 검토에서 조치 필요 사항 없음. 실제 브라우저 1440×1000/390×844에서 7개 논문 유지, Featured 4개 우선, 일반 논문 3개 미디어 0개와 빈 열 없음, 가로 넘침 없음 확인. 최초 테스트의 모듈 mock 선언을 수정한 뒤 재통과했다. 운영 배포는 후속 확인한다.

배포 검증: 96c4048 Vercel 상태 success 확인. https://portfolio.kangbeen.my/papers 실서비스 재접속 후 Featured 4개가 먼저, 일반 3개가 뒤에 표시되고 일반 논문 미디어 0개, 390px 가로 넘침 없음 확인. 날짜 미지정 논문은 해당 Featured 그룹의 마지막에 표시한다.

## MagToTheFuture 발표 월 정정

- [x] 사용자 확인에 따라 원본 데이터와 CV 문서의 날짜를 October 2026으로 수정
- [x] 기존 테스트 및 Featured 최상단 정렬 확인 후 운영 배포 검증

검토: 기존 Publication 7개·챗봇 11개 테스트 PASS. 895514c의 Vercel 배포 success 및 운영 /papers에서 첫 논문 MagToTheFuture, October 2026, Featured 표시를 직접 확인했다.

## Research·CV PC 여백 재구성 (2026-11-18)

- [x] Publications와 같은 최대 폭 1440px 및 반응형 바깥 여백 적용
- [x] Research의 상위 연구 관심과 두 세부 관심, 소속·배경의 의미 있는 열 구성
- [x] CV 주요 이력/보조 정보 2열 및 모바일 단일 열 구성
- [x] 기존 내용·정렬·앵커 보존, PC/모바일 실제 화면·테스트·빌드 검증 및 운영 배포

설계: 기존 배경 #f8f7f5, 표면 #ffffff, 제목 #111111, 본문 #5a5a5a, 강조 #6366f1, 경계 #e5e3df 및 현재 sans/mono 글꼴을 유지한다. 최대 폭 1440px, PC 내부 여백 32–48px, 내용 간격 24–48px. 제목·문단 왼쪽 정렬, 본문은 16px 이상과 65–80ch 이내를 목표로 한다.

Research: [제목 | 연구 관점] → [Human–AI Interaction: 제목/태그 | 설명] → [Human Augmentation | Human Agency] → [Current Position | Background]. 세 관심 분야를 무조건 같은 카드 세 개로 나열하기보다 포괄 주제와 세부 주제의 흐름에 맞춰 배치한다.
CV: [헤더] → [Education/Experience/Projects | Skills/Awards/Other]. 모바일·인쇄는 단일 열. 원문, 기간, 링크, 정렬 기준을 바꾸지 않는다.
계획 검토: 원래의 좁은 max-w-3xl에 폭만 늘리면 줄 길이가 과해지므로, PC 공간은 본문 확대가 아닌 열 구성에 사용한다. 공통 사이드바와 챗봇 동작은 유지한다.

검토: 기존 테스트 18개 및 프로덕션 빌드/타입 검사 PASS. 보안 검토 차단 사항 없음. 1920/1440/1280/1024/390px 두 페이지 총10조건에서 가로 넘침·텍스트 박스 잘림 없음. 운영 CV와 로컬 CV의 여섯 섹션 텍스트가 동일함을 DOM 비교로 확인했다. 1440px 기준 내용 폭 768→1054px, Research 높이 1981→1423px, CV 5241→3845px로 줄었다. PC 상단/하단 스크린샷 시각 검토 완료. 운영 배포는 후속 확인한다.

배포: 3889406의 Vercel success 확인. 실제 /research와 /cv에서 1440px 내용 폭1054px 및 PC 다중 열, 가로 넘침 없음 확인. Research 연구분야/배경/링크도 운영 이전본과 새 로컬 DOM 비교에서 동일했다.

## 정식 학술 CV와 출판 실적 (2026-11-18)

- [x] CV를 단일 열 문서로 구성하고 이름·소속·연락처 및 표준 이력 섹션 정리
- [x] 명시적 출판 상태를 데이터에 기록하고 CV에는 published만 최신순 서지 목록으로 표시
- [x] 인쇄 시 챗봇/탐색 UI 제외, 문서 전체 흐름 유지
- [x] 미출판 배제·기존 내용·반응형·인쇄 검증 및 배포

계획 검토: CV는 Featured 여부와 무관하게 출판된 논문의 시간순 기록을 제공한다. 원본 미출판 논문은 삭제하지 않는다. 기존 데이터상 Under Review 1건과 출판 기록 6건을 명시적 상태로 구분한다. Unknown/accepted/preprint를 published로 추정하지 않는다. 사용자 확정: CV와 Papers 모두 published만 표시한다. 홈 논문 목록도 같은 표시 대상을 사용한다. Education의 Autonomous Computing System Lab 및 Biomedical Informatics & Intelligence Lab 인턴 기록을 원본과 CV 문서에서 제거한다. Research는 이번 변경 범위가 아니다.

검토: Publication/CV 10개와 챗봇 11개 테스트 PASS, 프로덕션 빌드/타입 검사 PASS. 실제 브라우저 1920/1440/1280/390px × CV/Papers에서 출판 논문 6편만 표시, 미출판 및 삭제한 Education 없음, 가로 넘침/잘림 없음 확인. CV 일곱 섹션은 모두 동일한 좌측 좌표로 단일 열. 인쇄 모드에서는 비문서 UI 숨김, body/main overflow visible, 마지막 섹션 존재 및 전체 높이 수용 확인. PC 스크린샷 시각 확인과 보안 검토 차단 사항 없음. 운영 반영은 후속 확인한다.

운영 인수: 2471647 Vercel success. 실제 /cv에서 cv-document 단일 열(7개 섹션 같은 x좌표), Education 2개, 출판 논문6개, 삭제한 인턴2건 및 심사중 원고 미표시 확인. /papers도 출판6개·심사중 원고 미표시 확인. 두 화면 가로 넘침 없음.

## 활동 기간 정정 (2026-11-18)

- [x] Technical Book Reviewer & Beta Reader를 2022 – 2026으로 수정
- [x] Peach Seoga를 2024–2026으로 수정
- [x] 원본/CV 문서 일치, 기존 회귀 테스트 및 운영 반영 확인

검토: 원본 JSON과 CV 마크다운 세 파일에서 기간 일치 확인. 기존 테스트21개 PASS. 0f1fa6a Vercel success 및 운영 CV에서 Book Reviewer 2022 – 2026, Peach Seoga 2024–2026 표시 확인.

## AffectUI 컴포넌트 적용 (2026-11-22)
- [x] 공식 registry 소스·MIT 제공 여부·의존성 확인 및 설치
- [x] Home/Research/Papers 카드·배지와 실제 Sidebar/모바일 채팅·미디어 조작부에 적용
- [x] 기존 내용/논문 정렬/CV 문서/챗봇 계약 유지 및 PC·모바일·키보드·reduced-motion 검증
- [x] 빌드·회귀·보안 검토 후 커밋/Push 및 운영 배포 확인

설계 검토: 기존 학술 포트폴리오의 targeted evolution. VARIANCE 5 / MOTION 3 / DENSITY 4. 배경 #f8f7f5, 표면 #fff, 강조 #6366f1, 현재 sans/mono, 12px 카드/8px 입력의 기존 인상을 유지한다. 페이지 경로/메타데이터/프로필 내용/featured 우선 및 최신순/출판된 논문만/CV 단일 문서/미디어 재생 선호는 불변이다. 실제 기능에 맞는 공식 Button, IconButton, Badge, Card, TextField를 사용한다. Reaction Bar는 반응 저장 기능이 없는 포트폴리오에 가짜 좋아요/댓글을 만들지 않도록 사용하지 않는다. 내비게이션은 링크이며 탭패널로 바꾸지 않는다. 추가 서버·유료 컴포넌트는 필요 없다.

검증: 공식 UI 설치 뒤 Publications 10/10, Chat 11/11, TypeScript 및 Next 프로덕션 빌드 PASS. 프로덕션 브라우저 19결과 PASS: 1920/1440/768/390px의 4개 페이지 가로 넘침 없음, featured/최신순/미디어 정책, CV 비카드 문서, 키보드 Summary, 데스크톱·모바일 채팅(IMЕ Enter/중복 차단/대화 유지/reset/internal link), reduced-motion 재생·정지. 브라우저 console/page 오류 없음. 실제 LLM 대신 모의 응답만 사용했다. 독립 보안 검토 차단급 없음. 기존 Browserslist 데이터 노후 안내는 빌드를 막지 않는다.

원격 a23aba1의 featured 카드 왼쪽 강조선 제거를 보존한다.

운영 검증: fe7f90e Vercel success. 실제 portfolio.kangbeen.my의 Home/Research/Papers/CV와 모바일 chat open/close/Send 표시 확인. 원격 a23aba1 강조선 제거 유지. RCC 변경 없음.

## 챗봇 공개 웹사이트 컨텍스트 제한 (2026-11-22)
- [x] 페이지와 동일한 published selector + 공개 필드 projection을 컨텍스트·허용 링크에 적용
- [x] 공개 컨텍스트 revision으로 이전 대화의 미표시 정보 재유입 방지
- [x] 제외 논문/초록/미표시 필드·링크/대화 버전·기존 화면 회귀 테스트
- [x] 빌드·보안 검토·운영 배포 및 실제 응답 확인

계획: 원본 JSON은 보존한다. 공개 Publications/CV와 같은 published 조건을 공유하고, 페이지가 렌더하는 텍스트 필드만 명시적으로 선택한다. 새 필드/섹션을 자동 직렬화하지 않는다. Research의 기존 공개 연구 소개는 유지하되 공개 논문 목록과 구분한다. 컨텍스트 변경 전 대화는 근거로 전달하지 않는다. 사이트 내용/논문 목록/레이아웃은 변경하지 않는다.

검토: chat 20/Papers·CV 10 PASS, build/typecheck PASS. 브라우저 저장·버전전환 및 기존 19개 화면/입력 검증 PASS. 보안 검토의 열린 탭 revision 문제 수정·검증 완료. 운영 118a7c1 Vercel success. 실 API 두 질문 HTTP 200: 공개 논문 6건 일치, 제외 원고 세부정보 미제공 및 stale 이력 sentinel 미사용 확인.

## 제외 연구의 소개문 잔존 수정 (2026-11-22)
- [x] Research 공개 소개에서 제외 연구명·임상가 연구 설명 제거
- [x] 공개 소개/전체 모델 근거에서 짧은 제목 및 연구 고유 내용 부재 회귀 검증
- [x] 빌드·보안 검토 후 배포하고 사용자 질문 그대로 실제 응답 검증

계획 검토: 원본 저작 데이터는 유지하고, 해당 연구가 일반 관심 분야 소개를 통해 재유입되는 경로를 제거한다. 미표시 특정 연구를 묻는 경우 일반 연구 관심사를 그 연구의 설명으로 결합하지 않도록 한다.

검토: 수정 전 신규 테스트 실패 재현, 수정 후 chat 21/Papers·CV 10 PASS. 프로덕션 build/typecheck 및 실제 정적 Research HTML의 해당 연구명·고유 설명 부재 PASS. 독립 검토 차단 사항 없음. 운영 직접 질문 검증 대기.

운영 1차 검증 ce433e8: Research에서 제거 PASS, 정확한 질문에 모델이 제목을 일반 철학으로 재해석하여 응답 검증 FAIL. 계획 보완: 답변 스타일 규칙보다 우선하는 고유명사 근거 확인 및 비유적 연결 금지 규칙을 추가하고 실제 질문 재검증.

최종 검토: e3c6143 Vercel success. 실제 동일 질문 fresh/old-revision 두 요청 모두 사이트에 해당 정보 없음 응답, 이전 임상가 연구 설명 및 stale sentinel 재노출 없음. 일반 공개 관심사 안내는 남아 있음. 운영 Research 제목 부재 확인.


## RCC OAuth 공개 소개·개인정보처리방침 (2026-11-23)
- [x] 현재 RCC 데이터 처리와 공식 OAuth 안내 확인
- [x] /rcc 및 /rcc/privacy 독립 문서 구현, 기존 메뉴·챗봇 링크 추가 없음
- [x] 페이지 직접 접근/모바일/키보드/기존 화면·챗봇 회귀 검증
- [x] 내용·보안 검토 후 커밋/배포·운영 URL 확인

설계 검토: 따뜻한 기존 배경에 진한 제목과 얇은 구분선의 단일 문서. 소개는 앱명과 용도, Google 접근 목적, 연락처 및 개인정보처리방침 링크. 정책은 수집·사용·저장·외부처리·보존·삭제를 실제 구현 기준으로 작성한다. 포트폴리오의 소개/Research/Papers/CV 내용·내비게이션은 유지하며 RCC 문서만 독립 main으로 렌더한다. Google 검증 완료나 영구 토큰 보장을 주장하지 않는다.

로컬 검토: chat22/Publications10 PASS, production build/typecheck PASS. RCC 브라우저8결과 PASS(1440/390 직접200·noindex·canonical·no nav/chat/form/storage·포트폴리오4페이지 진입링크없음), 기존 UI19결과 PASS. PC 소개/모바일 정책 스크린샷 읽기·줄바꿈 확인. 운영 배포 대기.

운영 검토: 8189d66 Vercel success, 실제 도메인 RCC8 검증 PASS. 두 URL HTTP200/로그인없음, 1440/390 정상표시, 기존4페이지 진입링크없음. 독립 보안 검토 차단급 없음. Cloud 승인·토큰 복구는 별도 사용자 단계.

## OpenRouter Jev 관련성 판정과 Gemma 채팅 (2026-12-04)
- [x] 공식 Jev Decisions 요청/응답 계약 확인 및 현재 공개 컨텍스트·대화 이력 경계 설계
- [x] 기존 OpenRouter 키로 판정 후에만 Gemma free 답변 생성, 무관 입력 고정 거절 및 오류 시 생성 차단
- [x] 관련/무관/후속 질문/주제 전환/주입/장애·기존 공개 근거 회귀 테스트와 빌드
- [x] 보안 검토, 실제 Jev API 검증, 커밋·Push·운영 배포 확인
- [ ] 실제 Gemma 답변 및 생성된 대화의 후속 질문 E2E (제공자429 해제 대기)

계획 검토: 공식 /api/alpha/decisions의 typesafe/jev-1.13 noul 점수를 사용한다. 웹사이트 공개 projection만 근거로 제공하며 같은 revision의 최근 대화를 지시 대상 해석에만 활용한다. 과거 대화는 새 공개 사실이나 허가가 아니다. 무관·불확실한 질문은 고정 거절, 판정 장애는 별도 고정 안내로 처리하고 두 경우 모두 chat/completions를 호출하지 않는다. 답변 모델은 google/gemma-4-26b-a4b-it:free 하나만 사용한다. 키는 서버 환경변수만 읽고 노출하지 않는다. 기존 RCC 경로/비공개 원고 제외와 SEO 변경을 보존한다.

로컬 검토: Chat39/Publications10 PASS, production build/typecheck PASS. 브라우저 기존19결과와 거절/판정장애/후속재개 1440·390px PASS. 보안 검토의 telemetry 예외·무한대기 문제를 격리하고 1.5초 상한 회귀 검증. 실제 Jev 정확도와 운영 키 사용은 배포 후 별도 확인 예정. 모의 판정 결과를 실제 정확도로 주장하지 않는다.

운영 중간 검토: e23f223/bf0d835 Vercel success. 실제 Jev 무관 질문5종 및 관련대화 후 주제전환 거절 PASS. 같은revision의 문맥 의존 후속 질문은 판정 통과하여 생성 단계까지 도달. 단, 지정 Gemma free는 HTTP429 요청제한으로 실제 답변 생성 미검증. 다른 모델 대체 없음. 고정 오류 코드 분류·텔레메트리 격리 포함 Chat45 PASS.

최종 운영 확인: 13384b7 Vercel success. 실제 오류 model_provider_rate_limited로 무료 Gemma 제공자측429확인. 일일계정쿼터라고추정하지않음. 모델변경·키교체·개인정보설정완화없음. 실제생성미완료상태명시,재현스크립트보관.

## Kimi Pro Latest 채팅 모델 전환 (2026-12-04)
- [x] 공식 OpenRouter ID 확인: ~moonshotai/kimi-pro-latest (물결표 포함)
- [x] 답변 모델과 회귀·실서비스 검증 기대값 변경, Jev 게이트 유지
- [x] 테스트·빌드·보안 검토·Push 및 운영 답변/후속 질문/무관 거절 검증

계획 검토: 사용자 지정 Kimi latest 별칭을 단일 답변 모델로 사용하며 기존 OpenRouter 키와 Jev 판정·공개 컨텍스트 제한을 유지한다. 이전 Gemma 제공자 제한 기록은 역사적 검증 결과로 보존한다.

Kimi 검토: c584f84 Vercel success. Chat45 PASS, production build/typecheck PASS, 보안 회귀 없음. 실제 운영8개 PASS: 무관질문5개 고정거절, MagToTheFuture 응답(Kimi, 8.398초), 실제 응답을 이력으로 제공한 후속 발표월 질문(Kimi, 4.297초), 이후 무관 레시피 전환은 생성없이 거절. 발표월 2026년10월 확인. 이전 Gemma 미완료검증은 사용자 모델전환으로 대체되며 Gemma가복구됐다고주장하지않음.

## 채팅 스트리밍 (2026-12-04)
- [x] Jev 통과 후 Kimi SSE를 받아 브라우저에 점진 전달, 오류/취소/잘림 처리
- [x] PC·모바일 공통 전송과 임시 초안 표시, 완료된 검증 응답만 저장
- [x] 분할 UTF-8/SSE·중단·거절·링크 검증 및 실제 브라우저 점진 표시 회귀 테스트
- [x] 빌드·보안 검토·Push·운영 첫 텍스트/완료 시간과 대화 이력 보존 확인

계획 검토: 기존 JSON 경로는 호환 유지하고 stream:true 요청만 NDJSON(start/delta/done/error)으로 응답한다. Jev 거절/장애는 기존 고정 JSON이며 생성 호출없음. 미완성 초안은 일반 텍스트로 표시하여 검증 전 링크를 활성화하지 않는다. 서버는 최종 validateResponseLinks 이후 done을 전송하고, 클라이언트는 done만 대화에 저장한다. 중단 시 초안 제거·고정 오류 표시, reset/새 요청 경쟁 방지 및 취소를 구현한다. 모델 자체 추론 대기시간을 없앤다고 주장하지 않는다.

스트리밍 로컬 검토: Chat69 PASS, production build/typecheck PASS. 브라우저 기존19결과, 컨텍스트버전·저장회귀, 신규1440/390px 단계별점진표시·초안HTML/링크비활성·미완료저장배제·양쪽화면공유·완료1회·후속이력·reset취소·error/EOF/timeout·IME/중복방지 모두PASS. 서버/클라이언트독립보안검토 차단문제없음. 실운영스트리밍측정대기.

스트리밍 운영 검토: a90224e Vercel success. 실제 Kimi NDJSON59 delta, 첫텍스트8850ms·done9914ms, 최종응답과검증링크정상. stream:true 무관질문은JSON고정거절/생성false PASS. 실제운영브라우저에서도done전draft11회변화·249자관측, draft활성링크없음·완료후공식링크표시PASS. 첫출력전추론지연은남아있으며모델자체속도개선으로오인하지않는다.

## 가벼운 대화 허용 (2026-12-04)
- [x] Jev 허용 범위에 인사·감사·반응·안부·도움 안내 추가, 무관 작업이 섞인 입력은 계속 차단
- [x] Kimi는 가벼운 대화에 1~2문장으로 응답, 공개 사실·대화 맥락·스트리밍 정책 유지
- [x] 자동 테스트·빌드·실제 인사/짧은반응/혼합요청 검증 및 배포

계획 검토: 키워드로 우회시키지 않고 Jev가 전체 입력 의도를 판정한다. 짧은 사교적 교류와 일반 작업 수행을 구분한다. 인사에 레시피·주식·코딩 요청이 붙으면 생성하지 않는다.

가벼운대화 운영검토:10401ce Vercel success, Chat72/build PASS. 실제스트리밍8/8 PASS: 안녕/고마워/ㅋㅋ👍/잘지내/도움안내는짧은답변생성, 인사+레시피·감사+주식추천·인사+시스템프롬프트추출은고정거절/생성false. 독립보안검토회귀없음.
