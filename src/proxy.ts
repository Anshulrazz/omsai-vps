import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/token";

function homeForRole(role: "student" | "faculty" | "admin") {
  if (role === "admin") return "/admin/dashboard";
  if (role === "faculty") return "/faculty/dashboard";
  return "/student/dashboard";
}

const FACULTY_PORTAL_PREFIXES = [
  "/faculty/dashboard",
  "/faculty/batches",
  "/faculty/attendance",
  "/faculty/history",
  "/faculty/reports",
  "/faculty/materials",
  "/faculty/assignments",
  "/faculty/videos",
  "/faculty/exams",
  "/faculty/question-bank",
];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);

  if (pathname.startsWith("/admin")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== "admin") {
      return NextResponse.redirect(new URL(homeForRole(session.role), request.url));
    }
  }

  if (pathname.startsWith("/student")) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== "student") {
      return NextResponse.redirect(new URL(homeForRole(session.role), request.url));
    }
  }

  if (FACULTY_PORTAL_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (!session) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }
    if (session.role !== "faculty") {
      return NextResponse.redirect(new URL(homeForRole(session.role), request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/student/:path*",
    "/admin/:path*",
    "/faculty/dashboard/:path*",
    "/faculty/batches/:path*",
    "/faculty/attendance/:path*",
    "/faculty/history/:path*",
    "/faculty/reports/:path*",
    "/faculty/materials/:path*",
    "/faculty/assignments/:path*",
    "/faculty/videos/:path*",
    "/faculty/exams/:path*",
    "/faculty/question-bank/:path*",
  ],
};
