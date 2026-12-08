import Link from "next/link";

export default function NotFound() {
  return (
    <div className="rounded-2xl border border-line bg-white p-8 text-center">
      <h1 className="text-xl font-bold">찾는 지점이 없습니다</h1>
      <p className="mt-2 text-muted">주소가 바뀌었거나 없는 지점입니다.</p>
      <Link href="/" className="mt-5 inline-block rounded-xl bg-brand px-5 py-2.5 font-semibold text-white hover:bg-brand-dark">
        지점 찾기로 가기
      </Link>
    </div>
  );
}
