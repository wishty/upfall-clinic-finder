import type { MetadataRoute } from "next";
import { CLINICS } from "@/lib/clinics";
import { absoluteUrl, clinicPath } from "@/lib/site";

// 메인(목록) 1개 + 지점 상세 10개
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: absoluteUrl("/") },
    ...CLINICS.map((c) => ({ url: absoluteUrl(clinicPath(c.slug)), lastModified: c.updatedAt })),
  ];
}
