import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { BranchName } from '@/components/BranchName';
import { DistanceMap } from '@/components/DistanceMap';
import { CLINICS, getClinicBySlug } from '@/lib/clinics';
import { cn } from '@/lib/cn';
import { describeClinic, formatDistance, formatHours, parkingLabel } from '@/lib/format';
import { haversineKm } from '@/lib/geo';
import { clinicJsonLd, serializeJsonLd } from '@/lib/jsonld';
import { clinicPath } from '@/lib/site';
import { shortName, specialtyStyle, splitName } from '@/lib/specialty';

// 10개 지점 상세를 빌드 때 정적 HTML로 만든다(JS 실행 전에도 내용이 보이게).
// 그 밖의 경로(/clinics/c99 등)는 렌더링하지 않고 바로 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CLINICS.map(c => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<'/clinics/[slug]'>): Promise<Metadata> {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) return {};
  return {
    title: { absolute: `${clinic.name} · ${clinic.specialties.join(', ')} 운영시간·주차 안내` },
    description: describeClinic(clinic),
    alternates: { canonical: clinicPath(clinic.slug) },
  };
}

export default async function ClinicPage({ params }: PageProps<'/clinics/[slug]'>) {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) notFound();

  const { weekdays, saturday, sunday } = clinic.openingHours;
  const { color } = specialtyStyle(clinic.specialty);
  const nearby = CLINICS.filter(c => c.id !== clinic.id)
    .map(c => ({ c, km: haversineKm(clinic.latitude, clinic.longitude, c.latitude, c.longitude) }))
    .sort((a, b) => a.km - b.km || a.c.id.localeCompare(b.c.id));

  return (
    <article>
      <script
        type='application/ld+json'
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(clinicJsonLd(clinic)) }}
      />

      <nav aria-label='현재 위치' className='text-sm text-quiet'>
        <ol className='flex flex-wrap gap-1'>
          <li>
            <Link href='/' className='text-signal hover:underline'>
              지점 찾기
            </Link>
            <span aria-hidden='true'> › </span>
          </li>
          <li aria-current='page'>{splitName(clinic.name).branch}</li>
        </ol>
      </nav>

      <header className='mt-5 border-l-8 pl-5' style={{ borderColor: color }}>
        <h1 className='text-3xl font-bold tracking-tight lg:text-4xl'>
          <BranchName name={clinic.name} brandClassName='mb-1 text-base tracking-normal' />
        </h1>
        <p className='mt-3 text-sm text-quiet'>
          {clinic.address.city} {clinic.address.district}
        </p>
      </header>

      <dl className='mt-8 grid border-y-2 border-ink sm:grid-cols-4'>
        <Fact label='진료과' value={clinic.specialties.join(', ')} color={color} />
        <Fact label='평일(월–금)' value={formatHours(weekdays)} />
        <Fact label='토요일' value={formatHours(saturday)} tone={saturday ? 'sat' : 'off'} />
        <Fact
          label='주차'
          value={parkingLabel(clinic.parking)}
          tone={clinic.parking ? undefined : 'off'}
        />
      </dl>

      <div className='mt-10 grid gap-12 lg:grid-cols-[minmax(0,1fr)_400px]'>
        <div className='min-w-0'>
          <section aria-labelledby='hours'>
            <h2 id='hours' className='text-xl font-semibold'>
              운영시간
            </h2>
            <table className='mt-4 w-full border-y border-line text-base'>
              <caption className='sr-only'>{clinic.name} 요일별 운영시간</caption>
              <tbody className='divide-y divide-line'>
                <HoursRow day='평일(월–금)' value={formatHours(weekdays)} />
                <HoursRow day='토요일' value={formatHours(saturday)} />
                <HoursRow day='일요일' value={formatHours(sunday)} />
              </tbody>
            </table>
          </section>

          <section aria-labelledby='faq' className='mt-12'>
            <h2 id='faq' className='text-xl font-semibold'>
              자주 묻는 질문
            </h2>
            <dl className='mt-4 divide-y divide-line border-y border-line'>
              {clinic.faq.map(f => (
                <div key={f.question} className='py-4'>
                  <dt className='font-semibold'>{f.question}</dt>
                  <dd className='mt-1.5 text-quiet'>{f.answer}</dd>
                </div>
              ))}
            </dl>
          </section>

          <p className='mt-6 text-xs text-quiet'>
            정보 기준일 {clinic.updatedAt}. 출처 {clinic.source}.
          </p>
        </div>

        <aside className='grid content-start gap-12'>
          <section aria-labelledby='where'>
            <h2 id='where' className='text-xl font-semibold'>
              위치
            </h2>
            <dl className='mt-4 grid grid-cols-[88px_1fr] gap-x-3 gap-y-2 text-sm'>
              <dt className='text-quiet'>주소</dt>
              <dd>{clinic.address.display}</dd>
              <dt className='text-quiet'>좌표(계산용)</dt>
              <dd>
                위도 {clinic.latitude}, 경도 {clinic.longitude}
              </dd>
            </dl>
            <div className='mt-4'>
              <DistanceMap
                title={`${clinic.name} 주변 지점 위치 개략도`}
                center={clinic}
                halfKm={2.6}
                points={[clinic, ...nearby.map(n => n.c)].map(c => ({
                  href: c.id === clinic.id ? undefined : clinicPath(c.slug),
                  id: c.id,
                  label: shortName(c.name),
                  latitude: c.latitude,
                  longitude: c.longitude,
                  specialty: c.specialty,
                }))}
                activeId={clinic.id}
                animateKey={`detail-${clinic.id}`}
              />
            </div>
          </section>

          <section aria-labelledby='others'>
            <h2 id='others' className='text-xl font-semibold'>
              가까운 다른 지점
            </h2>
            <ol className='mt-4 divide-y divide-line border-y border-line text-sm'>
              {nearby.map(({ c, km }) => (
                <li key={c.id}>
                  <Link
                    href={clinicPath(c.slug)}
                    className='flex items-center gap-3 py-2.5 hover:bg-field'
                  >
                    <span className='min-w-0 flex-1 font-medium'>{shortName(c.name)}</span>
                    {c.specialties.map(s => (
                      <SpecialtyTag key={s} specialty={s} />
                    ))}
                    <span className='w-16 shrink-0 text-right text-quiet'>
                      {formatDistance(km)}
                    </span>
                  </Link>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </article>
  );
}

type FactProps = {
  label: string;
  value: string;
  tone?: 'sat' | 'off';
  color?: string;
};

function Fact({ label, value, tone, color }: FactProps) {
  return (
    <div
      className={cn(
        'border-line px-1 py-5 not-first:border-t',
        'sm:px-6 sm:first:pl-0 sm:not-first:border-l sm:not-first:border-t-0'
      )}
    >
      <dt className='text-sm text-quiet'>{label}</dt>
      <dd
        style={color ? { color } : undefined}
        className={cn(
          'mt-1 text-2xl font-bold',
          tone === 'sat' && 'text-sat-ink',
          tone === 'off' && 'text-quiet'
        )}
      >
        {value}
      </dd>
    </div>
  );
}

function HoursRow({ day, value }: { day: string; value: string }) {
  return (
    <tr>
      <th scope='row' className='py-3 text-left font-normal text-quiet'>
        {day}
      </th>
      <td className={`py-3 text-right font-semibold ${value === '휴무' ? 'text-quiet' : ''}`}>
        {value}
      </td>
    </tr>
  );
}

function SpecialtyTag({ specialty }: { specialty: string }) {
  const { color, soft } = specialtyStyle(specialty);
  return (
    <span
      className='shrink-0 px-2 py-0.5 text-xs font-semibold'
      style={{ background: soft, color }}
    >
      {specialty}
    </span>
  );
}
