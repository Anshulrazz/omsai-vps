import { connectDB } from "@/lib/db";
import { Errors, getClientIp, ok, parseBody, route } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { sendEnquiryNotification } from "@/lib/email";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { enquirySchema } from "@/lib/validations";
import { Enquiry } from "@/models/Enquiry";

export const POST = route(async (req) => {
  const ip = getClientIp(req);
  const rl = rateLimit(`enquiry:${ip}`, 8, 15 * 60_000);
  if (!rl.allowed) throw Errors.tooMany(rl.retryAfter);

  const data = await parseBody(req, enquirySchema);

  // Silent discard if honeypot field is filled by automated spam
  if (data.website) {
    return ok({ submitted: true }, { message: "Thank you. Your enquiry has been received." });
  }

  await connectDB();
  const user = await getCurrentUser();

  const enquiry = await Enquiry.create({
    fullName: data.fullName,
    email: data.email,
    phone: data.phone,
    courseInterested: data.courseInterested,
    subject: data.subject,
    message: data.message,
    source: data.source,
    userId: user?.id ?? null,
    status: "pending",
  });

  sendEnquiryNotification({
    fullName: enquiry.fullName,
    phone: enquiry.phone,
    email: enquiry.email,
    courseInterested: enquiry.courseInterested,
    subject: enquiry.subject,
    message: enquiry.message,
  }).catch(() => {});

  notifyAdmins({
    title: `New enquiry from ${enquiry.fullName}`,
    message: `${enquiry.courseInterested ? `${enquiry.courseInterested}: ` : ""}${enquiry.subject || enquiry.message}`,
    type: "info",
    link: "/admin/enquiries",
  }).catch(() => {});

  return ok(
    { id: String(enquiry._id) },
    { status: 201, message: "Thank you for contacting us. Our team will get back to you shortly." },
  );
});
