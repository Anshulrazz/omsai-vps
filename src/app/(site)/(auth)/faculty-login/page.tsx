import { redirect } from "next/navigation";

export default function FacultyLoginRedirectPage() {
  redirect("/login?role=faculty");
}
