import Link from 'next/link';
import { cn } from '@/lib/cn';

export default function NotFound() {
  return (
    <div className='border-y-2 border-ink py-12'>
      <h1 className='text-2xl font-bold'>찾는 지점이 없습니다</h1>
      <p className='mt-2 text-quiet'>
        주소가 바뀌었거나 없는 지점입니다. 지점 찾기에서 다시 골라 주세요.
      </p>
      <Link
        href='/'
        className={cn(
          'mt-6 inline-block px-6 py-3 font-semibold text-white',
          'bg-signal hover:bg-signal-dark'
        )}
      >
        지점 찾기로 가기
      </Link>
    </div>
  );
}
