# 검증 결과

확인 대상: https://upfall-clinic-finder.vercel.app (프로덕션). 재현 명령은 각 항목에 적었다.

- 2026-12-08 20:33 첫 배포 후 1~5절 검증
- 2026-12-08 21:00 Vercel 계정 이전(저장소·커밋 작성자와 같은 계정으로) 후 재배포 → 2절 상태 코드와 E2E 25개(화면 18 + GEO 7) 재확인, 7절 롤백 훈련

## 1. 자동 테스트

| 묶음 | 명령 | 결과 |
|---|---|---|
| 단위·API (S1~S6, 데이터 일치) | `pnpm test` | 63개 통과 |
| 화면 E2E (390px·1440px) | `E2E_BASE_URL=https://upfall-clinic-finder.vercel.app pnpm exec playwright test e2e/screens.spec.ts` | 18개 통과 |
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
| G1 | 강남점은 평일 몇 시부터 몇 시까지 운영하나요? | 09:00-18:00 | https://upfall-clinic-finder.vercel.app/clinics/c01 | 있음 | 평일(월–금) 운영시간은 09:00–18:00입니다. | 정답 |
| G2 | 역삼점은 토요일에도 운영하나요? | 토요일 운영하지 않음 | https://upfall-clinic-finder.vercel.app/clinics/c02 | 있음 | 아니요. 본문에 따르면 토요일은 휴무로, 운영하지 않습니다. | 정답 |
| G3 | 선릉점에서 주차할 수 있나요? | 주차 가능 | https://upfall-clinic-finder.vercel.app/clinics/c03 | 있음 | 네, 주차가 가능합니다. | 정답 |
| G4 | 삼성점의 진료과는 무엇인가요? | 치과 | https://upfall-clinic-finder.vercel.app/clinics/c04 | 있음 | 삼성점의 진료과는 치과입니다. | 정답 |
| G5 | 서울역점은 어느 지역에 있나요? | 서울특별시 중구, 과제용 가상 주소 | https://upfall-clinic-finder.vercel.app/clinics/c08 | 있음 | 서울특별시 중구 서울역 일대에 있다고 본문에 나와 있습니다. 다만 주소는 "서울역 가상지점 C08(실제 주소 아님)"으로 표기되어 있습니다. | 정답(가상 주소임을 함께 답함. "서울역 일대"는 주소 표기에서 나온 표현) |

## 5. LLM 본문 확인 방법

- 모델: `claude-haiku-5-5` (Claude Code CLI 비대화 모드)
- 실행: `claude -p --model haiku --restricted --tools "" --strict-mcp-config --no-session-persistence --system-prompt "<아래>"` — 도구 0개(웹 접근 불가), 질문마다 새 세션
- 시스템 프롬프트: "너는 주어진 웹페이지 본문만 근거로 답한다. 본문에 없는 내용은 추측하지 말고 \"본문에 없음\"이라고 답한다. 한두 문장으로 답한다."
- 입력: 배포본 상세 페이지 HTML의 `<main>` 텍스트만(JSON-LD·메타·머리말·꼬리말 제외, 약 700자) + 질문
- 실행 시각: 2026-12-08 20:37 KST
- 원문 기록: [docs/llm-check/](llm-check/) (질문별 입력 전문 `G*_prompt.txt`, 응답 `records.json`)
- 한계: 본문 기반 답변 확인이며 검색엔진 색인·실제 AI 검색 노출 검증이 아니다

## 6. 수동 확인 기록 (S7·S8·화면 상태)

| 항목 | 방법 | 결과 | 확인자·일시 |
|---|---|---|---|
| S7 위치 권한 거절 | 크롬에서 사이트 위치 권한 "차단" → "현재 위치" 선택 후 검색 → 안내 확인 → 기준 위치 선택 후 검색 | (작성 예정) | |
| S8 검색 API 실패 | 개발자 도구 Network → 요청 차단(`/api/clinics/search`) 또는 Offline → 검색 → 오류 안내·"다시 시도" → 차단 해제 후 다시 시도 | (작성 예정) | |
| 390px 화면 | 개발자 도구 기기 모드 390×844 | (작성 예정) | |
| 1440px 화면 | 창 너비 1440 | (작성 예정) | |
| 키보드 조작 | Tab·방향키·Space·Enter만으로 조건 선택·검색·상세 이동 | (작성 예정) | |

자동 테스트 스크린숏: [docs/screenshots/](screenshots/) (뷰포트별 7장면)

## 7. 배포·복구(롤백) 훈련 — 2026-12-08 21:00 KST

같은 코드로 배포 A·B를 만든 뒤 A로 롤백했다가 B로 복구했다. 명령은 README "배포·운영" 표와 같다.

| 시각 | 동작 | 프로덕션 도메인이 가리킨 배포 | 확인 |
|---|---|---|---|
| 21:00:32 | 시작 | B (`…-i5a8lz8wa-wishty`) | |
| 21:00:39 | `npx vercel rollback <A URL> --yes` (2초) | A (`…-63hxilquo-wishty`) | `/clinics/c01` 200, `/clinics/c99` 404 |
| 21:00:47 | `npx vercel promote <B URL> --yes` (2초) | B | `/clinics/c01` 200 |

- 확인 방법: `npx vercel inspect https://upfall-clinic-finder.vercel.app`로 도메인이 가리키는 배포 URL을 읽음
- 주의: 롤백하면 이후 프로덕션 배포가 도메인에 자동 연결되지 않으므로, 문제를 고친 뒤 `vercel promote`로 되돌려야 한다
