import raw from '../../data/clinics.json';

export type Hours = { opens: string; closes: string } | null;

export type Clinic = {
  id: string;
  slug: string;
  name: string;
  address: { country: string; city: string; district: string; display: string };
  latitude: number;
  longitude: number;
  /** 대표 진료과(색·제목에 쓴다). specialties의 첫 번째 */
  specialty: string;
  /** 이 지점의 모든 진료과 */
  specialties: string[];
  openingHours: { weekdays: Hours; saturday: Hours; sunday: Hours };
  parking: boolean;
  source: string;
  updatedAt: string;
  faq: { question: string; answer: string }[];
};

/** 원본 데이터의 진료과는 문자열 하나("내과") 또는 배열(["피부과", "내과"])이다. */
export type RawClinic = Omit<Clinic, 'specialty' | 'specialties'> & {
  specialty: string | string[];
};

export type Preset = { id: string; label: string; latitude: number; longitude: number };

export function normalizeClinic({ specialty, ...rest }: RawClinic): Clinic {
  const specialties = Array.isArray(specialty) ? specialty : [specialty];
  return { ...rest, specialty: specialties[0], specialties };
}

// 화면·API·JSON-LD가 모두 이 원본 하나만 읽는다.
const data = raw as unknown as { notice: string; presets: Preset[]; clinics: RawClinic[] };

export const NOTICE = data.notice;
export const PRESETS: readonly Preset[] = data.presets;
export const CLINICS: readonly Clinic[] = data.clinics.map(normalizeClinic);
export const SPECIALTIES: readonly string[] = [
  ...new Set(CLINICS.flatMap(c => c.specialties)),
].sort();

export function getClinicBySlug(slug: string): Clinic | undefined {
  return CLINICS.find(c => c.slug === slug);
}

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find(p => p.id === id);
}
