import raw from "../../data/clinics.json";

export type Hours = { opens: string; closes: string } | null;

export type Clinic = {
  id: string;
  slug: string;
  name: string;
  address: { country: string; city: string; district: string; display: string };
  latitude: number;
  longitude: number;
  specialty: string;
  openingHours: { weekdays: Hours; saturday: Hours; sunday: Hours };
  parking: boolean;
  source: string;
  updatedAt: string;
  faq: { question: string; answer: string }[];
};

export type Preset = { id: string; label: string; latitude: number; longitude: number };

// 화면·API·JSON-LD가 모두 이 원본 하나만 읽는다.
const data = raw as { notice: string; presets: Preset[]; clinics: Clinic[] };

export const NOTICE = data.notice;
export const PRESETS: readonly Preset[] = data.presets;
export const CLINICS: readonly Clinic[] = data.clinics;
export const SPECIALTIES: readonly string[] = [...new Set(CLINICS.map((c) => c.specialty))].sort();

export function getClinicBySlug(slug: string): Clinic | undefined {
  return CLINICS.find((c) => c.slug === slug);
}

export function getPreset(id: string): Preset | undefined {
  return PRESETS.find((p) => p.id === id);
}
