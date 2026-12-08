// 위경도를 기준점에서의 동서·남북 거리(km)로 바꾼다. 수 km 범위라 평면 근사로 충분하다.
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON_AT_EQUATOR = 111.32;

/** offsetKm의 반대: 기준점에서 x·y(km) 떨어진 위경도 */
export function fromOffsetKm(x: number, y: number, lat0: number, lon0: number) {
  return {
    latitude: lat0 - y / KM_PER_DEG_LAT,
    longitude: lon0 + x / (KM_PER_DEG_LON_AT_EQUATOR * Math.cos((lat0 * Math.PI) / 180)),
  };
}

export function offsetKm(latitude: number, longitude: number, lat0: number, lon0: number) {
  return {
    x: (longitude - lon0) * KM_PER_DEG_LON_AT_EQUATOR * Math.cos((lat0 * Math.PI) / 180),
    y: -(latitude - lat0) * KM_PER_DEG_LAT,
  };
}
