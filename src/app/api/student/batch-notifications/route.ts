import { z } from "zod";
import { connectDB } from "@/lib/db";
import { assertObjectId, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { BatchNotification } from "@/models/BatchNotification";
import type { BatchNotificationDTO } from "@/types";

const patchSchema = z.object({
  id: z.string().optional(),
  all: z.boolean().optional(),
});

export const GET = route(async () => {
  const student = await requireStudent();
  await connectDB();

  const [items, unread] = await Promise.all([
    BatchNotification.find({ studentId: student.id }).sort({ createdAt: -1 }).limit(30).lean(),
    BatchNotification.countDocuments({ studentId: student.id, isRead: false }),
  ]);

  return ok({ items: serialize<BatchNotificationDTO[]>(items), unread });
});

export const PATCH = route(async (req) => {
  const student = await requireStudent();
  const data = await parseBody(req, patchSchema);
  await connectDB();

  if (data.all) {
    await BatchNotification.updateMany({ studentId: student.id, isRead: false }, { $set: { isRead: true } });
  } else if (data.id) {
    assertObjectId(data.id, "Notification");
    await BatchNotification.updateOne({ _id: data.id, studentId: student.id }, { $set: { isRead: true } });
  }

  const unread = await BatchNotification.countDocuments({ studentId: student.id, isRead: false });
  return ok({ unread });
});
