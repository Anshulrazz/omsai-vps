import { SignJWT, jwtVerify, type JWTPayload } from "jose";

/** Edge-safe session token helpers (used by both proxy.ts and the Node runtime). */
export const SESSION_COOKIE = "omsai_session";
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

export type SessionPayload = JWTPayload & { sub: string; role: "student" | "faculty" | "admin"; v: number };

function secret() {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET must be set to a random string of at least 32 characters.");
  }
  return new TextEncoder().encode(s);
}

export async function signSession(payload: { sub: string; role: "student" | "faculty" | "admin"; v: number }) {
  return new SignJWT({ role: payload.role, v: payload.v })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setIssuer("omsai")
    .setAudience("omsai-web")
    .setExpirationTime(`${SESSION_MAX_AGE}s`)
    .sign(secret());
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), {
      algorithms: ["HS256"],
      issuer: "omsai",
      audience: "omsai-web",
    });
    if (
      typeof payload.sub !== "string" ||
      (payload.role !== "student" && payload.role !== "faculty" && payload.role !== "admin")
    ) {
      return null;
    }
    return payload as SessionPayload;
  } catch {
    return null;
  }
}
