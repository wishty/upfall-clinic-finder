import { errorResponse, toSearchResponse } from '@/lib/api';
import { parseSearchParams, searchClinics } from '@/lib/search';

// GET /api/clinics/search?preset=gangnam&radiusKm=3&specialty=내과&saturdayOnly=true
// GET /api/clinics/search?latitude=37.49&longitude=127.02&radiusKm=5
export async function GET(request: Request) {
  // 요청 URL을 읽으므로 빌드 때 미리 만들지 않고 요청마다 실행된다.
  // try 밖에 둬야 Next.js가 이를 감지한다.
  const { searchParams } = new URL(request.url);
  try {
    const parsed = parseSearchParams(searchParams);
    if (!parsed.ok)
      return errorResponse(400, 'INVALID_QUERY', '검색 조건이 올바르지 않습니다.', parsed.issues);
    return Response.json(toSearchResponse(parsed.input, searchClinics(parsed.input)));
  } catch (err) {
    console.error('[api/clinics/search] unexpected error', err);
    return errorResponse(
      500,
      'INTERNAL',
      '일시적인 오류가 발생했습니다. 잠시 후 다시 시도해 주세요.'
    );
  }
}
