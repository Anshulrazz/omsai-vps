import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { assertObjectId, Errors, route } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import {
  getPrivateStorageRoot,
  verifyFileAccessToken,
} from "@/lib/material-storage";
import { Batch } from "@/models/Batch";
import { StudyMaterial } from "@/models/StudyMaterial";
import { StudyMaterialBatch } from "@/models/StudyMaterialBatch";
import { assertStudentCanAccessMaterial } from "@/services/materials";

export const GET = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  assertObjectId(id, "Study material");

  const tokenParam = req.nextUrl.searchParams.get("token");
  const tokenPayload = verifyFileAccessToken(tokenParam);
  const session = await getCurrentUser();

  if (!session && !tokenPayload) {
    throw Errors.unauthorized();
  }
  if (tokenPayload && tokenPayload.id !== id) {
    throw Errors.forbidden();
  }
  if (tokenPayload && session && tokenPayload.userId !== session.id) {
    throw Errors.forbidden();
  }

  const mat = await StudyMaterial.findById(id).lean();
  if (!mat || !mat.storageKey || mat.storageProvider === "external") {
    throw Errors.notFound("File");
  }

  let disposition: "inline" | "attachment" = tokenPayload?.disposition ?? "inline";

  if (session?.role === "student") {
    await assertStudentCanAccessMaterial(session.id, id);
    if (disposition === "attachment" && !mat.allowDownload) {
      throw Errors.forbidden();
    }
  } else if (session?.role === "faculty") {
    if (String(mat.uploadedBy) !== session.id) {
      const facultyBatches = await Batch.find({ facultyId: session.facultyId }).select("_id").lean();
      const fIds = facultyBatches.map((b) => b._id);
      const link = fIds.length
        ? await StudyMaterialBatch.exists({ materialId: mat._id, batchId: { $in: fIds } })
        : null;
      if (!link) throw Errors.forbidden();
    }
  } else if (session?.role === "admin") {
    // Admin allowed
  } else if (tokenPayload && tokenPayload.kind === "material") {
    if (tokenPayload.disposition === "attachment" && !mat.allowDownload) {
      throw Errors.forbidden();
    }
    disposition = tokenPayload.disposition;
  } else {
    throw Errors.unauthorized();
  }

  const root = getPrivateStorageRoot();
  const target = path.resolve(root, mat.storageKey);
  if (!target.startsWith(root + path.sep)) {
    throw Errors.forbidden();
  }

  let fileStat;
  try {
    fileStat = await stat(target);
  } catch {
    throw Errors.notFound("Stored file");
  }

  const fileSize = fileStat.size;
  const safeName = (mat.originalFileName || mat.fileName || "material").replace(/["\r\n]/g, "_");
  const baseHeaders: Record<string, string> = {
    "Content-Type": mat.mimeType || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${disposition}; filename="${safeName}"`,
  };

  const rangeHeader = req.headers.get("range");
  if (rangeHeader && disposition === "inline") {
    const match = rangeHeader.match(/bytes=(\d*)-(\d*)/);
    if (match) {
      const start = match[1] ? Number.parseInt(match[1], 10) : 0;
      const end = match[2] ? Math.min(Number.parseInt(match[2], 10), fileSize - 1) : fileSize - 1;
      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        return new NextResponse(null, {
          status: 416,
          headers: { "Content-Range": `bytes */${fileSize}` },
        });
      }
      const chunkSize = end - start + 1;
      const stream = createReadStream(target, { start, end });
      return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
        status: 206,
        headers: {
          ...baseHeaders,
          "Content-Range": `bytes ${start}-${end}/${fileSize}`,
          "Content-Length": String(chunkSize),
        },
      });
    }
  }

  const stream = createReadStream(target);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      ...baseHeaders,
      "Content-Length": String(fileSize),
    },
  });
});
