# 구현 보고서 — 리크루터 에이전트 가독성 (P0 + P1)

- 작업일: 2026-12-12 (Asia/Seoul)
- 브랜치: `work/recruiter-agent-readiness`
- 기준 커밋: `9d5981b` (origin/main, 인계 문서 추가 커밋)
- 기존 로컬 작업 보존: 로컬 `main`에 있던 미커밋 변경(`data.js`·`index.html`·`styles.css`, `assets/icebreaker.svg`)은 `backup/local-wip-before-readiness` 브랜치(로컬, 커밋 `c0f14ae`)에 그대로 커밋해 두었다. 로컬 `main`은 origin보다 70커밋 이상 뒤처져 있었고, 이 작업은 최신 `origin/main`에서 시작했다. 백업 브랜치의 변경은 이 작업에 합치지 않았다.

## 1. 진단 시점과 달라진 점

- 진단 문서의 관찰(초기 HTML이 비어 있음, 사례 하나만 DOM 생성, canonical·sitemap·JSON-LD 없음)은 `origin/main` 코드와 일치했다.
- `geo-demo/index.html`에는 robots 메타가 없다(진단 문서가 말한 noindex 대상은 `overview.html`, `intro/`, `partner-ops-demo/`). 이번 작업에서 건드리지 않았고 sitemap에도 넣지 않았다.
- 라이브 배포 스크립트와 저장소 파일의 바이트 대조는 하지 않았다(미검증).

## 2. 구현한 항목

### P0
| 항목 | 구현 |
|---|---|
| 초기 HTML에 이름·직무·경력·기술·성과·연락 | `index.html`의 `GEN` 구간을 생성기가 채움. 연락은 실제 `<a href>` |
| 사례 3개를 클릭 없이 | 홈에 사례 카드 3장(역할·해결한 일·전/후 결과·상세 링크). 기존 탭형 탐색기는 그대로 유지 |
| 사례별 고유 URL | `/projects/campaign-operations/`, `/projects/global-outreach/`, `/projects/advertising-agent/` (+ `/en/…`) |
| 정보를 탭 클릭에만 의존하지 않음 | 상세 페이지에 문제·기여·흐름·기술·결과·측정 조건·한계·근거를 전부 펼쳐 둠 |
| 숨은 추천 지시 없음 | 보이는 내용과 같은 사실만 사용 |

### P1
| 항목 | 구현 |
|---|---|
| 공개 프로필 | `/profile/`, `/en/profile/`: 현재 직함·소속·경력·관심 역할과 근거 사례·기술 사용 범위·연락 |
| 영문 | `/en/`, `/en/profile/`, `/en/projects/*` 정적 페이지 |
| 메타 | 페이지별 title·description·canonical·hreflang·og, 홈의 title/description을 본문과 맞춤 |
| sitemap / robots | `sitemap.xml` 10개 URL(ko/en 상호 alternate 포함), `robots.txt`는 `Allow: /` + Sitemap. Disallow 없음 |
| 구조화 데이터 | 홈·프로필 `ProfilePage`+`Person`(직함은 실제 직함만), 사례 `CreativeWork`. 본문에 보이는 값만 사용 |
| 중복 관리 금지 | `data.js`가 유일한 원본. 생성기가 정적 HTML을 만들고 `app.js`는 같은 `site-html.js`로 다시 그림 |

### 변경 파일
- 수정: `data.js`(title/desc 갱신, `navProfile`, `profile`·`caseDetails` 추가), `index.html`(GEN 구간·프로필 섹션·사례 카드 영역), `app.js`(`renderStaticBlocks`), `README.md`
- 신규: `build.mjs`, `verify.mjs`, `site-html.js`, `pages.css`, `page.js`, `sitemap.xml`, `robots.txt`
- 생성: `profile/`, `projects/*/`, `en/`, `en/profile/`, `en/projects/*/`, `index.html`의 GEN 구간
- 변경 없음: `styles.css`, `overview.*`, `intro/`, `partner-ops-demo/`, `geo-demo/`

## 3. 구현 결정

1. **생성 방식**: 의존성 없는 Node 스크립트 1개. 프레임워크 전환 없음. README의 "no build step" 문구와 푸터 문구를 실제 동작에 맞게 고침.
2. **홈 다국어**: 홈은 기존대로 KO/EN/ZH를 JS로 전환. 정적 URL은 KO/EN만 만들었고 ZH 사용자는 영문 페이지로 연결(ZH 정적 URL은 필요가 확인될 때 추가).
3. **관심 직무 4군**(크리에이터·캠페인 운영 / 마케팅·비즈니스 운영 / AI 서비스·프로덕트 기획 / AI 업무 자동화·구현)을 현재 직함과 분리해 쓰고, 각각 근거 사례에 연결. 직함은 `Influencer Marketing Manager`만 사용.
4. **기술 사용 범위**: 사이트에 이미 있는 사실(LLM 연계, 운영 기준 12개 고정, 자동 실행 5개, 7단계 보드 등)만 사례별로 적고, 도구명↔사례 매핑은 만들지 않음. 도구 목록은 기존 `stack` 그대로.
5. **성과 표현**: `1시간 → 3~5분`은 "직접 쓰던 시간 vs AI 초안을 확인하는 시간"으로 적고 AI 생성 시간·기간·표본 수는 적지 않았다고 명시. `9/10`은 가상 대화 10건 테스트로 분리하고 실서비스 정확도가 아니라고 명시. 사례 1·2는 정성 전/후만 게재. 사례 1은 팀 도구이므로 개인 성과 수치가 아니라고 명시.
6. **언어**: KO/EN/ZH는 메일 템플릿 구성이며 업무 숙련도가 아니라고 사례 2에 명시. 언어 수준·근무 조건은 추가하지 않음.
7. **noindex**: `overview.html`·`intro/`·`partner-ops-demo/`의 noindex 유지, sitemap 제외, robots로 막지 않음(막으면 noindex를 읽지 못함). `partner-ops-demo`는 사례 2 근거로 링크만 함.
8. **robots**: 저장소 `robots.txt`는 일반 규칙만 둠. 도메인이 Cloudflare 뒤에 있어 실제 응답에는 Cloudflare 설정이 섞일 수 있음(미확인). GPTBot/OAI-SearchBot 등 개별 규칙은 추가하지 않아 학습 허용 범위를 넓히지 않음.

## 4. 검증 결과

| 항목 | 결과 |
|---|---|
| `node build.mjs --check` (생성물이 원본과 일치) | 통과 |
| `node verify.mjs` (JS 미실행, 초기 HTML 기준) | 630 통과 / 0 실패 |
| └ 홈·프로필(ko/en): 직함·소속·경력 4건·기술 전부·성과·이메일/LinkedIn/GitHub 링크·관심 역할 4군 | 통과 |
| └ 사례 3개: 제목·역할·전/후 결과·상세 링크가 홈·프로필에 존재 | 통과 |
| └ 사례 상세 6페이지: 문제·기여·기술·한계·측정 조건·상태·근거 링크, 사례 3의 테스트 수치 | 통과 |
| └ title·description·canonical·hreflang·JSON-LD 파싱·JSON-LD 이름/직함이 본문에 보임 | 통과 |
| └ 내부 링크 깨짐 없음, sitemap 10개 URL이 실제 파일·canonical과 일치, sitemap에 noindex 페이지 없음 | 통과 |
| └ 기존 noindex 3곳 유지 | 통과 |
| 헤드리스 Edge 렌더(홈 `file://`): JS 실행 후 사례 카드 3장·프로필·탭 사례·데모·측정 기록 카드 표시, `lang="ko"` | 통과 |
| 헤드리스 Edge 스크린샷: 사례 3 상세(데스크톱 폭) | 육안 확인, 겹침·잘림 없음 |
| 모바일 폭(390px) | **부분 검증.** 헤드리스 Edge가 최소 창 너비 때문에 390px를 그대로 재현하지 못해 우측이 잘려 보였고, 실제 넘침인지 구분하지 못했다. 넘침 방지 CSS(`minmax(0,1fr)`, `overflow-wrap`)를 넣었지만 실기기·DevTools 확인은 미실시 |
| KO/EN/ZH 전환, 다크/라이트 토글, 키보드 조작, 데모 3종 조작 | **미검증**(코드 경로는 기존 그대로, 정적 페이지 토글은 새 코드) |
| 라이브 사이트·배포·캐시 | **미검증**(배포하지 않음) |
| Search Console, 색인, 실제 리크루터 제품의 후보 검색, AI 검색 도구에서의 URL 이해 점검(ACCEPTANCE §8 표) | **미검증**(접근하지 않음) |

ACCEPTANCE §8의 "후보자 정보 추출 점검" 중 `초기 HTML`·`상세 URL` 열은 `verify.mjs`로 기계 확인했고, 별도 에이전트에 URL을 주고 추출시키는 점검은 하지 않았다.

## 5. 사실 확인이 필요한 항목

1. **총 경력 `4년 4개월`**: 사이트 `timeline`은 2022.05부터 현재(2026.12) 사이 끊김 없이 이어져 약 4년 7개월로 계산된다. 기존 값이라 바꾸지 않았다. 어느 시점 기준인지 확인 후 고정값 대신 계산식으로 바꿀지 결정이 필요하다.
2. **올투원 항목**: 사이트는 `2024.06–2024.11 · 프리랜서`로 표기. 정규 재직과 부업 기간이 따로 있다면 표기가 달라져야 한다.
3. **사례별 도구·구현 범위**: 사례 1·2의 구현 도구와 사례 3에서 Claude API·Kiro Crew·Python 등 어디에 무엇을 썼는지. 지금은 "적지 않았다"고만 쓰고 매핑하지 않았다. 공개해도 되는 범위를 알려주시면 `caseDetails.tech`와 `skills`에 추가한다.
4. **`1시간 → 3~5분`**: 측정 방식(시간 기록인지 체감인지)과 기간·건수.
5. **사례 1의 본인 기여 범위**: 역할이 "설계·구축·팀 적용"으로만 표기되어 있고 단독인지 공동인지 적혀 있지 않다. 사례 3만 "단독"으로 표기.
6. **관심 역할 문구 4개와 근거 문장**(특히 "딜 조건·권리 판단 기준 12개를 직접 정리"): 기존 `domain`·`cases` 문구를 풀어 쓴 것이므로 본인 사실과 맞는지 확인 필요.
7. **영문 문구**: 영어 번역은 새로 작성했다. 표현 확인 필요.
8. `geo-demo/`는 noindex가 없다. 공개 의도인지 확인 필요(이번에는 변경하지 않음).

## 6. 후속 작업 (외부 작업은 수행하지 않음)

- 배포: 저장소 배포 정책(`main` 루트 GitHub Pages)에 따라 PR 검토 후 병합해야 반영된다. 병합 전에는 라이브에 반영되지 않았다. 배포 후 라이브 URL의 해시·응답을 대조하고, CSS/JS 캐시용 `?v=` 값이 올라갔는지 확인.
- 배포 후: `https://chaeeunyun.dev/robots.txt`·`sitemap.xml` 응답 확인(Cloudflare 설정 영향 확인), Search Console에 sitemap 제출, 색인 확인.
- LinkedIn·GitHub 프로필·이력서와 직함·기간·사례 설명의 일치 점검 및 수정안 작성(외부 계정은 수정하지 않았다).
- 텍스트 선택이 가능한 이력서 PDF를 제공하려면 `data.js`를 원본으로 생성.
- 사례 상세에 화면·흐름도·평가 결과 이미지를 추가하되 본문 텍스트를 유지(공개 가능한 자료를 받은 뒤).
- ZH 정적 URL, `llms.txt`는 필요가 확인되면 추가.
- 실제 모바일·키보드·언어 전환 수동 점검.
