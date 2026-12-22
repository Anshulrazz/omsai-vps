import { AdminFacultyManager } from "@/components/dashboard/admin-faculty";
import { connectDB } from "@/lib/db";
import { serialize } from "@/lib/utils";
import { Faculty } from "@/models/Faculty";
import type { FacultyDTO } from "@/types";

export default async function AdminFacultyPage() {
  await connectDB();
  const docs = await Faculty.find().populate("userId", "email phone").sort({ order: 1, name: 1 }).lean();
  const rows = docs.map((d) => {
    const u = d.userId as unknown as { _id: unknown; email: string; phone: string } | null;
    return {
      ...d,
      userId: u ? String(u._id) : null,
      portalEmail: u?.email ?? "",
      portalPhone: u?.phone ?? "",
    };
  });
  return <AdminFacultyManager initialFaculty={serialize<FacultyDTO[]>(rows)} />;
}
