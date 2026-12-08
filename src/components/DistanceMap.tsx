import { offsetKm } from '@/lib/plot';
import { specialtyStyle } from '@/lib/specialty';

export type MapPoint = {
  id: string;
  label?: string;
  latitude: number;
  longitude: number;
  specialty: string;
  rank?: number;
  isDim?: boolean;
};

type Props = {
  title: string;
  center: { latitude: number; longitude: number };
  halfKm: number;
  points: MapPoint[];
  origin?: { label: string; latitude: number; longitude: number };
  radiusKm?: number;
  landmarks?: { label: string; latitude: number; longitude: number }[];
  activeId?: string | null;
  animateKey?: string;
};

const SIZE = 600;
const MID = SIZE / 2;
const FONT = 21;

type Box = { x1: number; y1: number; x2: number; y2: number };
type Placed = { x: number; y: number; anchor: 'start' | 'end' | 'middle' };

const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;

/** 라벨을 점의 오른쪽·왼쪽·위·아래 중 다른 점·라벨과 겹치지 않는 자리에 놓는다. */
function placeLabel(text: string, X: number, Y: number, r: number, taken: Box[]): Placed {
  const w = text.length * FONT * 0.98;
  const h = FONT + 4;
  const candidates: (Placed & { box: Box })[] = [
    {
      x: X + r + 6,
      y: Y + 7,
      anchor: 'start',
      box: { x1: X + r + 4, y1: Y - h / 2, x2: X + r + 8 + w, y2: Y + h / 2 },
    },
    {
      x: X - r - 6,
      y: Y + 7,
      anchor: 'end',
      box: { x1: X - r - 8 - w, y1: Y - h / 2, x2: X - r - 4, y2: Y + h / 2 },
    },
    {
      x: X,
      y: Y - r - 8,
      anchor: 'middle',
      box: { x1: X - w / 2, y1: Y - r - 8 - h, x2: X + w / 2, y2: Y - r - 6 },
    },
    {
      x: X,
      y: Y + r + FONT + 4,
      anchor: 'middle',
      box: { x1: X - w / 2, y1: Y + r + 2, x2: X + w / 2, y2: Y + r + 4 + h },
    },
  ];
  const inside = (b: Box) => b.x1 >= 2 && b.x2 <= SIZE - 2 && b.y1 >= 2 && b.y2 <= SIZE - 2;
  const pick =
    candidates.find(c => inside(c.box) && !taken.some(t => overlaps(c.box, t))) ??
    candidates.find(c => inside(c.box)) ??
    candidates[0];
  taken.push(pick.box);
  return pick;
}

/** 좌표로 직접 그린 거리 개략도. 외부 지도 없이 기준점·반경·지점 위치 관계만 보여 준다. */
export function DistanceMap({
  title,
  center,
  halfKm,
  points,
  origin,
  radiusKm,
  landmarks = [],
  activeId,
  animateKey,
}: Props) {
  const k = MID / halfKm; // 1km당 픽셀
  const at = (lat: number, lon: number) => {
    const { x, y } = offsetKm(lat, lon, center.latitude, center.longitude);
    return { X: MID + x * k, Y: MID + y * k };
  };
  const step = halfKm <= 6 ? 1 : 2;
  const lines: number[] = [];
  for (let d = step; d <= halfKm + step; d += step) lines.push(d, -d);
  const legend = [...new Set(points.filter(p => !p.isDim).map(p => p.specialty))].sort();
  const titleId = `map-${animateKey ?? 'static'}-title`;

  const o = origin && { ...at(origin.latitude, origin.longitude), label: origin.label };
  const marks = landmarks.map(l => ({ ...at(l.latitude, l.longitude), label: l.label }));
  const dots = points
    .map(pt => {
      const p = at(pt.latitude, pt.longitude);
      const isActive = pt.id === activeId;
      return { pt, ...p, isActive, r: pt.isDim ? 7 : isActive ? 20 : 16 };
    })
    .filter(({ X, Y }) => X > -20 && X < SIZE + 20 && Y > -20 && Y < SIZE + 20);

  // 점과 표식이 차지한 자리를 먼저 막고,
  // 중요한 순서(기준점 → 순위 → 기준 위치 → 나머지)로 라벨을 놓는다.
  const taken: Box[] = [
    ...dots.map(({ X, Y, r }) => ({ x1: X - r, y1: Y - r, x2: X + r, y2: Y + r })),
    ...marks.map(({ X, Y }) => ({ x1: X - 9, y1: Y - 9, x2: X + 9, y2: Y + 9 })),
    ...(o ? [{ x1: o.X - 12, y1: o.Y - 12, x2: o.X + 12, y2: o.Y + 12 }] : []),
  ];
  const originLabel = o && placeLabel(o.label, o.X, o.Y, 12, taken);
  const labelOf = new Map<string, Placed>();
  [...dots]
    .filter(d => d.pt.label && !d.pt.isDim)
    .sort(
      (a, b) => Number(b.isActive) - Number(a.isActive) || (a.pt.rank ?? 99) - (b.pt.rank ?? 99)
    )
    .forEach(d => labelOf.set(d.pt.id, placeLabel(d.pt.label!, d.X, d.Y, d.r, taken)));
  const markLabels = marks.map(m => placeLabel(m.label, m.X, m.Y, 9, taken));

  return (
    <figure className='map'>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role='img'
        aria-labelledby={titleId}
        className='block h-auto w-full'
      >
        <title id={titleId}>{title}</title>
        <rect width={SIZE} height={SIZE} fill='var(--color-field)' />
        <g stroke='var(--color-grid)' strokeWidth='1'>
          {[0, ...lines].map(d => (
            <g key={d}>
              <line x1={MID + d * k} x2={MID + d * k} y1={0} y2={SIZE} />
              <line y1={MID + d * k} y2={MID + d * k} x1={0} x2={SIZE} />
            </g>
          ))}
        </g>

        <g key={animateKey} className='map-reveal'>
          {o && radiusKm && (
            <circle
              cx={o.X}
              cy={o.Y}
              r={radiusKm * k}
              fill='var(--color-signal-soft)'
              stroke='var(--color-signal)'
              strokeWidth='2'
              strokeDasharray='6 6'
            />
          )}

          {[...dots]
            .sort(
              (a, b) =>
                Number(!a.pt.isDim) - Number(!b.pt.isDim) || Number(a.isActive) - Number(b.isActive)
            )
            .map(({ pt, X, Y, r, isActive }) => {
              if (pt.isDim)
                return (
                  <circle
                    key={pt.id}
                    cx={X}
                    cy={Y}
                    r={r}
                    fill='#fff'
                    stroke='var(--color-quiet)'
                    strokeWidth='3'
                  />
                );
              const { color } = specialtyStyle(pt.specialty);
              return (
                <g key={pt.id}>
                  {isActive && (
                    <circle cx={X} cy={Y} r={r + 8} fill='none' stroke={color} strokeWidth='3' />
                  )}
                  <circle cx={X} cy={Y} r={r} fill={color} stroke='#fff' strokeWidth='3' />
                  {pt.rank !== undefined && (
                    <text x={X} y={Y + 7} textAnchor='middle' className='map-rank'>
                      {pt.rank}
                    </text>
                  )}
                </g>
              );
            })}

          {marks.map(m => (
            <rect
              key={m.label}
              x={m.X - 8}
              y={m.Y - 8}
              width='16'
              height='16'
              fill='var(--color-ink)'
              stroke='#fff'
              strokeWidth='3'
            />
          ))}

          {o && (
            <circle
              cx={o.X}
              cy={o.Y}
              r='10'
              fill='var(--color-ink)'
              stroke='#fff'
              strokeWidth='4'
            />
          )}

          {dots.map(({ pt, isActive }) => {
            const l = labelOf.get(pt.id);
            return l ? (
              <text
                key={pt.id}
                x={l.x}
                y={l.y}
                textAnchor={l.anchor}
                className={isActive ? 'map-label map-label-strong' : 'map-label'}
              >
                {pt.label}
              </text>
            ) : null;
          })}
          {marks.map((m, i) => (
            <text
              key={m.label}
              x={markLabels[i].x}
              y={markLabels[i].y}
              textAnchor={markLabels[i].anchor}
              className='map-label map-label-strong'
            >
              {m.label}
            </text>
          ))}
          {o && originLabel && (
            <text
              x={originLabel.x}
              y={originLabel.y}
              textAnchor={originLabel.anchor}
              className='map-label map-label-strong'
            >
              {o.label}
            </text>
          )}
        </g>

        <g transform={`translate(24 ${SIZE - 30})`}>
          <line x1='0' x2={k} y1='0' y2='0' stroke='var(--color-ink)' strokeWidth='4' />
          <line x1='0' x2='0' y1='-8' y2='8' stroke='var(--color-ink)' strokeWidth='3' />
          <line x1={k} x2={k} y1='-8' y2='8' stroke='var(--color-ink)' strokeWidth='3' />
          <text x={k + 10} y='7' className='map-label'>
            1 km
          </text>
        </g>
      </svg>
      <figcaption className='mt-2 grid gap-1.5 text-xs text-quiet'>
        {legend.length > 1 && (
          <ul className='flex flex-wrap gap-x-3 gap-y-1' aria-label='점 색의 뜻'>
            {legend.map(s => (
              <li key={s} className='flex items-center gap-1.5'>
                <span
                  aria-hidden='true'
                  className='size-2.5 rounded-full'
                  style={{ background: specialtyStyle(s).color }}
                />
                {s}
              </li>
            ))}
          </ul>
        )}
        <span>좌표로 그린 거리 개략도입니다. 실제 지도가 아닙니다.</span>
      </figcaption>
    </figure>
  );
}
