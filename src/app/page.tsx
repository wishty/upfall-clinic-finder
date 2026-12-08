import type { Metadata } from "next";
import { ClinicSearch } from "@/components/ClinicSearch";
import { CLINICS, PRESETS, SPECIALTIES } from "@/lib/clinics";
import { toListItem } from "@/lib/api";
import { RADIUS_OPTIONS } from "@/lib/search";

export const metadata: Metadata = {
  title: { absolute: "가까운 지점 찾기 · 업폴 데모클리닉 (가상)" },
  description: "현재 위치나 강남·서울역·홍대 기준점에서 반경·진료과·토요일 운영 조건으로 가까운 업폴 데모클리닉(가상) 지점을 찾습니다.",
  alternates: { canonical: "/" },
};

export default function Home() {
  // 검색 전에는 전체 10개 지점을 초기 HTML에 그대로 넣는다(상세 페이지로 가는 내부 링크 포함).
  const allClinics = CLINICS.map((clinic) => toListItem({ clinic, distanceKm: 0 }));
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight lg:text-3xl">가까운 지점 찾기</h1>
      <p className="mt-2 text-muted">위치를 고르고 반경·진료과·토요일 운영 조건을 정하면 가까운 순으로 보여 드립니다.</p>
      <ClinicSearch
        presets={PRESETS.map(({ id, label }) => ({ id, label }))}
        specialties={[...SPECIALTIES]}
        radiusOptions={[...RADIUS_OPTIONS]}
        allClinics={allClinics}
      />
    </>
  );
}
