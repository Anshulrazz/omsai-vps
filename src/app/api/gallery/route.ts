import { ok, route } from "@/lib/api";
import { listGallery } from "@/services/content";

export const GET = route(async (req) => {
  const category = req.nextUrl.searchParams.get("category") ?? undefined;
  const items = await listGallery(category);
  return ok(items);
});
