import { FacultyTakeAttendance } from "@/components/dashboard/attendance/faculty-take-attendance";

export default async function FacultyAttendancePage(props: {
  searchParams: Promise<{ batchId?: string; date?: string; sessionId?: string }>;
}) {
  const sp = await props.searchParams;
  return (
    <FacultyTakeAttendance
      initialBatchId={sp.batchId ?? ""}
      initialDate={sp.date ?? ""}
      initialSessionId={sp.sessionId ?? ""}
    />
  );
}
