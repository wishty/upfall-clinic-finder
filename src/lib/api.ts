import type { Clinic } from './clinics';
import { formatHours } from './format';
import type { SearchInput, SearchResult, ValidationIssue } from './search';
import { isOpenOnSaturday } from './search';

export type ApiError = { error: { code: string; message: string; issues?: ValidationIssue[] } };

/** 오류 응답. 내부 스택·환경변수는 절대 담지 않는다. */
export const errorResponse = (
  status: number,
  code: string,
  message: string,
  issues?: ValidationIssue[]
) =>
  Response.json({ error: { code, message, ...(issues ? { issues } : {}) } } satisfies ApiError, {
    status,
  });

export const toListItem = ({ clinic, distanceKm }: SearchResult) => ({
  id: clinic.id,
  slug: clinic.slug,
  name: clinic.name,
  specialty: clinic.specialty,
  specialties: clinic.specialties,
  address: clinic.address.display,
  district: clinic.address.district,
  latitude: clinic.latitude,
  longitude: clinic.longitude,
  distanceKm: Math.round(distanceKm * 10000) / 10000,
  weekdayHours: formatHours(clinic.openingHours.weekdays),
  saturdayOpen: isOpenOnSaturday(clinic),
  saturdayHours: formatHours(clinic.openingHours.saturday),
  parking: clinic.parking,
  url: `/clinics/${clinic.slug}`,
});

export type ListItem = ReturnType<typeof toListItem>;

export const toSearchResponse = (input: SearchInput, results: SearchResult[]) => ({
  query: input,
  count: results.length,
  results: results.map(toListItem),
});

export type SearchResponse = ReturnType<typeof toSearchResponse>;

export const toDetail = (clinic: Clinic) => ({ ...clinic, url: `/clinics/${clinic.slug}` });
