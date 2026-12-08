# 검증 결과

확인 대상: https://upfall-clinic-finder.vercel.app (프로덕션). 재현 명령은 각 항목에 적었다.

- 2026-12-08 20:33 첫 배포 후 1~5절 검증
- 2026-12-08 21:00 Vercel 계정 이전(저장소·커밋 작성자와 같은 계정으로) 후 재배포 → 2절 상태 코드 재확인, 7절 롤백 훈련
- 2026-12-08 21:07 6절 점검에서 찾은 모바일 문제 수정·배포 후 E2E 27개(화면 20 + GEO 7) 통과
- 2026-12-08 21:26 디자인 개편(AI_WORKFLOW "검토 후 수정한 사례 1") 배포 후 E2E 27개 통과, 390px 결과 표시 재측정(검색 전 y=856 → 검색 후 y=16, 포커스 = 결과 제목). 6절의 y=847은 개편 전 화면 측정값

## 1. 자동 테스트

| 묶음 | 명령 | 결과 |
|---|---|---|
| 단위·API (S1~S6, 데이터 일치) | `pnpm test` | 63개 통과 |
| 화면 E2E (390px·1440px) | `E2E_BASE_URL=https://upfall-clinic-finder.vercel.app pnpm exec playwright test e2e/screens.spec.ts` | 20개 통과 |
| GEO HTML 수집 | `E2E_BASE_URL=… pnpm exec playwright test e2e/geo.spec.ts` | 7개 통과 |

공통 사례 대응:

| 사례 | 내용 | 자동화 위치 |
|---|---|---|
| S1 | 강남 3km → C01, C02, C07, C06, C03 (거리 ±0.05km) | `tests/cases.test.ts` (cases.json을 그대로 읽음), E2E 화면 순서 |
| S2 | 강남 3km 내과 토요일 → C01, C03 | `tests/cases.test.ts` |
| S3 | 서울역 1km 피부과 → 없음 | `tests/cases.test.ts`, E2E "결과 없음" 화면 |
| S4 | 홍대 3km 치과 → C10 (1.1408km) | `tests/cases.test.ts` |
| S5 | latitude=91, radiusKm=-1 등 → 400, 스택·비밀값 미노출 | `tests/cases.test.ts` (5가지 입력, 응답 본문에 스택 흔적 없는지 검사) |
| S6 | 없는 지점 → 상세 API·페이지 404 | `tests/cases.test.ts`(API), E2E(페이지) |
| S7 | 위치 권한 거절 → 기준 위치로 검색 | E2E 자동화 + 아래 수동 기록 |
| S8 | 검색 API 실패 → 오류 안내·다시 시도 | E2E(요청을 500으로 가로챔) 자동화 + 아래 수동 기록 |

## 2. 배포본 HTTP 확인 (curl, JavaScript 미실행)

| 요청 | 기대 | 결과 |
|---|---|---|
| `/` | 200 | 200 |
| `/clinics/c01`, `/clinics/c08` | 200 | 200 |
| `/clinics/c99` | 404 | 404 |
| `/api/clinics/search?preset=gangnam&radiusKm=3` | 200 | 200 |
| `/api/clinics/search?latitude=91&longitude=127&radiusKm=3` | 400 | 400 |
| `/api/clinics/search?preset=gangnam&radiusKm=-1` | 400 | 400 |
| `/api/clinics/c99` | 404 | 404 |
| `/sitemap.xml` | 200, URL 11개 | 200, 11개(https://upfall-clinic-finder.vercel.app/…) |
| `/robots.txt` | 200, sitemap 위치 | 200, `Sitemap: https://upfall-clinic-finder.vercel.app/sitemap.xml` |
| `/clinics/c01` 헤더·메타 | noindex | `X-Robots-Tag: noindex`, `<meta name="robots" content="noindex, follow">` |

## 3. 스키마 검증 (Schema Markup Validator)

https://validator.schema.org 에 상세 URL 10개를 제출(2026-12-08 20:35, 계정 이전 전 배포본. 이후 앱 코드 변경 없음). 10개 모두 `MedicalClinic` 객체 1개, **오류 0 · 경고 0**. 계정 이전 뒤 재제출은 검증기 요청 제한으로 하지 못했고, 같은 JSON-LD가 나오는지는 E2E(`e2e/geo.spec.ts`)로 재확인했다.

## 4. GEO 공통 질문 5개

"초기 HTML"은 `curl`로 받은 응답에 기준 답 문구가 있는지(`e2e/geo.spec.ts`). "LLM 답"은 아래 5절 방식으로 본문만 준 결과.

| ID | 질문 | 기준 답 | 근거 URL | 초기 HTML | LLM 답 | 판정 |
|---|---|---|---|---|---|---|
| G1 | 강남점은 평일 몇 시부터 몇 시까지 운영하나요? | 09:00-18:00 | https://upfall-clinic-finder.vercel.app/clinics/c01 | 있음 | 강남점의 평일(월–금) 운영시간은 09:00-18:00입니다. | 정답 |
| G2 | 역삼점은 토요일에도 운영하나요? | 토요일 운영하지 않음 | https://upfall-clinic-finder.vercel.app/clinics/c02 | 있음 | 아니요. 본문에 따르면 역삼점은 토요일을 휴무로 운영하지 않습니다. | 정답 |
| G3 | 선릉점에서 주차할 수 있나요? | 주차 가능 | https://upfall-clinic-finder.vercel.app/clinics/c03 | 있음 | 네, 본문에 따르면 선릉점은 주차가 가능합니다. | 정답 |
| G4 | 삼성점의 진료과는 무엇인가요? | 치과 | https://upfall-clinic-finder.vercel.app/clinics/c04 | 있음 | 치과입니다. | 정답 |
| G5 | 서울역점은 어느 지역에 있나요? | 서울특별시 중구, 과제용 가상 주소 | https://upfall-clinic-finder.vercel.app/clinics/c08 | 있음 | 서울특별시 중구에 있습니다. 주소는 "서울특별시 중구 서울역 가상지점 C08 (실제 주소 아님)"으로 표기되어 있습니다. | 정답(구와 "가상지점" 주소를 함께 답함) |

## 5. LLM 본문 확인 방법

- 모델: `claude-haiku-5-5` (Claude Code CLI 비대화 모드)
- 실행: `claude -p --model haiku --restricted --tools "" --strict-mcp-config --no-session-persistence --system-prompt "<아래>"` — 도구 0개(웹 접근 불가), 질문마다 새 세션
- 시스템 프롬프트: "너는 주어진 웹페이지 본문만 근거로 답한다. 본문에 없는 내용은 추측하지 말고 \"본문에 없음\"이라고 답한다. 한두 문장으로 답한다."
- 입력: 배포본 상세 페이지 HTML의 `<main>` 텍스트만(JSON-LD·메타·머리말·꼬리말 제외, 약 700자) + 질문
- 실행 시각: 2026-12-08 23:07 KST (목록·주변 지점 정리와 "진료과" 칸 추가 뒤 다시 실행. 첫 실행은 2026-12-08 20:36, 매번 5문항 정답)
- 원문 기록: [docs/llm-check/](llm-check/) (질문별 입력 전문 `G*_prompt.txt`, 응답 `records.json`)
- 한계: 본문 기반 답변 확인이며 검색엔진 색인·실제 AI 검색 노출 검증이 아니다

## 6. 화면 점검 기록 (S7·S8·화면 상태)

사람이 직접 조작하는 수동 확인 대신, **AI(Claude Code)가 Playwright로 실제 Chromium을 조작해 배포본을 점검**했다(2026-12-08 21:04~21:07 KST, 390×844·1440×900). 자동 테스트(1절)와 별개로 탐색식으로 돌렸고, 결과는 아래와 같다.

| 항목 | 방법 | 결과 |
|---|---|---|
| S7 위치 권한 거절 | 위치 권한 없는 상태에서 "현재 위치" 선택 → 검색 | "위치 권한이 거절되어 현재 위치를 쓸 수 없습니다. 기준 위치를 골라 다시 검색해 주세요." 표시, 포커스가 "강남 기준점"으로 이동 → 방향키로 홍대 선택 → Enter → "홍대 기준점 기준 2곳, 가까운 순" |
| S8 검색 API 실패 | 페이지를 연 뒤 브라우저를 오프라인으로 전환 → 검색 | "네트워크 오류로 검색 결과를 불러오지 못했습니다." + "다시 시도" 버튼 → 온라인 복귀 후 다시 시도 → 5곳 표시 |
| 로딩 상태 | 검색 응답을 2초 지연 | 버튼 "검색 중…"(비활성) + 제목 "가까운 지점을 찾는 중입니다…" + 자리표시 카드 |
| 390px / 1440px | 메인·상세 가로 넘침 측정 | 넘침 0px(양쪽 모두). 390px은 한 단, 1440px은 조건 왼쪽·결과 오른쪽 |
| 키보드 | Tab 순서 측정 | 본문 바로가기 → 로고 → 지점 찾기 → 기준 위치 → 반경 → 진료과 → 토요일 → 검색 버튼 → 결과 링크. 방향키로 라디오 선택, Enter로 검색 |
| JS 끈 상세 | JavaScript 비활성 브라우저로 `/clinics/c08` | 주소·운영시간(08:30-17:30)·FAQ 모두 표시 |

### 점검에서 발견해 고친 것

- **문제**: 390px 화면에서 결과 제목이 첫 화면 바로 아래(y=847, 화면 높이 844)에 있다. "가까운 지점 검색"을 눌러도 화면에 보이는 변화가 버튼 글자뿐이라 결과가 나왔는지 알 수 없었다.
- **수정**: 검색이 끝나면(결과·결과 없음·오류) 결과 제목으로 포커스를 옮기고, 화면 밖이면 그 위치로 스크롤한다(`src/components/ClinicSearch.tsx`). 스크린리더도 결과 제목을 바로 읽는다.
- **확인**: 수정 후 같은 조작에서 결과 제목 y=16, 포커스 = 결과 제목. 이를 막는 E2E를 추가했다(`e2e/screens.spec.ts` "검색 후 결과 제목이 화면 안에 보이고 포커스를 받는다", 390·1440 통과). 화면: [mobile-390-08-after-search.png](screenshots/mobile-390-08-after-search.png)

자동 테스트 스크린숏: [docs/screenshots/](screenshots/) (뷰포트별 7장면 + 검색 후 모바일 화면)

## 7. 배포·복구(롤백) 훈련 — 2026-12-08 21:00 KST

같은 코드로 배포 A·B를 만든 뒤 A로 롤백했다가 B로 복구했다. 명령은 README "배포·운영" 표와 같다.

| 시각 | 동작 | 프로덕션 도메인이 가리킨 배포 | 확인 |
|---|---|---|---|
| 21:00:32 | 시작 | B (`…-i5a8lz8wa-wishty`) | |
| 21:00:39 | `npx vercel rollback <A URL> --yes` (2초) | A (`…-63hxilquo-wishty`) | `/clinics/c01` 200, `/clinics/c99` 404 |
| 21:00:47 | `npx vercel promote <B URL> --yes` (2초) | B | `/clinics/c01` 200 |

- 확인 방법: `npx vercel inspect https://upfall-clinic-finder.vercel.app`로 도메인이 가리키는 배포 URL을 읽음
- 주의: 롤백하면 이후 프로덕션 배포가 도메인에 자동 연결되지 않으므로, 문제를 고친 뒤 `vercel promote`로 되돌려야 한다
