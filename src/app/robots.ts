import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site";

// 수집은 허용한다. 막으면 수집기가 페이지의 noindex를 읽지 못한다.
// 색인 여부는 페이지 메타 robots와 X-Robots-Tag 헤더(ALLOW_INDEXING)로 정한다.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
