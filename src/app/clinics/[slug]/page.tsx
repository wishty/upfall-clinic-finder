import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CLINICS, getClinicBySlug } from "@/lib/clinics";
import { describeClinic, formatHours, parkingLabel } from "@/lib/format";
import { clinicJsonLd, serializeJsonLd } from "@/lib/jsonld";
import { clinicPath } from "@/lib/site";

// 10개 지점 상세를 빌드 때 정적 HTML로 만든다(JS 실행 전에도 내용이 보이게).
// 그 밖의 경로(/clinics/c99 등)는 렌더링하지 않고 바로 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return CLINICS.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/clinics/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) return {};
  return {
    title: { absolute: `${clinic.name} · ${clinic.specialty} 운영시간·주차 안내` },
    description: describeClinic(clinic),
    alternates: { canonical: clinicPath(clinic.slug) },
  };
}

export default async function ClinicPage({ params }: PageProps<"/clinics/[slug]">) {
  const { slug } = await params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) notFound();

  const { weekdays, saturday, sunday } = clinic.openingHours;
  const others = CLINICS.filter((c) => c.id !== clinic.id);

  return (
    <article>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(clinicJsonLd(clinic)) }} />

      <nav aria-label="현재 위치" className="text-sm text-muted">
        <ol className="flex flex-wrap gap-1">
          <li>
            <Link href="/" className="text-brand hover:underline">
              지점 찾기
            </Link>
            <span aria-hidden="true"> › </span>
          </li>
          <li aria-current="page">{clinic.name}</li>
        </ol>
      </nav>

      <h1 className="mt-3 text-2xl font-bold tracking-tight lg:text-3xl">{clinic.name}</h1>
      <p className="mt-2 text-sm text-warn">과제용 가상 의료기관입니다. 실제 진료·예약 안내가 아닙니다.</p>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_360px] lg:items-start lg:gap-10">
        <div className="grid gap-6">
          <section aria-labelledby="info" className="rounded-2xl border border-line bg-white p-5 lg:p-6">
            <h2 id="info" className="text-lg font-semibold">기본 정보</h2>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-[120px_1fr]">
              <dt className="text-muted">주소</dt>
              <dd className="font-medium">{clinic.address.display}</dd>
              <dt className="text-muted">진료과</dt>
              <dd className="font-medium">{clinic.specialty}</dd>
              <dt className="text-muted">주차</dt>
              <dd className="font-medium">{parkingLabel(clinic.parking)}</dd>
              <dt className="text-muted">좌표(계산용)</dt>
              <dd className="font-medium">
                위도 {clinic.latitude}, 경도 {clinic.longitude}
              </dd>
            </dl>
          </section>

          <section aria-labelledby="hours" className="rounded-2xl border border-line bg-white p-5 lg:p-6">
            <h2 id="hours" className="text-lg font-semibold">운영시간</h2>
            <table className="mt-4 w-full text-sm">
              <caption className="sr-only">{clinic.name} 요일별 운영시간</caption>
              <tbody className="divide-y divide-line">
                <HoursRow day="평일(월–금)" value={formatHours(weekdays)} />
                <HoursRow day="토요일" value={formatHours(saturday)} />
                <HoursRow day="일요일" value={formatHours(sunday)} />
              </tbody>
            </table>
          </section>

          <section aria-labelledby="faq" className="rounded-2xl border border-line bg-white p-5 lg:p-6">
            <h2 id="faq" className="text-lg font-semibold">자주 묻는 질문</h2>
            <div className="mt-4 grid gap-4">
              {clinic.faq.map((f) => (
                <div key={f.question}>
                  <h3 className="font-semibold">Q. {f.question}</h3>
                  <p className="mt-1 text-sm">A. {f.answer}</p>
                </div>
              ))}
            </div>
          </section>

          <p className="text-xs text-muted">
            정보 기준일 {clinic.updatedAt} · 출처 {clinic.source}
          </p>
        </div>

        <aside aria-labelledby="others" className="rounded-2xl border border-line bg-white p-5 lg:sticky lg:top-6">
          <h2 id="others" className="text-base font-semibold">다른 지점</h2>
          <ul className="mt-3 grid gap-1 text-sm">
            {others.map((c) => (
              <li key={c.id}>
                <Link href={clinicPath(c.slug)} className="flex justify-between gap-2 rounded px-2 py-1.5 hover:bg-brand-soft">
                  <span>{c.name}</span>
                  <span className="shrink-0 text-muted">{c.specialty}</span>
                </Link>
              </li>
            ))}
          </ul>
        </aside>
      </div>
    </article>
  );
}

function HoursRow({ day, value }: { day: string; value: string }) {
  return (
    <tr>
      <th scope="row" className="py-2.5 text-left font-normal text-muted">
        {day}
      </th>
      <td className={`py-2.5 text-right font-semibold ${value === "휴무" ? "text-muted" : ""}`}>{value}</td>
    </tr>
  );
}
