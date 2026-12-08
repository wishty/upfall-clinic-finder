// 병원 안내판처럼 진료과마다 고정 색을 쓴다. 목록 번호·지도 점·상세 띠가 같은 색.
const STYLE: Record<string, { color: string; soft: string }> = {
  내과: { color: '#0b7a75', soft: '#e1f2f0' },
  치과: { color: '#6741d9', soft: '#ede8fb' },
  피부과: { color: '#c2410c', soft: '#fbece4' },
};

export const specialtyStyle = (specialty: string) =>
  STYLE[specialty] ?? { color: '#46566a', soft: '#eef1f4' };

/** "업폴 데모클리닉 강남점 (가상)" → { brand: "업폴 데모클리닉", branch: "강남점 (가상)" } */
export function splitName(name: string) {
  const m = name.match(/^(.*?)\s+(\S+점(?:\s*\(가상\))?)$/);
  return m ? { brand: m[1], branch: m[2] } : { brand: '', branch: name };
}

/** "업폴 데모클리닉 강남점 (가상)" → "강남점" (지도 라벨용) */
export const shortName = (name: string) =>
  name.replace(/^업폴 데모클리닉\s*/, '').replace(/\s*\(가상\)$/, '');
