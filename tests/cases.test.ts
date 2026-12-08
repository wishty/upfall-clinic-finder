import { describe, expect, it } from 'vitest';
import { GET as detailGET } from '@/app/api/clinics/[slug]/route';
import { GET as searchGET } from '@/app/api/clinics/search/route';
import cases from '../data/cases.json';

type SearchCase = (typeof cases.searchCases)[number];

const search = (query: string) => searchGET(new Request(`http://test/api/clinics/search?${query}`));
const detail = (slug: string) =>
  detailGET(new Request(`http://test/api/clinics/${slug}`), { params: Promise.resolve({ slug }) });

function toQuery(input: SearchCase['input']) {
  const p = new URLSearchParams({
    preset: input.preset,
    radiusKm: String(input.radiusKm),
    saturdayOnly: String(input.saturdayOnly),
  });
  if (input.specialty) p.set('specialty', input.specialty);
  return p.toString();
}

// 공통 사례 S1-S4: cases.json을 그대로 읽어 API 응답과 비교한다.
describe.each(cases.searchCases)('$id 검색 사례', c => {
  it('기대한 지점이 기대한 순서로 나오고 거리 오차가 0.05km 이내다', async () => {
    const res = await search(toQuery(c.input));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.results.map((r: { id: string }) => r.id)).toEqual(c.expectedIds);
    for (const r of body.results as { id: string; distanceKm: number }[]) {
      const expected = (c.expectedDistanceKm as Record<string, number>)[r.id];
      expect(Math.abs(r.distanceKm - expected)).toBeLessThanOrEqual(0.05);
    }
  });
});

const leaksInternals = (text: string) =>
  /\bat\s+\S+\s*\(|node_modules|stack|process\.env|\.ts:\d+/i.test(text);

describe('S5 잘못된 입력은 400으로 거절하고 내부 정보를 드러내지 않는다', () => {
  it.each([
    ['latitude=91', 'latitude=91&longitude=127&radiusKm=3'],
    ['radiusKm=-1', 'preset=gangnam&radiusKm=-1'],
    ['반경 허용값 외(2km)', 'preset=gangnam&radiusKm=2'],
    ['위치 없음', 'radiusKm=3'],
    ['모르는 진료과', 'preset=gangnam&radiusKm=3&specialty=외계과'],
  ])('%s', async (_label, query) => {
    const res = await search(query);
    expect(res.status).toBe(400);
    const text = await res.text();
    expect(JSON.parse(text).error.code).toBe('INVALID_QUERY');
    expect(leaksInternals(text)).toBe(false);
  });
});

describe('S6 존재하지 않는 지점 ID는 404', () => {
  it('상세 API', async () => {
    const res = await detail('c99');
    expect(res.status).toBe(404);
    expect((await res.json()).error.code).toBe('NOT_FOUND');
  });

  it('있는 지점은 200', async () => {
    const res = await detail('c01');
    expect(res.status).toBe(200);
    expect((await res.json()).id).toBe('C01');
  });
});
