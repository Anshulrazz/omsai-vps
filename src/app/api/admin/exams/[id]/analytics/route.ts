import { connectDB } from "@/lib/db";
import { assertObjectId, ok, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { getExamAnalytics } from "@/services/exam-analytics";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  await requireAdmin();
  const { id } = await ctx.params;
  assertObjectId(id, "Examination");
  await connectDB();

  const analytics = await getExamAnalytics(id);
  return ok(analytics);
});
