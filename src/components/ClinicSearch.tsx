'use client';

import Link from 'next/link';
import { type FormEvent, useEffect, useId, useRef, useState } from 'react';
import type { ListItem, SearchResponse } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDistance } from '@/lib/format';
import { fromOffsetKm, offsetKm } from '@/lib/plot';
import { shortName, specialtyStyle } from '@/lib/specialty';
import { DistanceMap, type MapPoint } from './DistanceMap';

type Preset = { id: string; label: string; latitude: number; longitude: number };

type Props = {
  presets: Preset[];
  specialties: string[];
  radiusOptions: number[];
  allClinics: ListItem[];
};

type Found = { data: SearchResponse; originLabel: string };

type Status =
  | { kind: 'idle' }
  | { kind: 'locating' }
  | { kind: 'loading' }
  | ({ kind: 'success' } & Found)
  | { kind: 'error'; message: string; isRetryable: boolean };

type LastQuery = { qs: string; originLabel: string };

const CURRENT = 'current';
const PICK_PRESET = '기준 위치를 골라 다시 검색해 주세요.';

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000, maximumAge: 60000 })
  );
}

export function ClinicSearch({ presets, specialties, radiusOptions, allClinics }: Props) {
  const [origin, setOrigin] = useState(presets[0].id);
  const [radiusKm, setRadiusKm] = useState(3);
  const [specialty, setSpecialty] = useState('');
  const [saturdayOnly, setSaturdayOnly] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [lastFound, setLastFound] = useState<Found | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);
  const lastQuery = useRef<LastQuery | null>(null);
  const shouldRevealRef = useRef(false);
  const geoErrorId = useId();

  // 모바일에서는 결과가 검색 조건 아래에 있어 버튼을 눌러도 변화가 안 보인다.
  // 검색이 끝나면 결과 제목으로 포커스를 옮기고, 화면 밖이면 그 위치까지 스크롤한다.
  useEffect(() => {
    if (!shouldRevealRef.current || (status.kind !== 'success' && status.kind !== 'error')) return;
    shouldRevealRef.current = false;
    const heading = document.getElementById('results-heading');
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const { top } = heading.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight - 120)
      heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [status]);

  // 위치 권한이 없을 때 기준 위치 선택으로 바로 옮겨 갈 수 있게 포커스를 보낸다.
  const focusFirstPreset = () => document.getElementById(`origin-${presets[0].id}`)?.focus();

  async function runSearch({ qs, originLabel }: LastQuery) {
    shouldRevealRef.current = true;
    setStatus({ kind: 'loading' });
    try {
      const res = await fetch(`/api/clinics/search?${qs}`, { cache: 'no-store' });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const issues: { message: string }[] | undefined = body?.error?.issues;
        setStatus(
          res.status === 400 && issues
            ? { kind: 'error', message: issues.map(i => i.message).join(' '), isRetryable: false }
            : { kind: 'error', message: '검색 결과를 불러오지 못했습니다.', isRetryable: true }
        );
        return;
      }
      const found = { data: body as SearchResponse, originLabel };
      setLastFound(found);
      setStatus({ kind: 'success', ...found });
    } catch {
      setStatus({
        kind: 'error',
        message: '네트워크 오류로 검색 결과를 불러오지 못했습니다.',
        isRetryable: true,
      });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({
      radiusKm: String(radiusKm),
      saturdayOnly: String(saturdayOnly),
    });
    if (specialty) params.set('specialty', specialty);

    let originLabel: string;
    if (origin === CURRENT) {
      if (!('geolocation' in navigator)) {
        setGeoError('이 브라우저는 위치 기능을 지원하지 않습니다. 기준 위치를 골라 검색해 주세요.');
        focusFirstPreset();
        return;
      }
      const prev = status;
      setStatus({ kind: 'locating' });
      try {
        const pos = await getPosition();
        params.set('latitude', pos.coords.latitude.toFixed(6));
        params.set('longitude', pos.coords.longitude.toFixed(6));
        originLabel = '현재 위치';
        setGeoError(null);
      } catch (err) {
        const denied = (err as GeolocationPositionError).code === 1;
        setGeoError(
          denied
            ? `위치 권한이 거절되어 현재 위치를 쓸 수 없습니다. ${PICK_PRESET}`
            : `현재 위치를 확인하지 못했습니다. ${PICK_PRESET}`
        );
        setStatus(prev.kind === 'locating' ? { kind: 'idle' } : prev);
        focusFirstPreset();
        return;
      }
    } else {
      params.set('preset', origin);
      originLabel = presets.find(p => p.id === origin)?.label ?? origin;
      setGeoError(null);
    }

    lastQuery.current = { qs: params.toString(), originLabel };
    await runSearch(lastQuery.current);
  }

  const isBusy = status.kind === 'loading' || status.kind === 'locating';

  return (
    <>
      <form
        onSubmit={onSubmit}
        aria-label='지점 검색 조건'
        className='mt-8 border-y-2 border-ink py-6'
      >
        <div className='grid gap-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-12'>
          <fieldset aria-describedby={geoError ? geoErrorId : undefined}>
            <legend className='text-sm font-semibold'>기준 위치</legend>
            <div className='mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4'>
              <Choice
                name='origin'
                id={`origin-${CURRENT}`}
                isChecked={origin === CURRENT}
                onChange={() => setOrigin(CURRENT)}
                label='현재 위치'
              />
              {presets.map(p => (
                <Choice
                  key={p.id}
                  name='origin'
                  id={`origin-${p.id}`}
                  isChecked={origin === p.id}
                  onChange={() => setOrigin(p.id)}
                  label={p.label}
                />
              ))}
            </div>
            {geoError ? (
              <p
                id={geoErrorId}
                role='alert'
                className={cn(
                  'mt-3 border-l-4 border-danger bg-danger-soft',
                  'px-3 py-2 text-sm text-danger'
                )}
              >
                {geoError}
              </p>
            ) : (
              <p className='mt-2 text-xs leading-relaxed text-quiet'>
                검색을 시작할 위치입니다. 현재 위치는 브라우저 위치 권한이 필요합니다.
                강남·서울역·홍대 기준점은 같은 이름의 지점과 같은 자리라 그 지점이 0m로 나옵니다.
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend className='text-sm font-semibold'>반경</legend>
            <div className='mt-2 grid grid-cols-4 gap-2 lg:w-80'>
              {radiusOptions.map(r => (
                <Choice
                  key={r}
                  name='radiusKm'
                  id={`radius-${r}`}
                  isChecked={radiusKm === r}
                  onChange={() => setRadiusKm(r)}
                  label={`${r}km`}
                />
              ))}
            </div>
          </fieldset>
        </div>

        <div
          className={cn(
            'mt-6 grid gap-4',
            'sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end',
            'lg:grid-cols-[260px_auto_1fr]'
          )}
        >
          <div>
            <label htmlFor='specialty' className='text-sm font-semibold'>
              진료과
            </label>
            <select
              id='specialty'
              value={specialty}
              onChange={e => setSpecialty(e.target.value)}
              className='mt-2 block h-11 w-full border-2 border-line bg-white px-3 text-base'
            >
              <option value=''>전체 진료과</option>
              {specialties.map(s => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <label
            className={cn(
              'flex h-11 cursor-pointer items-center gap-3 px-3 text-sm font-semibold',
              'border-2 border-line has-checked:border-sat has-checked:bg-sat-soft'
            )}
          >
            <input
              type='checkbox'
              checked={saturdayOnly}
              onChange={e => setSaturdayOnly(e.target.checked)}
              className='size-5 accent-[#6b4d00]'
            />
            토요일 운영 지점만
          </label>

          <button
            type='submit'
            disabled={isBusy}
            className={cn(
              'h-12 px-8 text-base font-semibold text-white',
              'bg-signal hover:bg-signal-dark disabled:cursor-wait disabled:opacity-70',
              'sm:col-span-2 lg:col-span-1 lg:justify-self-end'
            )}
          >
            {status.kind === 'locating'
              ? '현재 위치 확인 중…'
              : status.kind === 'loading'
                ? '검색 중…'
                : '가까운 지점 검색'}
          </button>
        </div>
      </form>

      <section aria-labelledby='results-heading' aria-busy={isBusy} className='mt-10'>
        <ResultsHeader
          status={status}
          total={allClinics.length}
          onRetry={() => lastQuery.current && runSearch(lastQuery.current)}
        />
        <div className='mt-5 grid gap-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-12'>
          <div className='lg:order-2'>
            <div className='lg:sticky lg:top-6'>
              <SearchMap
                found={lastFound}
                allClinics={allClinics}
                activeId={activeId}
                onActive={setActiveId}
              />
            </div>
          </div>
          <div className='min-w-0 lg:order-1'>
            <ResultsBody
              status={status}
              allClinics={allClinics}
              activeId={activeId}
              onActive={setActiveId}
            />
          </div>
        </div>
      </section>
    </>
  );
}

function Choice(props: {
  name: string;
  id: string;
  isChecked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <label
      className={cn(
        'flex h-11 cursor-pointer items-center justify-center gap-2 px-2 text-sm font-medium',
        'border-2 border-line bg-white',
        'has-checked:border-ink has-checked:bg-ink has-checked:text-white'
      )}
    >
      <input
        id={props.id}
        type='radio'
        name={props.name}
        checked={props.isChecked}
        onChange={props.onChange}
        className={cn(
          'size-3.5 shrink-0 appearance-none rounded-full border-2 border-current',
          'checked:border-[4px] checked:bg-ink'
        )}
      />
      <span>{props.label}</span>
    </label>
  );
}

function SearchMap({
  found,
  allClinics,
  activeId,
  onActive,
}: {
  found: Found | null;
  allClinics: ListItem[];
  activeId: string | null;
  onActive: (id: string | null) => void;
}) {
  if (found) {
    const { query, results } = found.data;
    const rank = new Map(results.map((r, i) => [r.id, i + 1]));
    const points: MapPoint[] = allClinics.map(c => ({
      id: c.id,
      label: shortName(c.name),
      latitude: c.latitude,
      longitude: c.longitude,
      specialty: c.specialty,
      rank: rank.get(c.id),
      isDim: !rank.has(c.id),
      href: c.url,
    }));
    const area = `${found.originLabel}에서 ${query.radiusKm}km 안`;
    const title = `${area} 지점 ${results.length}곳의 위치 개략도`;
    const { latitude, longitude } = query.origin;
    const animateKey = [latitude, longitude, query.radiusKm, ...results.map(r => r.id)].join(',');
    return (
      <DistanceMap
        title={title}
        center={query.origin}
        halfKm={Math.max(query.radiusKm * 1.2, 1.4)}
        origin={{
          label: `${found.originLabel}(출발)`,
          latitude: query.origin.latitude,
          longitude: query.origin.longitude,
        }}
        radiusKm={query.radiusKm}
        points={points}
        activeId={activeId}
        onActiveChange={onActive}
        animateKey={animateKey}
      />
    );
  }
  // 검색 전: 지점 10곳 전체. 점이 몰린 곳은 라벨을 생략하고,
  // 목록에 마우스를 올리면 그 지점 이름이 뜬다.
  const lat0 = allClinics[0].latitude;
  const lon0 = allClinics[0].longitude;
  const xy = allClinics.map(c => offsetKm(c.latitude, c.longitude, lat0, lon0));
  const [minX, maxX] = [Math.min(...xy.map(p => p.x)), Math.max(...xy.map(p => p.x))];
  const [minY, maxY] = [Math.min(...xy.map(p => p.y)), Math.max(...xy.map(p => p.y))];
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const center = fromOffsetKm(cx, cy, lat0, lon0);
  const half = Math.max(maxX - minX, maxY - minY) / 2 + 1.5;
  return (
    <DistanceMap
      title='업폴 데모클리닉 지점 10곳의 위치 개략도'
      center={center}
      halfKm={half}
      points={allClinics.map(c => ({
        id: c.id,
        label: shortName(c.name),
        latitude: c.latitude,
        longitude: c.longitude,
        specialty: c.specialty,
        href: c.url,
      }))}
      activeId={activeId}
      onActiveChange={onActive}
      animateKey='overview'
      shouldSkipCrowdedLabels
    />
  );
}

function ResultsHeader({
  status,
  total,
  onRetry,
}: {
  status: Status;
  total: number;
  onRetry: () => void;
}) {
  if (status.kind === 'error') {
    return (
      <div role='alert' className='border-l-4 border-danger bg-danger-soft p-5'>
        <h2 id='results-heading' tabIndex={-1} className='font-semibold text-danger outline-none'>
          {status.message}
        </h2>
        {status.isRetryable ? (
          <>
            <p className='mt-1 text-sm'>
              잠시 후 다시 시도해 주세요. 계속 실패하면 기준 위치나 조건을 바꿔 검색해 보세요.
            </p>
            <button
              type='button'
              onClick={onRetry}
              className={cn(
                'mt-4 border-2 border-danger bg-white px-4 py-2',
                'text-sm font-semibold text-danger hover:bg-danger-soft'
              )}
            >
              다시 시도
            </button>
          </>
        ) : (
          <p className='mt-1 text-sm'>검색 조건을 확인해 주세요.</p>
        )}
      </div>
    );
  }
  if (status.kind === 'loading' || status.kind === 'locating') {
    return (
      <h2 id='results-heading' className='text-xl font-semibold' aria-live='polite'>
        {status.kind === 'locating'
          ? '현재 위치를 확인하는 중입니다…'
          : '가까운 지점을 찾는 중입니다…'}
      </h2>
    );
  }
  if (status.kind === 'success') {
    const { query, count } = status.data;
    return (
      <div>
        <h2
          id='results-heading'
          tabIndex={-1}
          className='scroll-mt-4 text-xl font-semibold outline-none'
          aria-live='polite'
        >
          {status.originLabel} 기준 {count > 0 ? `${count}곳, 가까운 순` : '조건에 맞는 지점 없음'}
        </h2>
        <ul className='mt-3 flex flex-wrap gap-2 text-sm' aria-label='적용한 조건'>
          <li className='bg-field px-2.5 py-1'>반경 {query.radiusKm}km</li>
          <li className='bg-field px-2.5 py-1'>{query.specialty ?? '전체 진료과'}</li>
          {query.saturdayOnly && (
            <li className='bg-sat-soft px-2.5 py-1 text-sat-ink'>토요일 운영</li>
          )}
        </ul>
      </div>
    );
  }
  return (
    <div>
      <h2 id='results-heading' className='text-xl font-semibold'>
        전체 지점 {total}곳
      </h2>
      <p className='mt-1 text-sm text-quiet'>
        검색하면 고른 위치에서 가까운 순으로 다시 정렬됩니다.
      </p>
    </div>
  );
}

function ResultsBody({
  status,
  allClinics,
  activeId,
  onActive,
}: {
  status: Status;
  allClinics: ListItem[];
  activeId: string | null;
  onActive: (id: string | null) => void;
}) {
  if (status.kind === 'error') return null;
  if (status.kind === 'loading' || status.kind === 'locating') {
    return (
      <ul className='divide-y divide-line border-y border-line' aria-hidden='true'>
        {[0, 1, 2].map(i => (
          <li key={i} className='flex animate-pulse gap-4 py-5'>
            <span className='size-11 shrink-0 bg-field' />
            <span className='h-11 flex-1 bg-field' />
          </li>
        ))}
      </ul>
    );
  }
  if (status.kind === 'success') {
    const { count, results } = status.data;
    if (count === 0) {
      return (
        <div className='border-2 border-dashed border-line p-6'>
          <p className='font-semibold'>조건에 맞는 지점이 없습니다.</p>
          <p className='mt-1 text-sm text-quiet'>
            반경을 넓히거나 진료과·토요일 조건을 바꿔 다시 검색해 보세요.
          </p>
        </div>
      );
    }
    return (
      <ol className='divide-y divide-line border-y border-line'>
        {results.map((item, i) => (
          <ClinicRow
            key={item.id}
            item={item}
            isActive={item.id === activeId}
            rank={i + 1}
            shouldShowDistance
            onActive={onActive}
          />
        ))}
      </ol>
    );
  }
  return (
    <ul className='divide-y divide-line border-y border-line'>
      {allClinics.map(item => (
        <ClinicRow key={item.id} item={item} isActive={item.id === activeId} onActive={onActive} />
      ))}
    </ul>
  );
}

function ClinicRow({
  item,
  rank,
  isActive,
  shouldShowDistance,
  onActive,
}: {
  item: ListItem;
  rank?: number;
  isActive: boolean;
  shouldShowDistance?: boolean;
  onActive: (id: string | null) => void;
}) {
  const { color, soft } = specialtyStyle(item.specialty);
  return (
    <li
      data-active={isActive || undefined}
      className={cn(
        'grid gap-x-3 px-3 py-5 transition-colors sm:gap-x-4',
        rank ? 'grid-cols-[44px_minmax(0,1fr)_auto]' : 'grid-cols-[minmax(0,1fr)_auto]',
        isActive && 'bg-signal-soft'
      )}
      onMouseEnter={() => onActive(item.id)}
      onMouseLeave={() => onActive(null)}
      onFocus={() => onActive(item.id)}
      onBlur={() => onActive(null)}
    >
      {rank && (
        <span
          aria-hidden='true'
          className='grid size-11 place-items-center text-lg font-bold text-white'
          style={{ background: color }}
        >
          {rank}
        </span>
      )}
      <div className='min-w-0'>
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <h3 className='text-lg font-semibold leading-snug'>
            <Link href={item.url} className='hover:text-signal hover:underline'>
              {shortName(item.name)}
            </Link>
          </h3>
          <span
            className='px-2 py-0.5 text-[13px] font-semibold'
            style={{ background: soft, color }}
          >
            {item.specialty}
          </span>
        </div>
        <ul className='mt-2 flex flex-wrap items-center gap-1.5 text-[13px] font-medium'>
          <li className='pr-1 text-quiet'>{item.district}</li>
          <li className='bg-field px-2 py-0.5'>평일 {item.weekdayHours}</li>
          <li
            className={cn(
              'px-2 py-0.5',
              item.saturdayOpen ? 'bg-sat-soft text-sat-ink' : 'bg-field text-quiet'
            )}
          >
            {item.saturdayOpen ? `토 ${item.saturdayHours}` : '토 휴무'}
          </li>
          <li className={cn('bg-field px-2 py-0.5', !item.parking && 'text-quiet')}>
            {item.parking ? '주차 가능' : '주차 불가'}
          </li>
        </ul>
      </div>
      {shouldShowDistance && (
        <p className='text-right text-lg font-bold text-signal sm:text-2xl'>
          <span className='sr-only'>거리 </span>
          {formatDistance(item.distanceKm)}
        </p>
      )}
    </li>
  );
}
