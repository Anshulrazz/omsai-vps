import { AdminStudentsManager } from "@/components/dashboard/admin-students";

export default async function AdminStudentsPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await props.searchParams;
  return <AdminStudentsManager initialTab={tab === "applications" ? "applications" : "students"} />;
}
