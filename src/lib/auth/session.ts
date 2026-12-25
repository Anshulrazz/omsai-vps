import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { Errors } from "@/lib/api";
import { User } from "@/models/User";
import type { SessionUser } from "@/types";
import { SESSION_COOKIE, SESSION_MAX_AGE, signSession, verifySessionToken } from "./token";

export function roleHomePath(role: SessionUser["role"]) {
  if (role === "admin") return "/admin/dashboard";
  if (role === "faculty") return "/faculty/dashboard";
  return "/student/dashboard";
}

export async function createSession(user: {
  _id: unknown;
  role: "student" | "faculty" | "admin";
  sessionVersion?: number | null;
}) {
  const token = await signSession({ sub: String(user._id), role: user.role, v: user.sessionVersion ?? 0 });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production" && process.env.COOKIE_SECURE !== "false",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/**
 * Resolves the current user from the session cookie and the database. The
 * session is rejected if the account is inactive or the session version has
 * changed (e.g. after a password change or deactivation).
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const payload = await verifySessionToken(store.get(SESSION_COOKIE)?.value);
  if (!payload) return null;
  try {
    await connectDB();
    const user = await User.findById(payload.sub)
      .select("fullName email phone role facultyId status emailVerified sessionVersion")
      .lean();
    if (!user || user.status !== "active" || (user.sessionVersion ?? 0) !== payload.v) return null;
    return {
      id: String(user._id),
      fullName: user.fullName,
      email: user.email,
      phone: user.phone ?? "",
      role: user.role as SessionUser["role"],
      emailVerified: Boolean(user.emailVerified),
      facultyId: user.facultyId ? String(user.facultyId) : null,
    };
  } catch (err) {
    console.error("[auth] session lookup failed:", (err as Error).message);
    return null;
  }
});

/* ---------- Page guards (redirect) ---------- */

export async function requireStudentPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/student/dashboard");
  if (user.role !== "student") redirect(roleHomePath(user.role));
  return user;
}

export async function requireFacultyPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/faculty/dashboard");
  if (user.role !== "faculty" || !user.facultyId) redirect(roleHomePath(user.role));
  return user as SessionUser & { facultyId: string };
}

export async function requireAdminPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/login?next=/admin/dashboard");
  if (user.role !== "admin") redirect(roleHomePath(user.role));
  return user;
}

/* ---------- API guards (throw) ---------- */

export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) throw Errors.unauthorized();
  return user;
}

export async function requireStudent() {
  const user = await requireUser();
  if (user.role !== "student") throw Errors.forbidden();
  return user;
}

export async function requireFaculty() {
  const user = await requireUser();
  if (user.role !== "faculty" || !user.facultyId) throw Errors.forbidden();
  return user as SessionUser & { facultyId: string };
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "admin") throw Errors.forbidden();
  return user;
}
