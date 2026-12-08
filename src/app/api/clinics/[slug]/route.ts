import { getClinicBySlug } from "@/lib/clinics";
import { errorResponse, toDetail } from "@/lib/api";

// GET /api/clinics/c01
export async function GET(_request: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const clinic = getClinicBySlug(slug);
  if (!clinic) return errorResponse(404, "NOT_FOUND", "해당 지점을 찾을 수 없습니다.");
  return Response.json(toDetail(clinic));
}
