import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";

function getOrigin(req: NextRequest): string {
  const proto = req.headers.get("x-forwarded-proto") || req.nextUrl.protocol.replace(":", "") || "http";
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || req.nextUrl.host;
  return host ? `${proto}://${host}` : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export async function GET(req: NextRequest) {
  const clientId = process.env.AUTH_GOOGLE_ID;
  const clientSecret = process.env.AUTH_GOOGLE_SECRET;
  const origin = getOrigin(req);

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent("Google sign-in is not configured.")}`);
  }

  const state = randomBytes(24).toString("hex");
  const nextRaw = req.nextUrl.searchParams.get("next") || "";
  const safeNext = nextRaw.startsWith("/") && !nextRaw.startsWith("//") ? nextRaw : "";

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: `${origin}/api/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });

  const res = NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  const secure = process.env.COOKIE_SECURE !== "false" && origin.startsWith("https://");

  res.cookies.set("google_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    maxAge: 600,
  });

  if (safeNext) {
    res.cookies.set("google_oauth_next", safeNext, {
      httpOnly: true,
      sameSite: "lax",
      secure,
      path: "/",
      maxAge: 600,
    });
  }

  return res;
}
