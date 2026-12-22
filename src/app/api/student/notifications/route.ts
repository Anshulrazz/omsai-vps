import { z } from "zod";
import { connectDB } from "@/lib/db";
import { assertObjectId, ok, parseBody, route } from "@/lib/api";
import { requireUser } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { Notification } from "@/models/Notification";
import type { NotificationDTO } from "@/types";

const patchSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});

export const GET = route(async () => {
  const user = await requireUser();
  await connectDB();
  const [items, unread] = await Promise.all([
    Notification.find({ userId: user.id }).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ userId: user.id, read: false }),
  ]);
  return ok({ items: serialize<NotificationDTO[]>(items), unread });
});

export const PATCH = route(async (req) => {
  const user = await requireUser();
  const data = await parseBody(req, patchSchema);
  await connectDB();

  if (data.all) {
    await Notification.updateMany({ userId: user.id, read: false }, { $set: { read: true } });
  } else if (data.id) {
    assertObjectId(data.id, "Notification");
    await Notification.updateOne({ _id: data.id, userId: user.id }, { $set: { read: true } });
  }

  const unread = await Notification.countDocuments({ userId: user.id, read: false });
  return ok({ unread });
});
