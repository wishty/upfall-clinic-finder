// 위경도를 기준점에서의 동서·남북 거리(km)로 바꾼다. 수 km 범위라 평면 근사로 충분하다.
const KM_PER_DEG_LAT = 110.574;
const KM_PER_DEG_LON_AT_EQUATOR = 111.32;

export function offsetKm(latitude: number, longitude: number, lat0: number, lon0: number) {
  return {
    x: (longitude - lon0) * KM_PER_DEG_LON_AT_EQUATOR * Math.cos((lat0 * Math.PI) / 180),
    y: -(latitude - lat0) * KM_PER_DEG_LAT,
  };
}
