import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { hashPassword } from "@/lib/auth/password";
import { createSession } from "@/lib/auth/session";
import { connectDB } from "@/lib/db";
import { notifyAdmins } from "@/lib/notifications";
import { Notification } from "@/models/Notification";
import { User } from "@/models/User";

function getOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  return host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

function redirectError(origin: string, message: string) {
  return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
}

export async function GET(req: NextRequest) {
  const origin = getOrigin(req);
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;

  if (!clientId || !clientSecret) {
    return redirectError(origin, "Google sign-in is not configured.");
  }

  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state");
  const oauthError = req.nextUrl.searchParams.get("error");
  const storedState = req.cookies.get("google_oauth_state")?.value;
  const nextPath = req.cookies.get("google_oauth_next")?.value;

  if (oauthError) {
    return redirectError(origin, "Google sign-in was cancelled.");
  }

  if (!code || !state || !storedState || state !== storedState) {
    return redirectError(origin, "Invalid Google sign-in session. Please try again.");
  }

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: `${origin}/api/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });

    if (!tokenRes.ok) {
      return redirectError(origin, "Failed to verify Google account. Please try again.");
    }

    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) {
      return redirectError(origin, "Google authentication did not return an access token.");
    }

    const profileRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });

    if (!profileRes.ok) {
      return redirectError(origin, "Unable to fetch Google profile details.");
    }

    const profile = (await profileRes.json()) as {
      email?: string;
      email_verified?: boolean;
      name?: string;
    };

    const email = profile.email?.trim().toLowerCase();
    if (!email || profile.email_verified === false) {
      return redirectError(origin, "Please use a verified Google email address.");
    }

    await connectDB();
    let user = await User.findOne({ email });

    if (user) {
      if (user.status !== "active") {
        return redirectError(origin, "Your account has been deactivated. Please contact the institute.");
      }
      if (user.role !== "student") {
        return redirectError(origin, "Google sign-in is available for student accounts only.");
      }
      user.lastLoginAt = new Date();
      if (!user.emailVerified) user.emailVerified = new Date();
      await user.save();
    } else {
      const fullName = (profile.name || email.split("@")[0] || "Student").trim().slice(0, 100);
      const studentCode = `OMS-${new Date().getFullYear()}-${randomBytes(2).toString("hex").toUpperCase()}`;
      const passwordHash = await hashPassword(randomBytes(24).toString("hex"));

      user = await User.create({
        studentCode,
        fullName,
        email,
        passwordHash,
        role: "student",
        status: "active",
        emailVerified: new Date(),
        lastLoginAt: new Date(),
      });

      await Notification.create({
        userId: user._id,
        title: "Welcome to OM SAI INSTITUTE",
        message:
          "Your student account has been created with Google. You can apply for courses from the course directory or your dashboard.",
        type: "info",
        link: "/courses",
      }).catch(() => {});

      notifyAdmins({
        title: `New student registered: ${user.fullName}`,
        message: `${user.fullName} (${user.email}) signed up via Google (${studentCode}).`,
        type: "info",
        link: "/admin/students",
      }).catch(() => {});
    }

    await createSession(user);

    const safeNext = nextPath && nextPath.startsWith("/") && !nextPath.startsWith("//")
      ? nextPath
      : "/student/dashboard";
    const res = NextResponse.redirect(`${origin}${safeNext}`);
    res.cookies.delete("google_oauth_state");
    res.cookies.delete("google_oauth_next");
    return res;
  } catch (err) {
    console.error("[google-oauth] callback failed:", (err as Error).message);
    return redirectError(origin, "Google sign-in failed. Please try again.");
  }
}
