import type { Clinic, Hours } from './clinics';
import { absoluteUrl, clinicPath } from './site';

const specialtyLd = (name: string) => ({ '@type': 'MedicalSpecialty', name });

const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];

const spec = (dayOfWeek: string | string[], h: Hours) =>
  h ? [{ '@type': 'OpeningHoursSpecification', dayOfWeek, opens: h.opens, closes: h.closes }] : [];

/**
 * MedicalClinic JSON-LD. 화면에 실제로 보이는 필드만 담는다.
 * (이름·주소·좌표·진료과·운영시간·주차·URL)
 */
export function clinicJsonLd(c: Clinic) {
  const url = absoluteUrl(clinicPath(c.slug));
  return {
    '@context': 'https://schema.org',
    '@type': 'MedicalClinic',
    '@id': `${url}#clinic`,
    name: c.name,
    url,
    address: {
      '@type': 'PostalAddress',
      streetAddress: c.address.display,
      addressLocality: c.address.district,
      addressRegion: c.address.city,
      addressCountry: c.address.country,
    },
    geo: { '@type': 'GeoCoordinates', latitude: c.latitude, longitude: c.longitude },
    medicalSpecialty:
      c.specialties.length === 1 ? specialtyLd(c.specialty) : c.specialties.map(specialtyLd),
    openingHoursSpecification: [
      ...spec(WEEKDAYS, c.openingHours.weekdays),
      ...spec('Saturday', c.openingHours.saturday),
      ...spec('Sunday', c.openingHours.sunday),
    ],
    amenityFeature: [{ '@type': 'LocationFeatureSpecification', name: '주차', value: c.parking }],
  };
}

// <script> 안에 넣을 때 "</script>"로 태그가 끊기지 않게 "<"를 유니코드 이스케이프로 바꾼다.
const LT_ESCAPE = '\\' + 'u003c';
export const serializeJsonLd = (data: unknown) => JSON.stringify(data).replace(/</g, LT_ESCAPE);
