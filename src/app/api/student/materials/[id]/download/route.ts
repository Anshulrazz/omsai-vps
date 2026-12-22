import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { assertObjectId, Errors, route } from "@/lib/api";
import { connectDB } from "@/lib/db";
import { requireStudent } from "@/lib/auth/session";
import { getPrivateStorageRoot } from "@/lib/material-storage";
import { MaterialAccessLog } from "@/models/MaterialAccessLog";
import { assertStudentCanAccessMaterial } from "@/services/materials";

export const GET = route(async (_req, ctx: { params: Promise<{ id: string }> }) => {
  const student = await requireStudent();
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");
  await connectDB();

  const { material, matchedBatchId } = await assertStudentCanAccessMaterial(student.id, id);
  if (!material.allowDownload) {
    throw Errors.forbidden();
  }
  if (!material.storageKey || material.storageProvider === "external") {
    throw Errors.badRequest("This learning resource does not have a downloadable file.");
  }

  await MaterialAccessLog.create({
    materialId: material._id,
    studentId: student.id,
    batchId: matchedBatchId || null,
    action: "Downloaded",
    accessedAt: new Date(),
  });

  const root = getPrivateStorageRoot();
  const target = path.resolve(root, material.storageKey);
  if (!target.startsWith(root + path.sep)) throw Errors.forbidden();

  let fileStat;
  try {
    fileStat = await stat(target);
  } catch {
    throw Errors.notFound("Stored file");
  }

  const safeName = (material.originalFileName || material.fileName || "study-material").replace(/["\r\n]/g, "_");
  const stream = createReadStream(target);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": material.mimeType || "application/octet-stream",
      "Content-Length": String(fileStat.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${safeName}"`,
    },
  });
});
