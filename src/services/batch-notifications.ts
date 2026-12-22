import "server-only";
import { sendBatchNotificationEmail } from "@/lib/email";
import { BatchNotification, type BATCH_NOTIFICATION_TYPES } from "@/models/BatchNotification";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";

type BatchNotifType = (typeof BATCH_NOTIFICATION_TYPES)[number];

export async function notifyStudentBatchEvent(params: {
  studentId: string;
  title: string;
  message: string;
  notificationType: BatchNotifType;
  skipEmail?: boolean;
}) {
  try {
    await Promise.all([
      BatchNotification.create({
        studentId: params.studentId,
        title: params.title.slice(0, 160),
        message: params.message.slice(0, 1000),
        notificationType: params.notificationType,
      }),
      Notification.create({
        userId: params.studentId,
        title: params.title.slice(0, 160),
        message: params.message.slice(0, 1000),
        type: params.notificationType === "batch_removed" ? "warning" : "info",
        link: "/student/dashboard",
      }),
    ]);

    if (!params.skipEmail) {
      const student = await User.findById(params.studentId).select("fullName email").lean();
      if (student?.email) {
        sendBatchNotificationEmail(student.email, student.fullName, params.title, params.message).catch(() => {});
      }
    }
  } catch (err) {
    console.error("[batch-notify] failed:", (err as Error).message);
  }
}
