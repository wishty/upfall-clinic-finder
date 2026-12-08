"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import type { ListItem, SearchResponse } from "@/lib/api";
import { formatDistance } from "@/lib/format";

type Props = {
  presets: { id: string; label: string }[];
  specialties: string[];
  radiusOptions: number[];
  allClinics: ListItem[];
};

type Status =
  | { kind: "idle" }
  | { kind: "locating" }
  | { kind: "loading" }
  | { kind: "success"; data: SearchResponse; originLabel: string }
  | { kind: "error"; message: string; retryable: boolean };

type LastQuery = { qs: string; originLabel: string };

const CURRENT = "current";

function getPosition(): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) =>
    navigator.geolocation.getCurrentPosition(resolve, reject, { timeout: 10000, maximumAge: 60000 }),
  );
}

export function ClinicSearch({ presets, specialties, radiusOptions, allClinics }: Props) {
  const [origin, setOrigin] = useState(presets[0].id);
  const [radiusKm, setRadiusKm] = useState(3);
  const [specialty, setSpecialty] = useState("");
  const [saturdayOnly, setSaturdayOnly] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const [geoError, setGeoError] = useState<string | null>(null);
  const lastQuery = useRef<LastQuery | null>(null);
  const revealPending = useRef(false);
  const geoErrorId = useId();

  // 모바일에서는 결과가 긴 검색 폼 아래에 있어 버튼을 눌러도 변화가 안 보인다.
  // 검색이 끝나면 결과 제목으로 포커스를 옮기고, 화면 밖이면 그 위치까지 스크롤한다.
  useEffect(() => {
    if (!revealPending.current || (status.kind !== "success" && status.kind !== "error")) return;
    revealPending.current = false;
    const heading = document.getElementById("results-heading");
    if (!heading) return;
    heading.focus({ preventScroll: true });
    const { top } = heading.getBoundingClientRect();
    if (top < 0 || top > window.innerHeight - 120) heading.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [status]);

  // 위치 권한이 없을 때 기준 위치 선택으로 바로 옮겨 갈 수 있게 포커스를 보낸다.
  const focusFirstPreset = () => document.getElementById(`origin-${presets[0].id}`)?.focus();

  async function runSearch({ qs, originLabel }: LastQuery) {
    revealPending.current = true;
    setStatus({ kind: "loading" });
    try {
      const res = await fetch(`/api/clinics/search?${qs}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        const issues: { message: string }[] | undefined = body?.error?.issues;
        setStatus(
          res.status === 400 && issues
            ? { kind: "error", message: issues.map((i) => i.message).join(" "), retryable: false }
            : { kind: "error", message: "검색 결과를 불러오지 못했습니다.", retryable: true },
        );
        return;
      }
      setStatus({ kind: "success", data: body as SearchResponse, originLabel });
    } catch {
      setStatus({ kind: "error", message: "네트워크 오류로 검색 결과를 불러오지 못했습니다.", retryable: true });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams({ radiusKm: String(radiusKm), saturdayOnly: String(saturdayOnly) });
    if (specialty) params.set("specialty", specialty);

    let originLabel: string;
    if (origin === CURRENT) {
      if (!("geolocation" in navigator)) {
        setGeoError("이 브라우저는 위치 기능을 지원하지 않습니다. 기준 위치를 골라 검색해 주세요.");
        focusFirstPreset();
        return;
      }
      const prev = status;
      setStatus({ kind: "locating" });
      try {
        const pos = await getPosition();
        params.set("latitude", pos.coords.latitude.toFixed(6));
        params.set("longitude", pos.coords.longitude.toFixed(6));
        originLabel = "현재 위치";
        setGeoError(null);
      } catch (err) {
        const denied = (err as GeolocationPositionError).code === 1;
        setGeoError(
          denied
            ? "위치 권한이 거절되어 현재 위치를 쓸 수 없습니다. 기준 위치를 골라 다시 검색해 주세요."
            : "현재 위치를 확인하지 못했습니다. 기준 위치를 골라 다시 검색해 주세요.",
        );
        setStatus(prev.kind === "locating" ? { kind: "idle" } : prev);
        focusFirstPreset();
        return;
      }
    } else {
      params.set("preset", origin);
      originLabel = presets.find((p) => p.id === origin)?.label ?? origin;
      setGeoError(null);
    }

    lastQuery.current = { qs: params.toString(), originLabel };
    await runSearch(lastQuery.current);
  }

  const busy = status.kind === "loading" || status.kind === "locating";

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[340px_1fr] lg:items-start lg:gap-10">
      <form
        onSubmit={onSubmit}
        aria-label="지점 검색 조건"
        className="rounded-2xl border border-line bg-white p-5 shadow-sm lg:sticky lg:top-6"
      >
        <fieldset aria-describedby={geoError ? geoErrorId : undefined}>
          <legend className="text-sm font-semibold">기준 위치</legend>
          <div className="mt-2 grid gap-2">
            <OriginOption value={CURRENT} checked={origin === CURRENT} onChange={setOrigin} label="현재 위치" hint="브라우저 위치 권한이 필요합니다" />
            {presets.map((p) => (
              <OriginOption key={p.id} value={p.id} checked={origin === p.id} onChange={setOrigin} label={p.label} />
            ))}
          </div>
          {geoError && (
            <p id={geoErrorId} role="alert" className="mt-3 rounded-lg bg-danger-soft px-3 py-2 text-sm text-danger">
              {geoError}
            </p>
          )}
        </fieldset>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">반경</legend>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {radiusOptions.map((r) => (
              <label key={r} className="cursor-pointer">
                <input
                  type="radio"
                  name="radiusKm"
                  value={r}
                  checked={radiusKm === r}
                  onChange={() => setRadiusKm(r)}
                  className="peer sr-only"
                />
                <span className="block rounded-lg border border-line py-2 text-center text-sm font-medium peer-checked:border-brand peer-checked:bg-brand peer-checked:text-white peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand">
                  {r}km
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <div className="mt-5">
          <label htmlFor="specialty" className="text-sm font-semibold">
            진료과
          </label>
          <select
            id="specialty"
            value={specialty}
            onChange={(e) => setSpecialty(e.target.value)}
            className="mt-2 block w-full rounded-lg border border-line bg-white px-3 py-2.5 text-base"
          >
            <option value="">전체 진료과</option>
            {specialties.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>

        <label className="mt-5 flex cursor-pointer items-center gap-3 text-sm font-semibold">
          <input
            type="checkbox"
            checked={saturdayOnly}
            onChange={(e) => setSaturdayOnly(e.target.checked)}
            className="size-5 accent-brand"
          />
          토요일 운영 지점만
        </label>

        <button
          type="submit"
          disabled={busy}
          className="mt-6 w-full rounded-xl bg-brand px-4 py-3 text-base font-semibold text-white hover:bg-brand-dark disabled:cursor-wait disabled:opacity-70"
        >
          {status.kind === "locating" ? "현재 위치 확인 중…" : status.kind === "loading" ? "검색 중…" : "가까운 지점 검색"}
        </button>
      </form>

      <section aria-labelledby="results-heading" aria-busy={busy}>
        <Results status={status} allClinics={allClinics} onRetry={() => lastQuery.current && runSearch(lastQuery.current)} />
      </section>
    </div>
  );
}

function OriginOption(props: {
  value: string;
  checked: boolean;
  onChange: (v: string) => void;
  label: string;
  hint?: string;
}) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line px-3 py-2.5 has-checked:border-brand has-checked:bg-brand-soft">
      <input
        id={`origin-${props.value}`}
        type="radio"
        name="origin"
        value={props.value}
        checked={props.checked}
        onChange={() => props.onChange(props.value)}
        className="mt-1 size-4 accent-brand"
      />
      <span>
        <span className="block text-sm font-medium">{props.label}</span>
        {props.hint && <span className="block text-xs text-muted">{props.hint}</span>}
      </span>
    </label>
  );
}

function Results({ status, allClinics, onRetry }: { status: Status; allClinics: ListItem[]; onRetry: () => void }) {
  if (status.kind === "error") {
    return (
      <div role="alert" className="rounded-2xl border border-danger/30 bg-danger-soft p-5">
        <h2 id="results-heading" tabIndex={-1} className="font-semibold text-danger outline-none">
          {status.message}
        </h2>
        {status.retryable ? (
          <>
            <p className="mt-1 text-sm text-ink">잠시 후 다시 시도해 주세요. 계속 실패하면 기준 위치나 조건을 바꿔 검색해 보세요.</p>
            <button type="button" onClick={onRetry} className="mt-3 rounded-lg bg-white px-4 py-2 text-sm font-semibold text-danger ring-1 ring-danger/40 hover:bg-danger-soft">
              다시 시도
            </button>
          </>
        ) : (
          <p className="mt-1 text-sm text-ink">검색 조건을 확인해 주세요.</p>
        )}
      </div>
    );
  }

  if (status.kind === "loading" || status.kind === "locating") {
    return (
      <div>
        <h2 id="results-heading" className="text-lg font-semibold" aria-live="polite">
          {status.kind === "locating" ? "현재 위치를 확인하는 중입니다…" : "가까운 지점을 찾는 중입니다…"}
        </h2>
        <ul className="mt-4 grid gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <li key={i} className="h-28 animate-pulse rounded-2xl bg-white/70 ring-1 ring-line" />
          ))}
        </ul>
      </div>
    );
  }

  if (status.kind === "success") {
    const { query, count, results } = status.data;
    const conditions = [`${query.radiusKm}km 이내`, query.specialty ?? "전체 진료과", ...(query.saturdayOnly ? ["토요일 운영"] : [])].join(" · ");
    return (
      <div>
        <h2 id="results-heading" tabIndex={-1} className="scroll-mt-4 text-lg font-semibold outline-none" aria-live="polite">
          {status.originLabel} 기준 {count > 0 ? `${count}곳, 가까운 순` : "조건에 맞는 지점 없음"}
        </h2>
        <p className="mt-1 text-sm text-muted">{conditions}</p>
        {count === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center">
            <p className="font-medium">조건에 맞는 지점이 없습니다.</p>
            <p className="mt-1 text-sm text-muted">반경을 넓히거나 진료과·토요일 조건을 바꿔 다시 검색해 보세요.</p>
          </div>
        ) : (
          <ol className="mt-4 grid gap-3">
            {results.map((item, i) => (
              <ClinicCard key={item.id} item={item} rank={i + 1} showDistance />
            ))}
          </ol>
        )}
      </div>
    );
  }

  return (
    <div>
      <h2 id="results-heading" className="text-lg font-semibold">
        전체 지점 {allClinics.length}곳
      </h2>
      <p className="mt-1 text-sm text-muted">검색하면 고른 위치에서 가까운 순으로 다시 정렬됩니다.</p>
      <ul className="mt-4 grid gap-3">
        {allClinics.map((item) => (
          <ClinicCard key={item.id} item={item} />
        ))}
      </ul>
    </div>
  );
}

function ClinicCard({ item, rank, showDistance }: { item: ListItem; rank?: number; showDistance?: boolean }) {
  return (
    <li className="rounded-2xl border border-line bg-white p-4 shadow-sm lg:p-5">
      <div className="flex items-start justify-between gap-3">
        <h3 className="text-base font-semibold lg:text-lg">
          {rank && <span className="mr-2 text-brand">{rank}</span>}
          <Link href={item.url} className="underline-offset-4 hover:underline">
            {item.name}
          </Link>
        </h3>
        {showDistance && (
          <span className="shrink-0 rounded-full bg-brand-soft px-3 py-1 text-sm font-semibold text-brand-dark">
            {formatDistance(item.distanceKm)}
          </span>
        )}
      </div>
      <p className="mt-1 text-sm text-muted">{item.address}</p>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-sm sm:grid-cols-4">
        <div>
          <dt className="text-muted">진료과</dt>
          <dd className="font-medium">{item.specialty}</dd>
        </div>
        <div>
          <dt className="text-muted">평일</dt>
          <dd className="font-medium">{item.weekdayHours}</dd>
        </div>
        <div>
          <dt className="text-muted">토요일</dt>
          <dd className="font-medium">{item.saturdayOpen ? item.saturdayHours : "휴무"}</dd>
        </div>
        <div>
          <dt className="text-muted">주차</dt>
          <dd className="font-medium">{item.parking ? "가능" : "불가"}</dd>
        </div>
      </dl>
    </li>
  );
}
