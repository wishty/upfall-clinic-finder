# 업폴 데모클리닉 지점 검색 (가상) — Upfall 채용 과제

> **과제용 가상 의료기관입니다.** 기관·주소·운영정보는 모두 가상이며 실제 진료 안내가 아닙니다. 모든 페이지는 `noindex`입니다.

- 접속 URL: https://upfall-clinic-finder.vercel.app
- 저장소: https://github.com/wishty/upfall-clinic-finder
- 검증 결과: [docs/VERIFICATION.md](docs/VERIFICATION.md) · AI 활용 기록: [AI_WORKFLOW.md](AI_WORKFLOW.md)

현재 위치나 기준 위치 3곳(강남·서울역·홍대)에서 반경(1·3·5·10km)·진료과·토요일 운영 조건으로 가까운 지점을 찾고, 지점별 고정 URL 상세 페이지에서 주소·진료과·운영시간·주차·FAQ를 보여 줍니다. 상세 정보는 JavaScript 없이 초기 HTML에 들어 있고, 같은 내용을 `MedicalClinic` JSON-LD로도 제공합니다.

## 실행

요구: Node.js 26 LTS(`.nvmrc`), pnpm 12

```bash
pnpm install
pnpm dev                 # http://localhost:3000
pnpm verify              # 커밋 전 검사 한 번에: 서식(Biome) · 한 줄 100칸 · 린트 · 타입 · 단위 테스트
pnpm format              # 서식 맞추기(한 줄 100자, 작은따옴표)
pnpm test                # 단위·API 테스트(S1~S6, 데이터 일치 검사) 63개
pnpm exec playwright test                                         # E2E 27개(화면 20: 390px·1440px, GEO 7), 로컬 빌드 후 실행
E2E_BASE_URL=https://upfall-clinic-finder.vercel.app pnpm exec playwright test   # 배포본 대상
pnpm build && pnpm start # 프로덕션 모드
```

작업 규칙(사람·AI 공통)은 [AGENTS.md](AGENTS.md)에 있다. Claude Code로 작업하면 끝낼 때 `pnpm verify`가 Stop 훅으로 자동 실행된다(`.claude/settings.json`).

환경변수는 [.env.example](.env.example) 참고. 비밀값은 없습니다(DB·외부 API 미사용).

| 변수 | 기본값 | 설명 |
|---|---|---|
| `SITE_URL` | Vercel 프로덕션 도메인, 로컬은 `http://localhost:3000` | canonical·sitemap·robots·JSON-LD 절대 URL |
| `ALLOW_INDEXING` | `false` | `true`일 때만 색인 허용(메타 robots·X-Robots-Tag 해제) |

## 아키텍처

```
data/clinics.json  ← 유일한 원본(제공 데이터 그대로)
      │
      ▼
src/lib/clinics.ts   데이터 로드·타입
src/lib/geo.ts       Haversine 거리(지구 반경 6,371km)
src/lib/search.ts    입력 검증(zod) · 필터(AND) · 정렬
src/lib/format.ts    운영시간·주차·설명문 표기(화면·JSON-LD·메타가 공유)
src/lib/jsonld.ts    MedicalClinic JSON-LD
      │
      ├─► /api/clinics/search      검색 API (요청마다 서버 실행)
      ├─► /api/clinics/{slug}      상세 API
      ├─► /                        검색 화면 (정적 HTML + 클라이언트 검색)
      ├─► /clinics/{slug}          지점 상세 (빌드 때 정적 생성 10개, 그 외 404)
      └─► /sitemap.xml, /robots.txt
```

- 스택: Next.js 16.5(App Router) · React 19.3 · TypeScript 7 · Tailwind CSS 4 · zod 4 · Vitest 5 · Playwright 1.65
- 배포: Vercel(관리형, HTTPS, 리전 icn1, Node.js 26.x 런타임)

### 주요 설계 선택

| 선택 | 이유 |
|---|---|
| DB 없이 JSON 원본 하나 | 쓰기 기능이 없고 10건. API·상세 HTML·JSON-LD가 같은 파일·같은 함수에서 나오므로 서로 어긋날 수 없다. 정보 변경은 "JSON 수정 → 테스트 → 재배포" 한 경로 |
| 상세 페이지 SSG | 데이터가 빌드 때 고정. 초기 HTML에 모든 정보가 있어 JS 실행 없이 읽힌다 |
| 검색은 서버 API | 거리 계산·필터·입력 검증은 서버에서. 화면은 API 결과만 표시 |
| Cache Components 끔 | Next.js 16 기본값으로 켜 두면 없는 지점 URL이 껍데기를 먼저 보내 **HTTP 200**으로 나간다(공식 문서 명시). `dynamicParams = false`로 빌드한 10개 외에는 404 |
| robots.txt는 허용 + 페이지 noindex | robots.txt로 막으면 수집기가 페이지의 noindex를 읽지 못한다. 메타 robots와 `X-Robots-Tag` 헤더 두 곳에서 noindex |
| FAQ 문장은 제공 원문 그대로 + 일치 검사 | 운영시간·주차가 필드와 FAQ 문장에 중복돼 있다. 한쪽만 바뀌면 테스트가 실패해 알려 준다(`tests/data-consistency.test.ts`) |

## 기능

- 기준 위치: 현재 위치(브라우저 위치 권한) 또는 기준 위치 3곳. 위치 권한 거절·미지원 시 안내하고 기준 위치 선택으로 포커스를 옮긴다
- 조건: 반경 1·3·5·10km, 진료과(전체·내과·치과·피부과), 토요일 운영만 — AND 결합
- 정렬: 반올림 전 거리 오름차순, 같으면 지점 ID 오름차순. 반경 경계는 포함(≤)
- 상태: 검색 전(전체 10곳), 위치 확인 중, 로딩, 결과, 결과 없음, 오류(다시 시도), 입력 오류
- 거리 개략도: 좌표로 직접 그린 SVG. 검색하면 기준점·반경 원·결과 순위가 찍히고, 목록에 마우스나 포커스를 두면 해당 지점이 강조된다(외부 지도 API 미사용)
- 상세: 평일·토요일·주차 요약, 운영시간 표, FAQ 3개, 주소·좌표(계산용)·주변 개략도, 거리순 다른 지점 9곳 링크, 정보 기준일·출처
- 시각 언어: 병원 안내판에서 가져온 색(남색 글자, 안내 파랑, 토요일은 표지판 노랑), 진료과별 고정색(내과·치과·피부과)을 목록 번호·지도 점·상세 띠에 같이 씀
- 접근성: 모든 입력에 라벨, 라디오 그룹은 fieldset/legend, 키보드만으로 검색 가능, 결과 수는 aria-live로 알림, 본문 바로가기 링크
- 반응형: 390px(한 단) / 1440px(검색 조건 왼쪽 고정 + 결과 오른쪽)

## API 명세

### `GET /api/clinics/search`

| 파라미터 | 필수 | 값 | 설명 |
|---|---|---|---|
| `preset` | 위치 중 하나 | `gangnam` \| `seoul-station` \| `hongdae` | 기준 위치. 좌표와 함께 보내면 400 |
| `latitude`, `longitude` | 위치 중 하나 | -90~90, -180~180 | 현재 위치. 둘 다 보내야 함 |
| `radiusKm` | 필수 | `1` \| `3` \| `5` \| `10` | 반경(km) |
| `specialty` | 선택 | `내과` \| `치과` \| `피부과` | 없으면 전체 |
| `saturdayOnly` | 선택 | `true` \| `false` | 기본 `false` |

예제 요청:

```bash
curl "https://upfall-clinic-finder.vercel.app/api/clinics/search?preset=gangnam&radiusKm=3&specialty=%EB%82%B4%EA%B3%BC&saturdayOnly=true"
curl "https://upfall-clinic-finder.vercel.app/api/clinics/search?latitude=37.5563&longitude=126.9237&radiusKm=3&specialty=%EC%B9%98%EA%B3%BC"
```

응답(200, 위 첫 요청 = 공통 사례 S2):

```json
{
  "query": {
    "origin": {
      "type": "preset",
      "presetId": "gangnam",
      "label": "강남 기준점",
      "latitude": 37.4979,
      "longitude": 127.0276
    },
    "radiusKm": 3,
    "specialty": "내과",
    "saturdayOnly": true
  },
  "count": 2,
  "results": [
    {
      "id": "C01",
      "slug": "c01",
      "name": "업폴 데모클리닉 강남점 (가상)",
      "specialty": "내과",
      "specialties": [
        "내과"
      ],
      "address": "서울특별시 강남구 강남 가상지점 C01 (실제 주소 아님)",
      "district": "강남구",
      "distanceKm": 0,
      "weekdayHours": "09:00-18:00",
      "saturdayOpen": true,
      "saturdayHours": "09:00-13:00",
      "parking": true,
      "url": "/clinics/c01"
    },
    {
      "id": "C03",
      "slug": "c03",
      "name": "업폴 데모클리닉 선릉점 (가상)",
      "specialty": "내과",
      "specialties": [
        "내과"
      ],
      "address": "서울특별시 강남구 선릉 가상지점 C03 (실제 주소 아님)",
      "district": "강남구",
      "distanceKm": 2.0254,
      "weekdayHours": "09:00-18:00",
      "saturdayOpen": true,
      "saturdayHours": "09:00-14:00",
      "parking": true,
      "url": "/clinics/c03"
    }
  ]
}
```

- `distanceKm`: 소수 4자리(정렬은 반올림 전 값). 화면은 1km 미만 m, 이상 km 소수 2자리
- `specialty`는 대표 진료과, `specialties`는 그 지점의 모든 진료과. 원본 데이터의 `specialty`는 문자열 하나 또는 배열을 받는다(지점에 진료과를 추가하는 경우 대비). `specialty` 검색 조건은 "포함"으로 판정한다
- 오류(400): `{"error":{"code":"INVALID_QUERY","message":"검색 조건이 올바르지 않습니다.","issues":[{"field":"latitude","message":"위도는 -90~90 사이여야 합니다."}]}}`
- 오류(500): `{"error":{"code":"INTERNAL","message":"일시적인 오류가 발생했습니다. …"}}` — 스택·환경변수는 응답에 넣지 않고 서버 로그에만 남김

### `GET /api/clinics/{slug}`

`slug`는 `c01`~`c10`. 원본 지점 데이터 + `url`을 반환. 없으면 404 `{"error":{"code":"NOT_FOUND",…}}`

## GEO 적용

| 항목 | 적용 |
|---|---|
| 초기 HTML | 상세 10개를 SSG로 생성. `curl`만으로 주소·운영시간·진료과·주차·FAQ 확인 가능 |
| 메타 | 페이지마다 고유 `title`·`description`(데이터에서 생성)·`canonical` |
| 내부 링크 | 메인 → 상세 10개, 상세 → 다른 지점 9개·메인(경로 표시) |
| 발견 경로 | `/sitemap.xml`(메인 + 상세 10개, lastmod = updatedAt), `/robots.txt`(수집 허용 + sitemap 위치) |
| JSON-LD | `MedicalClinic`: name·url·address·geo·medicalSpecialty·openingHoursSpecification·amenityFeature(주차). 화면 표기와 같은 함수에서 생성하고 테스트로 원본과 대조 |
| noindex | 메타 `robots: noindex, follow` + 응답 헤더 `X-Robots-Tag: noindex` (의도된 설정) |

### 운영 전환 방법

1. 가상 데이터를 검증된 실제 정보(주소·좌표·운영시간·주차·FAQ)로 교체하고 `source`·`updatedAt`을 갱신
2. "(가상)" 표기와 상단 안내 문구 제거
3. Vercel 환경변수 `ALLOW_INDEXING=true`, 커스텀 도메인이면 `SITE_URL` 설정 후 재배포
4. Google Search Console 등에 sitemap 제출, 리치 결과 테스트로 JSON-LD 재검증

## 배포·운영 (Vercel CLI)

프로젝트는 Vercel CLI로 연결돼 있다(`vercel link`). 배포 설정은 [vercel.json](vercel.json)(프레임워크·설치/빌드 명령·리전 icn1 서울)과 `package.json`의 `engines.node = 26.x`(Node.js 26 런타임).

| 작업 | 명령 |
|---|---|
| 최초 배포 | `npx vercel link --yes --project upfall-clinic-finder` → `npx vercel deploy --prod` |
| 재배포 | `main`에 push하면 자동 프로덕션 배포(Vercel Git 연동). 수동: `npx vercel deploy --prod` |
| 배포 목록 | `npx vercel ls upfall-clinic-finder` |
| 로그 확인 | `npx vercel logs --since 1h` (런타임 로그, API의 `console.error` 포함) · `npx vercel logs requests --since 1h` |
| 롤백 | `npx vercel ls`로 이전 배포 URL 확인 → `npx vercel rollback <이전배포URL>` → 고친 뒤 `npx vercel promote <새배포URL>` (훈련 기록: [VERIFICATION 7절](docs/VERIFICATION.md)) |
| 환경변수 | `npx vercel env add ALLOW_INDEXING production` · `npx vercel env ls` |

배포 후 확인: `curl -I https://upfall-clinic-finder.vercel.app/clinics/c99`(404), `curl -s …/clinics/c01 | grep 가상지점`, `E2E_BASE_URL=… pnpm exec playwright test`

## 정보 변경 절차

운영시간·주차는 데이터에 **두 번** 있다(필드와 FAQ 문장). 예: "역삼점 토요일 10:00-14:00 운영 시작"

1. `data/clinics.json`에서 `openingHours.saturday`, 같은 내용을 말하는 FAQ 답변, `updatedAt`을 함께 수정
2. `pnpm test` — FAQ를 빠뜨리면 `C02 토요일 FAQ를 10:00-14:00 운영으로 고치세요`로 실패. `cases.json` 기대값(S1~S4)이 바뀌는 변경이면 실패 원인이 데이터 오류인지, 기대값을 갱신해야 하는 정상 변경인지 먼저 판단
3. 커밋·push → 자동 배포(정적 페이지라 재배포가 곧 반영). 진행은 `npx vercel ls`로 확인
4. 배포본 확인: 상세 HTML·JSON-LD(`curl`), 검색 API(토요일 조건), `pnpm exec playwright test`

## 미완료·한계

- 선택 항목 중 영문 페이지·검색 조건 URL 공유는 구현하지 않음. 지도는 실제 지도 대신 좌표 기반 거리 개략도로 대체
- 화면 상태 중 "위치 확인 중"은 자동 테스트에서 지나가는 순간이라 스크린숏이 없음
- 실제 검색 순위·AI 인용 여부는 확인 대상이 아님(과제 기준)

## 투입 시간

실제 작업 시간(2026-12-08, 벽시계 기준). 구현·테스트·문서 작성은 AI 에이전트가 수행했고, 사람은 범위·설계 결정, 검토, 계정·배포 승인을 맡았다. 자세한 분담은 [AI_WORKFLOW.md](AI_WORKFLOW.md).

| 시간 | 내용 |
|---|---|
| 19:58–20:26 (28분) | 요구사항 분석, 스택 결정, 거리·필터·검증·API, S1~S6 테스트, 화면·상세 SSG·GEO, E2E, FAQ 일치 검사·변경 리허설 |
| 20:26–21:02 (36분) | GitHub·Vercel 배포, README·검증 문서, 스키마 검증, LLM 본문 확인, 배포 계정 정리, 롤백 훈련 |
| 21:02–21:13 | 배포본 화면 점검, 모바일 결과 표시 수정, AI 활용 기록 |
| 21:13–21:26 | 디자인 반려 → 개편(거리 개략도·안내판 색 체계·목록 위계), 재검증 |
| 21:26–21:31 | 기준점과 지점 구분(안내 문구·출발점 라벨) |
| 21:52–21:56 | AI·사람 공통 작업 지침(AGENTS.md), Claude Code 변경 리허설, GEO 검사 기준 문구를 데이터에서 생성 |
| 22:20–22:29 | 코드 규칙 정리: Biome 서식, `pnpm verify`, Claude Code Stop 훅, 한 줄 100칸 검사 |
| 22:55–23:19 | 화면 검토 반영: 반복되는 병원명 정리, 진료과 태그·범례, 지도 링크·지점명·목록 강조 연동, 지점별 진료과 여러 개 지원 |
| **합계** | **약 2시간 10분** |
