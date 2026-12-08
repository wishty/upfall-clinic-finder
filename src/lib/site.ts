// 배포 주소. Vercel에서는 SITE_URL이 없으면 프로덕션 도메인을 쓴다.
const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;

export const SITE_URL = (
  process.env.SITE_URL ?? (vercelHost ? `https://${vercelHost}` : 'http://localhost:3000')
).replace(/\/$/, '');

// 가상 기관 데모라 기본은 색인 금지. 실정보로 바꾼 뒤에만 "true"로 전환한다.
export const ALLOW_INDEXING = process.env.ALLOW_INDEXING === 'true';

export const SITE_NAME = '업폴 데모클리닉 (가상)';

export const absoluteUrl = (path: string) => `${SITE_URL}${path}`;

export const clinicPath = (slug: string) => `/clinics/${slug}`;
