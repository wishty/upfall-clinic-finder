<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# upfall-clinic-finder — 작업 규칙 (사람·AI 공통)

과제용 가상 의료기관 지점 검색 사이트. 이 파일은 **어디를 읽어야 하는지**와 **꼭 지킬 것**만 적는다. 내용의 정본은 아래 문서다.

## 먼저 읽을 것

| 무엇을 하나 | 정본 |
|---|---|
| 실행 · 배포 · 롤백 · API 명세 · 설계 선택 | `README.md` |
| 검증 결과와 재현 명령 | `docs/VERIFICATION.md` |
| AI 활용 기록 | `AI_WORKFLOW.md` |
| 지점 정보 바꾸기 | 아래 "지점 정보 변경 절차" |
| 거리 · 필터 · 정렬 · 표기 · JSON-LD | `src/lib` (화면과 API는 여기 함수만 부른다) |

## 꼭 지킬 것

- **`pnpm verify` 통과가 먼저.** 서식(Biome) · 린트(ESLint) · 타입 · 단위 테스트를 한 번에 돌린다. Claude Code는 작업을 끝낼 때 Stop 훅(`.claude/settings.json` → `scripts/verify-hook.sh`)이 저절로 돌리고, 실패하면 고칠 때까지 끝내지 않는다. 화면을 바꿨으면 `pnpm exec playwright test`도 돌린다.
- 서식은 Biome으로 맞춘다(`pnpm format`). 한 줄 100자, 작은따옴표(JSX 포함), 세미콜론, 끝 쉼표(es5). `data/` · `docs/` · 마크다운은 서식 대상이 아니다.
- 한 줄 100칸은 `pnpm line-width`가 따로 검사한다(한글은 2칸). Biome가 쪼개지 못하는 긴 클래스는 `cn()`(`src/lib/cn.ts`)으로 역할별 줄을 나누고, 긴 문장은 배열 `join`이나 상수로 나눈다.
- boolean 이름은 is · has · can · should · did로 시작한다. 단, API 응답 필드와 원본 데이터의 키는 바꾸지 않는다.
- 계산과 표기는 `src/lib`에만 둔다. 화면 · API · JSON-LD에서 같은 값을 따로 계산하지 않는다.
- 비밀값(.env · 키 · 토큰)은 문서 · 로그 · 채팅에 쓰지 않는다. 이 저장소에는 비밀값이 없고, 환경변수는 `.env.example`의 두 개뿐이다.
- 커밋 메시지는 한국어 한 줄 요약에, 필요하면 본문을 붙인다. push는 사용자가 요청할 때만 한다(`main`에 push하면 바로 프로덕션에 배포된다).
- 권한 · 인증 · 배포 차단 같은 보호 장치에 막히면 우회하지 않고 사람에게 알린다.
- `data/clinics.json`과 `data/cases.json`의 키 이름과 구조는 바꾸지 않는다. 새 진료과를 넣으면 `src/lib/specialty.ts`에 색을 추가한다(없으면 회색).

## 지점 정보 변경 절차

원본은 `data/clinics.json` 하나다. 검색 API, 상세 페이지 HTML, JSON-LD, sitemap이 모두 여기서 만들어진다.

**운영시간과 주차는 두 군데에 적혀 있다.** 필드(`openingHours`, `parking`)와 `faq` 답변 문장이다. 한쪽만 고치면 페이지가 스스로 모순된다.

지점 정보를 바꿀 때는 다음 순서를 따른다.

1. 해당 필드를 고친다.
2. 같은 사실을 말하는 FAQ 답변을 같이 고친다. 문장은 기존 형식을 따른다.
   - 평일 시간 → `faq[0]`: "월요일부터 금요일까지 HH:MM-HH:MM입니다."
   - 토요일 → `faq[1]`: "토요일 HH:MM-HH:MM에 운영합니다." / "토요일은 운영하지 않습니다."
   - 주차 → `faq[2]`: "주차가 가능합니다." / "전용 주차 공간이 없습니다."
   - 진료과 추가: `specialty`를 배열로 쓴다(예: `"specialty": ["피부과", "내과"]`). 첫 번째가 대표 진료과(색·제목)다. 검색은 "포함" 조건, JSON-LD는 `medicalSpecialty` 배열이 된다. FAQ는 영향 없다.
   - 진료과마다 운영시간이 다르면 지금 구조(운영시간은 지점 단위)로는 표현할 수 없다. 고치기 전에 사용자에게 먼저 알린다(진료과별 운영시간 구조로 바꾸는 큰 변경이다).
3. 그 지점의 `updatedAt`을 오늘 날짜(Asia/Seoul, YYYY-MM-DD)로 바꾼다. sitemap의 lastmod와 상세 페이지의 "정보 기준일"에 쓰인다.
4. `pnpm test`를 실행한다.
   - `tests/data-consistency.test.ts` 실패: FAQ와 필드가 어긋난 것이다. 메시지대로 고친다.
   - `tests/cases.test.ts`(S1~S4) 실패: 변경 때문에 기대 결과가 바뀐 것일 수 있다. 데이터 실수인지 정상 변경인지 판단해서 **먼저 사용자에게 알린다.** 정상 변경이면 `data/cases.json`의 기대값을 갱신하고, 커밋 메시지에 이유를 남긴다.
5. `pnpm lint && pnpm typecheck` (`typecheck`는 Next.js 라우트 타입을 먼저 생성한다)
   - GEO 공통 질문(`data/cases.json`의 `geoQuestions`)과 관련된 값이 바뀌면 기준 답(`expectedFact`)도 달라진다. 사용자에게 알리고, 정상 변경이면 함께 갱신한다. `e2e/geo.spec.ts`는 기준 문구를 데이터에서 만들기 때문에 따로 고칠 필요가 없다.
6. 커밋한다. 메시지에는 무엇을 왜 바꿨는지 적는다. push는 사용자가 요청할 때만 한다(`main`에 push하면 Vercel이 바로 프로덕션에 배포한다).
7. 배포를 확인한다.
   - `npx vercel ls upfall-clinic-finder`: 최신 배포가 Ready인지 본다.
   - `curl -s https://upfall-clinic-finder.vercel.app/clinics/<slug>`: 바뀐 값과 FAQ 문장이 HTML에 있는지 본다.
   - 바뀐 조건으로 검색 API를 호출한다. 예: `/api/clinics/search?preset=gangnam&radiusKm=3&saturdayOnly=true`
   - `E2E_BASE_URL=https://upfall-clinic-finder.vercel.app pnpm exec playwright test`
