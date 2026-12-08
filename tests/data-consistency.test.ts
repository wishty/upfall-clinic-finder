import { describe, expect, it } from 'vitest';
import { CLINICS, type Clinic } from '@/lib/clinics';
import { formatHours } from '@/lib/format';
import { clinicJsonLd } from '@/lib/jsonld';

// 같은 사실이 데이터에 두 번 있다: 운영시간·주차 필드와 FAQ 답변 문장.
// 한쪽만 고치면 페이지가 스스로 모순되므로, 어긋나면 여기서 실패시킨다.
const faqAbout = (c: Clinic, keyword: string) => {
  const f = c.faq.find(q => q.question.includes(keyword));
  if (!f) throw new Error(`${c.id}: "${keyword}" FAQ가 없습니다.`);
  return f.answer;
};

const CLOSED = /운영하지 않/;

describe.each(CLINICS.map(c => [c.id, c] as const))('%s FAQ ↔ 데이터', (id, c) => {
  it('FAQ는 3개다', () => {
    expect(c.faq).toHaveLength(3);
  });

  it('평일 FAQ가 평일 운영시간과 같다', () => {
    const answer = faqAbout(c, '평일');
    const hours = c.openingHours.weekdays;
    if (hours)
      expect(answer, `${id} 평일 FAQ를 ${formatHours(hours)}로 고치세요`).toContain(
        formatHours(hours)
      );
    else expect(answer, `${id} 평일 휴무인데 FAQ가 운영한다고 답합니다`).toMatch(CLOSED);
  });

  it('토요일 FAQ가 토요일 운영시간과 같다', () => {
    const answer = faqAbout(c, '토요일');
    const hours = c.openingHours.saturday;
    if (hours)
      expect(answer, `${id} 토요일 FAQ를 ${formatHours(hours)} 운영으로 고치세요`).toContain(
        formatHours(hours)
      );
    else expect(answer, `${id} 토요일 휴무인데 FAQ가 운영한다고 답합니다`).toMatch(CLOSED);
  });

  it('주차 FAQ가 주차 여부와 같다', () => {
    const answer = faqAbout(c, '주차');
    if (c.parking) expect(answer, `${id} 주차 가능인데 FAQ가 다르게 답합니다`).toMatch(/가능/);
    else expect(answer, `${id} 주차 불가인데 FAQ가 가능하다고 답합니다`).not.toMatch(/가능합니다/);
  });
});

describe.each(CLINICS.map(c => [c.id, c] as const))('%s JSON-LD ↔ 데이터', (_id, c) => {
  it('이름·주소·좌표·운영시간·URL이 원본과 같다', () => {
    const ld = clinicJsonLd(c);
    expect(ld['@type']).toBe('MedicalClinic');
    expect(ld.name).toBe(c.name);
    expect(ld.address.streetAddress).toBe(c.address.display);
    expect(ld.geo).toMatchObject({ latitude: c.latitude, longitude: c.longitude });
    expect(ld.url.endsWith(`/clinics/${c.slug}`)).toBe(true);
    const weekday = ld.openingHoursSpecification.find(s => Array.isArray(s.dayOfWeek));
    const saturday = ld.openingHoursSpecification.find(s => s.dayOfWeek === 'Saturday');
    expect(weekday && `${weekday.opens}-${weekday.closes}`).toBe(
      c.openingHours.weekdays ? formatHours(c.openingHours.weekdays) : undefined
    );
    expect(saturday && `${saturday.opens}-${saturday.closes}`).toBe(
      c.openingHours.saturday ? formatHours(c.openingHours.saturday) : undefined
    );
    expect(ld.amenityFeature[0].value).toBe(c.parking);
  });
});

describe('데이터 기본 규칙', () => {
  it('ID·slug가 겹치지 않는다', () => {
    expect(new Set(CLINICS.map(c => c.id)).size).toBe(CLINICS.length);
    expect(new Set(CLINICS.map(c => c.slug)).size).toBe(CLINICS.length);
  });

  it('updatedAt은 YYYY-MM-DD 형식이다', () => {
    for (const c of CLINICS) expect(c.updatedAt, c.id).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
