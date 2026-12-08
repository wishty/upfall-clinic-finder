import { expect, test } from '@playwright/test';
import cases from '../data/cases.json';
import data from '../data/clinics.json';

// JavaScript 실행 없이(HTTP 응답 그대로) GEO 요소를 확인한다. 뷰포트와 무관해 한 번만 돈다.
test.beforeEach(() =>
  test.skip(test.info().project.name !== 'desktop-1440', 'HTML 수집 검사는 한 번만')
);

// 공통 질문 G1~G5: 기준 답이 근거 페이지의 초기 HTML에 그대로 있는가.
// 기준 문구는 원본 데이터에서 만든다.
// 지점 정보가 바뀌어도 이 검사가 옛 문구를 붙들지 않게 하려는 것이다.
type Clinic = (typeof data.clinics)[number];
const clinicById = (id: string) => data.clinics.find(c => c.id === id)!;
const hours = (h: { opens: string; closes: string } | null) =>
  h ? `${h.opens}-${h.closes}` : '휴무';
const FACT_IN_HTML: Record<string, (c: Clinic) => string> = {
  G1: c => hours(c.openingHours.weekdays), // 평일 운영시간
  G2: c => c.faq[1].answer, // 토요일 운영 여부(FAQ 문장)
  G3: c => c.faq[2].answer, // 주차(FAQ 문장)
  G4: c => [c.specialty].flat().join(', '), // 진료과(여러 개면 쉼표로)
  G5: c => `${c.address.city} ${c.address.district}`, // 지역
};

const slugOf = (clinicId: string) => clinicById(clinicId).slug;

for (const q of cases.geoQuestions) {
  const fact = FACT_IN_HTML[q.id](clinicById(q.clinicId));
  test(`${q.id} ${q.question} → 초기 HTML에 "${fact}"`, async ({ request }) => {
    const res = await request.get(`/clinics/${slugOf(q.clinicId)}`);
    expect(res.status()).toBe(200);
    expect(await res.text()).toContain(fact);
  });
}

test('상세 10개: 메타·canonical·noindex·JSON-LD가 초기 HTML에 있고 원본과 같다', async ({
  request,
}) => {
  const titles = new Set<string>();
  for (const c of data.clinics) {
    const res = await request.get(`/clinics/${c.slug}`);
    expect(res.status(), c.id).toBe(200);
    expect(res.headers()['x-robots-tag'], c.id).toBe('noindex');
    const html = await res.text();
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1] ?? '';
    titles.add(title);
    expect(html, c.id).toMatch(/<meta name="description" content="[^"]+"/);
    expect(html, c.id).toMatch(
      new RegExp(`<link rel="canonical" href="https?://[^"]+/clinics/${c.slug}"`)
    );
    expect(html, c.id).toContain('<meta name="robots" content="noindex, follow"');
    for (const text of [
      c.address.display,
      ...[c.specialty].flat(),
      ...c.faq.flatMap(f => [f.question, f.answer]),
    ]) {
      expect(html, `${c.id}: ${text}`).toContain(text);
    }
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([^<]*)<\/script>/)![1]);
    expect(ld['@type']).toBe('MedicalClinic');
    expect(ld.name).toBe(c.name);
    expect(ld.address.streetAddress).toBe(c.address.display);
    expect(ld.geo).toMatchObject({ latitude: c.latitude, longitude: c.longitude });
    expect(ld.url).toMatch(new RegExp(`/clinics/${c.slug}$`));
  }
  expect(titles.size).toBe(data.clinics.length);
});

test('sitemap.xml: 메인 + 상세 10개, 모두 200 / robots.txt에 sitemap 위치', async ({ request }) => {
  const xml = await (await request.get('/sitemap.xml')).text();
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  expect(locs).toHaveLength(11);
  for (const loc of locs)
    expect((await request.get(new URL(loc).pathname)).status(), loc).toBe(200);
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toMatch(/Allow: \//);
  expect(robots).toMatch(/Sitemap: https?:\/\/\S+\/sitemap\.xml/);
});
