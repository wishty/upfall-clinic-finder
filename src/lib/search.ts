import { z } from 'zod';
import { CLINICS, type Clinic, getPreset, PRESETS, SPECIALTIES } from './clinics';
import { haversineKm } from './geo';

export const RADIUS_OPTIONS = [1, 3, 5, 10] as const;

const optionalNumber = z
  .string()
  .trim()
  .transform(Number)
  .pipe(z.number({ error: '숫자여야 합니다.' }).refine(Number.isFinite, '숫자여야 합니다.'))
  .optional();

const querySchema = z
  .object({
    preset: z
      .enum(PRESETS.map(p => p.id) as [string, ...string[]], {
        error: '알 수 없는 기준 위치입니다.',
      })
      .optional(),
    latitude: optionalNumber.refine(
      v => v === undefined || (v >= -90 && v <= 90),
      '위도는 -90~90 사이여야 합니다.'
    ),
    longitude: optionalNumber.refine(
      v => v === undefined || (v >= -180 && v <= 180),
      '경도는 -180~180 사이여야 합니다.'
    ),
    radiusKm: z.coerce
      .number({ error: '반경은 숫자여야 합니다.' })
      .refine(
        v => (RADIUS_OPTIONS as readonly number[]).includes(v),
        '반경은 1, 3, 5, 10 중 하나여야 합니다.'
      ),
    specialty: z
      .enum(SPECIALTIES as [string, ...string[]], { error: '알 수 없는 진료과입니다.' })
      .optional(),
    saturdayOnly: z
      .enum(['true', 'false'], { error: 'saturdayOnly는 true 또는 false여야 합니다.' })
      .optional(),
  })
  .superRefine((q, ctx) => {
    const hasCoords = q.latitude !== undefined || q.longitude !== undefined;
    if (q.preset && hasCoords) {
      ctx.addIssue({
        code: 'custom',
        path: ['preset'],
        message: '기준 위치와 현재 위치 좌표는 함께 보낼 수 없습니다.',
      });
    } else if (!q.preset && !hasCoords) {
      ctx.addIssue({
        code: 'custom',
        path: ['preset'],
        message: '기준 위치(preset) 또는 현재 위치(latitude, longitude)가 필요합니다.',
      });
    } else if (hasCoords && (q.latitude === undefined || q.longitude === undefined)) {
      ctx.addIssue({
        code: 'custom',
        path: ['latitude'],
        message: 'latitude와 longitude는 함께 보내야 합니다.',
      });
    }
  });

export type SearchInput = {
  origin:
    | { type: 'preset'; presetId: string; label: string; latitude: number; longitude: number }
    | { type: 'current'; latitude: number; longitude: number };
  radiusKm: number;
  specialty: string | null;
  saturdayOnly: boolean;
};

export type ValidationIssue = { field: string; message: string };

export type ParseResult =
  | { ok: true; input: SearchInput }
  | { ok: false; issues: ValidationIssue[] };

/** URL 쿼리를 검증해 검색 입력으로 바꾼다. 빈 문자열은 값이 없는 것으로 본다. */
export function parseSearchParams(params: URLSearchParams): ParseResult {
  const obj: Record<string, string> = {};
  for (const key of ['preset', 'latitude', 'longitude', 'radiusKm', 'specialty', 'saturdayOnly']) {
    const v = params.get(key);
    if (v !== null && v !== '') obj[key] = v;
  }
  const parsed = querySchema.safeParse(obj);
  if (!parsed.success) {
    return {
      ok: false,
      issues: parsed.error.issues.map(i => ({
        field: i.path.join('.') || 'query',
        message: i.message,
      })),
    };
  }
  const q = parsed.data;
  const preset = q.preset ? getPreset(q.preset) : undefined;
  return {
    ok: true,
    input: {
      origin: preset
        ? {
            type: 'preset',
            presetId: preset.id,
            label: preset.label,
            latitude: preset.latitude,
            longitude: preset.longitude,
          }
        : { type: 'current', latitude: q.latitude!, longitude: q.longitude! },
      radiusKm: q.radiusKm,
      specialty: q.specialty ?? null,
      saturdayOnly: q.saturdayOnly === 'true',
    },
  };
}

export const isOpenOnSaturday = (c: Clinic) => c.openingHours.saturday !== null;

export type SearchResult = { clinic: Clinic; distanceKm: number };

/** 반경·진료과·토요일 조건을 AND로 걸고, 반올림 전 거리 → 지점 ID 순으로 정렬한다. */
export function searchClinics(input: SearchInput): SearchResult[] {
  const { latitude, longitude } = input.origin;
  return CLINICS.map(clinic => ({
    clinic,
    distanceKm: haversineKm(latitude, longitude, clinic.latitude, clinic.longitude),
  }))
    .filter(({ distanceKm }) => distanceKm <= input.radiusKm)
    .filter(
      ({ clinic }) => input.specialty === null || clinic.specialties.includes(input.specialty)
    )
    .filter(({ clinic }) => !input.saturdayOnly || isOpenOnSaturday(clinic))
    .sort((a, b) => a.distanceKm - b.distanceKm || a.clinic.id.localeCompare(b.clinic.id));
}
