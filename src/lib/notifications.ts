import "server-only";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";

export async function notifyAdmins(params: {
  title: string;
  message: string;
  type?: "info" | "success" | "warning";
  link?: string;
}) {
  try {
    const admins = await User.find({ role: "admin", status: "active" }).select("_id").lean();
    if (!admins.length) return;
    await Notification.insertMany(
      admins.map((adm) => ({
        userId: adm._id,
        title: params.title.slice(0, 160),
        message: params.message.slice(0, 1000),
        type: params.type ?? "info",
        link: params.link ?? "/admin/dashboard",
        read: false,
      })),
    );
  } catch (err) {
    console.warn("[notifyAdmins] failed:", (err as Error).message);
  }
}
