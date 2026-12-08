import type { Clinic, Hours } from './clinics';

/** "09:00-18:00" 또는 "휴무". 화면·JSON-LD·메타 설명이 같은 함수를 쓴다. */
export const formatHours = (h: Hours) => (h ? `${h.opens}-${h.closes}` : '휴무');

export const formatDistance = (km: number) =>
  km < 1 ? `${Math.round(km * 1000)}m` : `${km.toFixed(2)}km`;

export const parkingLabel = (parking: boolean) => (parking ? '주차 가능' : '주차 불가');

/** 상세 페이지 meta description. 데이터에서 만들어 화면과 어긋나지 않게 한다. */
export function describeClinic(c: Clinic) {
  const { city, district } = c.address;
  const { weekdays, saturday } = c.openingHours;
  return [
    `${c.name}: ${city} ${district}, ${c.specialties.join(', ')}.`,
    `평일 ${formatHours(weekdays)}, 토요일 ${formatHours(saturday)}, ${parkingLabel(c.parking)}.`,
    '과제용 가상 의료기관입니다.',
  ].join(' ');
}
