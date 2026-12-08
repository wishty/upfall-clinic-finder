<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- 이 저장소의 작업 지침 (사람·AI 공통) -->

# 지점 정보 변경 절차

원본은 `data/clinics.json` 하나다. 검색 API, 상세 페이지 HTML, JSON-LD, sitemap이 모두 여기서 만들어진다.

**운영시간과 주차는 두 군데에 적혀 있다.** 필드(`openingHours`, `parking`)와 `faq` 답변 문장이다. 한쪽만 고치면 페이지가 스스로 모순된다.

지점 정보를 바꿀 때는 다음 순서를 따른다.

1. 해당 필드를 고친다.
2. 같은 사실을 말하는 FAQ 답변을 같이 고친다. 문장은 기존 형식을 따른다.
   - 평일 시간 → `faq[0]`: "월요일부터 금요일까지 HH:MM-HH:MM입니다."
   - 토요일 → `faq[1]`: "토요일 HH:MM-HH:MM에 운영합니다." / "토요일은 운영하지 않습니다."
   - 주차 → `faq[2]`: "주차가 가능합니다." / "전용 주차 공간이 없습니다."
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

## 지키는 것

- `data/clinics.json`과 `data/cases.json`의 키 이름과 구조는 바꾸지 않는다.
- 새 진료과를 추가하면 `src/lib/specialty.ts`에 색을 넣는다. 없으면 회색으로 표시된다.
- 모든 페이지는 noindex가 기본이다(`ALLOW_INDEXING`). 운영 전환은 README의 "운영 전환 방법"을 따른다.
- 배포 문제는 README의 "배포·운영"을 따른다. 보호 장치(권한·인증)에 막히면 우회하지 말고 사용자에게 알린다.
