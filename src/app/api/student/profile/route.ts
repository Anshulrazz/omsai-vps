import { connectDB } from "@/lib/db";
import { Errors, ok, parseBody, route } from "@/lib/api";
import { requireStudent } from "@/lib/auth/session";
import { serialize } from "@/lib/utils";
import { profileSchema } from "@/lib/validations/auth";
import { Course } from "@/models/Course";
import { User } from "@/models/User";

export const GET = route(async () => {
  const session = await requireStudent();
  await connectDB();
  const user = await User.findById(session.id)
    .select("fullName email phone role interestedCourse status emailVerified createdAt")
    .populate("interestedCourse", "title code slug")
    .lean();
  if (!user) throw Errors.unauthorized();
  return ok(serialize(user));
});

export const PATCH = route(async (req) => {
  const session = await requireStudent();
  const data = await parseBody(req, profileSchema);
  await connectDB();

  const phoneConflict = await User.exists({ phone: data.phone, _id: { $ne: session.id } });
  if (phoneConflict) {
    throw Errors.conflict("This mobile number is already registered with another account.", {
      phone: "Mobile number already in use",
    });
  }

  if (data.interestedCourse) {
    const exists = await Course.exists({ _id: data.interestedCourse, isPublished: true });
    if (!exists) throw Errors.badRequest("Selected course does not exist.", { interestedCourse: "Invalid course" });
  }

  const updated = await User.findByIdAndUpdate(
    session.id,
    {
      $set: {
        fullName: data.fullName,
        phone: data.phone,
        interestedCourse: data.interestedCourse ?? null,
      },
    },
    { new: true },
  )
    .select("fullName email phone role interestedCourse status emailVerified createdAt")
    .populate("interestedCourse", "title code slug")
    .lean();

  return ok(serialize(updated), { message: "Profile updated successfully." });
});
