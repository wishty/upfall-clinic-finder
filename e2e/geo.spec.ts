import { expect, test } from "@playwright/test";
import cases from "../data/cases.json";
import data from "../data/clinics.json";

// JavaScript 실행 없이(HTTP 응답 그대로) GEO 요소를 확인한다. 뷰포트와 무관해 한 번만 돈다.
test.beforeEach(() => test.skip(test.info().project.name !== "desktop-1440", "HTML 수집 검사는 한 번만"));

// 공통 질문 G1~G5: 기준 답이 근거 페이지의 초기 HTML에 그대로 있는가
const FACT_IN_HTML: Record<string, string> = {
  G1: "09:00-18:00",
  G2: "토요일은 운영하지 않습니다.",
  G3: "주차가 가능합니다.",
  G4: "치과",
  G5: "서울특별시 중구",
};

const slugOf = (clinicId: string) => data.clinics.find((c) => c.id === clinicId)!.slug;

for (const q of cases.geoQuestions) {
  test(`${q.id} ${q.question} → 초기 HTML에 "${FACT_IN_HTML[q.id]}"`, async ({ request }) => {
    const res = await request.get(`/clinics/${slugOf(q.clinicId)}`);
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain(FACT_IN_HTML[q.id]);
  });
}

test("상세 10개: 메타·canonical·noindex·JSON-LD가 초기 HTML에 있고 원본과 같다", async ({ request }) => {
  const titles = new Set<string>();
  for (const c of data.clinics) {
    const res = await request.get(`/clinics/${c.slug}`);
    expect(res.status(), c.id).toBe(200);
    expect(res.headers()["x-robots-tag"], c.id).toBe("noindex");
    const html = await res.text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? "";
    titles.add(title);
    expect(html, c.id).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html, c.id).toMatch(new RegExp(`<link rel="canonical" href="https?://[^"]+/clinics/${c.slug}"`));
    expect(html, c.id).toContain('<meta name="robots" content="noindex, follow"');
    for (const text of [c.address.display, c.specialty, ...c.faq.flatMap((f) => [f.question, f.answer])]) {
      expect(html, `${c.id}: ${text}`).toContain(text);
    }
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)![1]);
    expect(ld["@type"]).toBe("MedicalClinic");
    expect(ld.name).toBe(c.name);
    expect(ld.address.streetAddress).toBe(c.address.display);
    expect(ld.geo).toMatchObject({ latitude: c.latitude, longitude: c.longitude });
    expect(ld.url).toMatch(new RegExp(`/clinics/${c.slug}$`));
  }
  expect(titles.size).toBe(data.clinics.length);
});

test("sitemap.xml: 메인 + 상세 10개, 모두 200 / robots.txt에 sitemap 위치", async ({ request }) => {
  const xml = await (await request.get("/sitemap.xml")).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  expect(locs).toHaveLength(11);
  for (const loc of locs) expect((await request.get(new URL(loc).pathname)).status(), loc).toBe(200);
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toMatch(/Allow: \//);
  expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
});
