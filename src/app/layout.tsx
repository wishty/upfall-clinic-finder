import type { Metadata } from 'next';
import { IBM_Plex_Sans_KR } from 'next/font/google';
import Link from 'next/link';
import { NOTICE } from '@/lib/clinics';
import { cn } from '@/lib/cn';
import { ALLOW_INDEXING, SITE_NAME, SITE_URL } from '@/lib/site';
import './globals.css';

const plex = IBM_Plex_Sans_KR({
  weight: ['400', '500', '600', '700'],
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-plex',
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: '과제용 가상 의료기관 업폴 데모클리닉의 지점 검색 데모입니다.',
  robots: ALLOW_INDEXING ? { index: true, follow: true } : { index: false, follow: true },
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang='ko' className={`${plex.variable} h-full antialiased`}>
      <body className='flex min-h-full flex-col'>
        <a
          href='#main'
          className={cn(
            'sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4',
            'focus:z-50 focus:bg-white focus:px-4 focus:py-2'
          )}
        >
          본문으로 건너뛰기
        </a>
        <div role='note' className='bg-sat px-4 py-2 text-center text-sm font-medium text-ink'>
          과제용 가상 의료기관입니다. 기관·주소·운영정보는 모두 가상이며 실제 진료 안내가 아닙니다.
        </div>
        <header className='bg-ink text-white'>
          <div className='mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 lg:px-8'>
            <Link href='/' className='flex items-center gap-2.5 font-semibold'>
              <span
                aria-hidden='true'
                className='grid size-7 place-items-center bg-white text-sm font-bold text-ink'
              >
                U
              </span>
              업폴 데모클리닉 <span className='font-normal text-white/70'>(가상)</span>
            </Link>
            <nav aria-label='주요 메뉴'>
              <Link
                href='/'
                className='text-sm font-medium text-white/90 hover:text-white hover:underline'
              >
                지점 찾기
              </Link>
            </nav>
          </div>
        </header>
        <main
          id='main'
          className='mx-auto w-full max-w-6xl flex-1 px-4 pb-16 pt-8 lg:px-8 lg:pt-12'
        >
          {children}
        </main>
        <footer className='border-t border-line bg-field'>
          <div className='mx-auto max-w-6xl px-4 py-6 text-sm text-quiet lg:px-8'>
            <p>{NOTICE}</p>
            <p className='mt-1'>데이터 출처: Upfall 채용 과제 공통 데이터 v1.0</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
