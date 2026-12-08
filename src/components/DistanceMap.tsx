import { offsetKm } from '@/lib/plot';
import { specialtyStyle } from '@/lib/specialty';

export type MapPoint = {
  id: string;
  label?: string;
  latitude: number;
  longitude: number;
  specialty: string;
  href?: string;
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
  activeId?: string | null;
  animateKey?: string;
  /** 빈자리가 없으면 라벨을 생략한다(점이 몰린 전체 보기용). */
  shouldSkipCrowdedLabels?: boolean;
  /** 점에 마우스를 올리고 뗄 때(목록 강조와 맞추는 용도) */
  onActiveChange?: (id: string | null) => void;
};

const SIZE = 600;
const MID = SIZE / 2;
const FONT = 21;

type Box = { x1: number; y1: number; x2: number; y2: number };
type Placed = { x: number; y: number; anchor: 'start' | 'end' | 'middle' };

const overlaps = (a: Box, b: Box) => a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
const inside = (b: Box) => b.x1 >= 2 && b.x2 <= SIZE - 2 && b.y1 >= 2 && b.y2 <= SIZE - 2;

/** 라벨을 점의 오른쪽·왼쪽·위·아래 중 다른 점·라벨과 겹치지 않는 자리에 놓는다. */
function placeLabel(
  text: string,
  { X, Y, r }: { X: number; Y: number; r: number },
  taken: Box[],
  isOptional = false
): Placed | null {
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
  const free = candidates.find(c => inside(c.box) && !taken.some(t => overlaps(c.box, t)));
  if (!free && isOptional) return null;
  const pick = free ?? candidates.find(c => inside(c.box)) ?? candidates[0];
  taken.push(pick.box);
  return pick;
}

/** 점에 마우스를 올리면 뜨는 글: "교대점 · 치과", 조건 밖이면 표시 */
const tooltipOf = (pt: MapPoint) =>
  [pt.rank ? `${pt.rank}위` : null, pt.label ?? pt.id, pt.specialty, pt.isDim ? '조건 밖' : null]
    .filter(Boolean)
    .join(' · ');

/** 점과 라벨을 지점 상세로 가는 링크로 감싼다. 목록에 같은 링크가 있어 Tab 순서에서는 뺀다. */
function MaybeLink({
  href,
  label,
  onHover,
  children,
}: {
  href?: string;
  label: string;
  onHover?: (isOver: boolean) => void;
  children: React.ReactNode;
}) {
  const hover = onHover && {
    onMouseEnter: () => onHover(true),
    onMouseLeave: () => onHover(false),
  };
  if (!href) return <g {...hover}>{children}</g>;
  return (
    <a href={href} tabIndex={-1} aria-label={`${label} 상세 보기`} className='map-link' {...hover}>
      {children}
    </a>
  );
}

/** 좌표로 직접 그린 거리 개략도. 외부 지도 없이 기준점·반경·지점 위치 관계만 보여 준다. */
export function DistanceMap({
  title,
  center,
  halfKm,
  points,
  origin,
  radiusKm,
  activeId,
  animateKey,
  shouldSkipCrowdedLabels = false,
  onActiveChange,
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

  const o = origin && { ...at(origin.latitude, origin.longitude), r: 12, label: origin.label };
  const dots = points
    .map(pt => {
      const p = at(pt.latitude, pt.longitude);
      const isActive = pt.id === activeId;
      return { pt, ...p, isActive, r: pt.isDim ? 7 : isActive ? 20 : 16 };
    })
    .filter(({ X, Y }) => X > -20 && X < SIZE + 20 && Y > -20 && Y < SIZE + 20);

  // 점이 차지한 자리를 먼저 막고, 중요한 순서(출발점 → 강조 → 순위)로 라벨을 놓는다.
  const taken: Box[] = [
    ...dots.map(({ X, Y, r }) => ({ x1: X - r, y1: Y - r, x2: X + r, y2: Y + r })),
    ...(o ? [{ x1: o.X - o.r, y1: o.Y - o.r, x2: o.X + o.r, y2: o.Y + o.r }] : []),
  ];
  const originLabel = o && placeLabel(o.label, o, taken);
  const labelOf = new Map<string, Placed>();
  for (const d of [...dots]
    .filter(d => d.pt.label && !d.pt.isDim)
    .sort(
      (a, b) => Number(b.isActive) - Number(a.isActive) || (a.pt.rank ?? 99) - (b.pt.rank ?? 99)
    )) {
    const placed = placeLabel(d.pt.label ?? '', d, taken, shouldSkipCrowdedLabels && !d.isActive);
    if (placed) labelOf.set(d.pt.id, placed);
  }

  return (
    <figure className='map'>
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        role='group'
        aria-label={title}
        className='block h-auto w-full'
      >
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
              const { color } = specialtyStyle(pt.specialty);
              const label = labelOf.get(pt.id);
              return (
                <MaybeLink
                  key={pt.id}
                  href={pt.href}
                  label={pt.label ?? pt.id}
                  onHover={onActiveChange && (isOver => onActiveChange(isOver ? pt.id : null))}
                >
                  <title>{tooltipOf(pt)}</title>
                  {isActive && (
                    <circle cx={X} cy={Y} r={r + 8} fill='none' stroke={color} strokeWidth='3' />
                  )}
                  <circle
                    cx={X}
                    cy={Y}
                    r={r}
                    className='map-dot'
                    fill={pt.isDim ? '#fff' : color}
                    stroke={pt.isDim ? 'var(--color-quiet)' : '#fff'}
                    strokeWidth='3'
                  />
                  {pt.rank !== undefined && (
                    <text x={X} y={Y + 7} textAnchor='middle' className='map-rank'>
                      {pt.rank}
                    </text>
                  )}
                  {label && (
                    <text
                      x={label.x}
                      y={label.y}
                      textAnchor={label.anchor}
                      className={isActive ? 'map-label map-label-strong' : 'map-label'}
                    >
                      {pt.label}
                    </text>
                  )}
                </MaybeLink>
              );
            })}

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
        <span>
          좌표로 그린 거리 개략도입니다. 점을 누르면 지점 상세로 갑니다. 실제 지도가 아닙니다.
        </span>
      </figcaption>
    </figure>
  );
}
