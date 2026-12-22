import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { NextResponse, type NextRequest } from "next/server";
import { assertObjectId, Errors, route } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth/session";
import { getPrivateStorageRoot } from "@/lib/material-storage";
import { Assignment } from "@/models/Assignment";
import { AssignmentSubmission } from "@/models/AssignmentSubmission";
import { Batch } from "@/models/Batch";
import { getStudentEligibleBatchContext } from "@/services/materials";

export const GET = route(async (req: NextRequest, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  assertObjectId(id, "Assignment");

  const session = await getCurrentUser();
  if (!session) throw Errors.unauthorized();

  const kind = req.nextUrl.searchParams.get("kind") === "submission" ? "submission" : "attachment";
  const index = Math.max(0, Number.parseInt(req.nextUrl.searchParams.get("index") ?? "0", 10) || 0);
  const studentIdParam = req.nextUrl.searchParams.get("studentId");

  const assignment = await Assignment.findById(id).lean();
  if (!assignment) throw Errors.notFound("Assignment");

  if (session.role === "faculty") {
    const batch = await Batch.findById(assignment.batchId).select("facultyId").lean();
    if (!batch || String(batch.facultyId ?? "") !== session.facultyId) {
      throw Errors.forbidden();
    }
  } else if (session.role === "student") {
    if (assignment.status === "draft") throw Errors.forbidden();
    const stuCtx = await getStudentEligibleBatchContext(session.id);
    if (!stuCtx.eligibleBatchIds.includes(String(assignment.batchId))) {
      throw Errors.forbidden();
    }
    if (kind === "submission" && studentIdParam && studentIdParam !== session.id) {
      throw Errors.forbidden();
    }
  }

  let fileMeta:
    | {
        fileName: string;
        originalFileName: string;
        mimeType: string;
        storageProvider: string;
        storageKey: string;
      }
    | undefined;

  if (kind === "attachment") {
    fileMeta = assignment.attachments[index];
  } else {
    const targetStudentId =
      session.role === "student" ? session.id : studentIdParam || session.id;
    const sub = await AssignmentSubmission.findOne({
      assignmentId: assignment._id,
      studentId: targetStudentId,
    }).lean();
    fileMeta = sub?.submissionFiles[index];
  }

  if (!fileMeta) throw Errors.notFound("File");

  const root = getPrivateStorageRoot();
  const target = path.resolve(root, fileMeta.storageKey);
  if (!target.startsWith(root + path.sep)) throw Errors.forbidden();

  let fileStat;
  try {
    fileStat = await stat(target);
  } catch {
    throw Errors.notFound("Stored file");
  }

  const safeName = (fileMeta.originalFileName || fileMeta.fileName).replace(/["\r\n]/g, "_");
  const stream = createReadStream(target);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    status: 200,
    headers: {
      "Content-Type": fileMeta.mimeType || "application/octet-stream",
      "Content-Length": String(fileStat.size),
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": `attachment; filename="${safeName}"`,
    },
  });
});
