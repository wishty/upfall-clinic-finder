import type { NextConfig } from 'next';

const isIndexingAllowed = process.env.ALLOW_INDEXING === 'true';

const nextConfig: NextConfig = {
  // cacheComponents는 끈다: 켜 두면 없는 지점 URL이 껍데기를 먼저 보내
  // HTTP 200으로 나간다(S6 위반).
  // 데이터가 빌드 때 고정이라 이 기능으로 얻는 것도 없다.
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
  // 가상 기관 데모: 모든 응답에 noindex 헤더. 운영 전환 시 ALLOW_INDEXING=true로 끈다.
  async headers() {
    return isIndexingAllowed
      ? []
      : [{ source: '/:path*', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] }];
  },
};

export default nextConfig;
