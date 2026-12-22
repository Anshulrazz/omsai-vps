import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import mongoose from "mongoose";
import type { PaginationMeta } from "@/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code = "ERROR",
    public fields?: Record<string, string>,
  ) {
    super(message);
  }
}

export const Errors = {
  unauthorized: () => new ApiError(401, "Please log in to continue.", "UNAUTHORIZED"),
  forbidden: () => new ApiError(403, "You do not have permission to perform this action.", "FORBIDDEN"),
  notFound: (what = "Resource") => new ApiError(404, `${what} not found.`, "NOT_FOUND"),
  badRequest: (message: string, fields?: Record<string, string>) => new ApiError(400, message, "BAD_REQUEST", fields),
  conflict: (message: string, fields?: Record<string, string>) => new ApiError(409, message, "CONFLICT", fields),
  tooMany: (retryAfter: number) =>
    new ApiError(429, `Too many attempts. Please try again in ${Math.ceil(retryAfter / 60)} minute(s).`, "RATE_LIMITED"),
};

export function ok<T>(data: T, init?: { status?: number; message?: string; meta?: PaginationMeta }) {
  return NextResponse.json(
    { success: true, data, ...(init?.message ? { message: init.message } : {}), ...(init?.meta ? { meta: init.meta } : {}) },
    { status: init?.status ?? 200 },
  );
}

export function fail(err: unknown) {
  if (err instanceof ApiError) {
    return NextResponse.json(
      { success: false, error: { message: err.message, code: err.code, ...(err.fields ? { fields: err.fields } : {}) } },
      { status: err.status },
    );
  }
  if (err instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join(".") || "_";
      if (!fields[key]) fields[key] = issue.message;
    }
    return NextResponse.json(
      { success: false, error: { message: "Please correct the highlighted fields.", code: "VALIDATION_ERROR", fields } },
      { status: 422 },
    );
  }
  if (err instanceof mongoose.Error.CastError) {
    return NextResponse.json({ success: false, error: { message: "Invalid identifier.", code: "BAD_REQUEST" } }, { status: 400 });
  }
  if (typeof err === "object" && err && "code" in err && (err as { code: number }).code === 11000) {
    const key = Object.keys((err as { keyPattern?: object }).keyPattern ?? {})[0] ?? "field";
    return NextResponse.json(
      { success: false, error: { message: `A record with this ${key} already exists.`, code: "CONFLICT", fields: { [key]: "Already in use" } } },
      { status: 409 },
    );
  }
  console.error("[api] unhandled error:", err);
  return NextResponse.json(
    { success: false, error: { message: "Something went wrong. Please try again later.", code: "INTERNAL_ERROR" } },
    { status: 500 },
  );
}

type Handler<C> = (req: NextRequest, ctx: C) => Promise<Response>;

/** Wraps a route handler with centralised error handling. */
export function route<C = unknown>(handler: Handler<C>): Handler<C> {
  return async (req, ctx) => {
    try {
      return await handler(req, ctx);
    } catch (err) {
      return fail(err);
    }
  };
}

export async function parseBody<T>(req: Request, schema: ZodType<T>): Promise<T> {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    throw Errors.badRequest("Invalid JSON body.");
  }
  return schema.parse(json);
}

export function getPagination(sp: URLSearchParams, defaults = { limit: 20, max: 100 }) {
  const page = Math.max(1, Number.parseInt(sp.get("page") ?? "1", 10) || 1);
  const limit = Math.min(defaults.max, Math.max(1, Number.parseInt(sp.get("limit") ?? String(defaults.limit), 10) || defaults.limit));
  return { page, limit, skip: (page - 1) * limit };
}

export function pageMeta(page: number, limit: number, total: number): PaginationMeta {
  return { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) };
}

export function getClientIp(req: Request) {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

export function isValidObjectId(id: string) {
  return mongoose.isValidObjectId(id) && /^[a-f\d]{24}$/i.test(id);
}

export function assertObjectId(id: string, what = "Resource") {
  if (!isValidObjectId(id)) throw Errors.notFound(what);
}
