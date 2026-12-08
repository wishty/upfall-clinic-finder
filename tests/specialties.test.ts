import { describe, expect, it } from 'vitest';
import { normalizeClinic, type RawClinic } from '@/lib/clinics';
import { clinicJsonLd } from '@/lib/jsonld';

const base: RawClinic = {
  id: 'C99',
  slug: 'c99',
  name: '업폴 데모클리닉 시험점 (가상)',
  address: { country: 'KR', city: '서울특별시', district: '마포구', display: '시험 주소' },
  latitude: 37.5,
  longitude: 127,
  specialty: '내과',
  openingHours: { weekdays: null, saturday: null, sunday: null },
  parking: false,
  source: '시험',
  updatedAt: '2026-12-08',
  faq: [],
};

// 리뷰에서 "지점에 진료과 추가"가 나와도 데이터 한 줄(배열로 바꾸기)로 끝나게 한다.
describe('진료과는 문자열 하나 또는 배열', () => {
  it('문자열이면 진료과 1개', () => {
    const c = normalizeClinic(base);
    expect(c.specialty).toBe('내과');
    expect(c.specialties).toEqual(['내과']);
    expect(clinicJsonLd(c).medicalSpecialty).toEqual({ '@type': 'MedicalSpecialty', name: '내과' });
  });

  it('배열이면 첫 번째가 대표, 전부 검색·JSON-LD에 쓰인다', () => {
    const c = normalizeClinic({ ...base, specialty: ['피부과', '내과'] });
    expect(c.specialty).toBe('피부과');
    expect(c.specialties).toEqual(['피부과', '내과']);
    expect(clinicJsonLd(c).medicalSpecialty).toEqual([
      { '@type': 'MedicalSpecialty', name: '피부과' },
      { '@type': 'MedicalSpecialty', name: '내과' },
    ]);
  });
});
