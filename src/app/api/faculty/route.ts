import { ok, route } from "@/lib/api";
import { listFaculty } from "@/services/content";

export const GET = route(async () => {
  const faculty = await listFaculty();
  return ok(faculty);
});
