import { connectDB } from "@/lib/db";
import { getPagination, ok, pageMeta, route } from "@/lib/api";
import { requireAdmin } from "@/lib/auth/session";
import { ENQUIRY_STATUSES } from "@/lib/site";
import { escapeRegex, serialize } from "@/lib/utils";
import { Enquiry } from "@/models/Enquiry";
import type { EnquiryDTO } from "@/types";

export const GET = route(async (req) => {
  await requireAdmin();
  await connectDB();

  const sp = req.nextUrl.searchParams;
  const { page, limit, skip } = getPagination(sp);
  const filter: Record<string, unknown> = {};

  const status = sp.get("status");
  if (status && (ENQUIRY_STATUSES as readonly string[]).includes(status)) {
    filter.status = status;
  }

  const q = sp.get("q")?.trim();
  if (q) {
    const rx = new RegExp(escapeRegex(q.slice(0, 80)), "i");
    filter.$or = [{ fullName: rx }, { email: rx }, { phone: rx }, { subject: rx }, { courseInterested: rx }];
  }

  const [items, total] = await Promise.all([
    Enquiry.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Enquiry.countDocuments(filter),
  ]);

  return ok(serialize<EnquiryDTO[]>(items), { meta: pageMeta(page, limit, total) });
});
