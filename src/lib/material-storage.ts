import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { mkdir, readdir, readFile, rm, stat, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Errors } from "@/lib/api";

export type UploadLimits = {
  maxDocSizeMb: number;
  maxImageSizeMb: number;
  maxVideoSizeMb: number;
};

export type MaterialFileCategory = "document" | "image" | "video";

export type SniffedMaterial = {
  ext: string;
  mime: string;
  category: MaterialFileCategory;
};

export type StoredFileResult = {
  fileName: string;
  originalFileName: string;
  mimeType: string;
  fileSize: number;
  storageProvider: "local";
  storageKey: string;
  fileUrl: string;
  category: MaterialFileCategory;
};

const BLOCKED_EXTENSIONS = new Set([
  ".exe", ".dll", ".bat", ".cmd", ".sh", ".ps1", ".js", ".mjs", ".cjs",
  ".ts", ".php", ".py", ".rb", ".pl", ".html", ".htm", ".svg", ".msi",
  ".vbs", ".jar", ".com", ".scr", ".apk", ".app", ".dmg", ".iso",
]);

const EICAR_SIGNATURE = "X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*";

export function getPrivateStorageRoot() {
  return path.resolve(process.env.MATERIALS_UPLOAD_DIR || "storage/materials");
}

export function getDefaultUploadLimits(overrides?: Partial<UploadLimits>): UploadLimits {
  return {
    maxDocSizeMb: overrides?.maxDocSizeMb ?? (Number(process.env.MAX_DOC_UPLOAD_MB) || 25),
    maxImageSizeMb: overrides?.maxImageSizeMb ?? (Number(process.env.MAX_IMAGE_UPLOAD_MB) || 10),
    maxVideoSizeMb: overrides?.maxVideoSizeMb ?? (Number(process.env.MAX_VIDEO_UPLOAD_MB) || 500),
  };
}

export function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName || "file").replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, "_").trim();
  const clean = base.replace(/\s+/g, "_").replace(/_+/g, "_").slice(0, 160);
  return clean || `file_${Date.now()}`;
}

/**
 * Validates file extension, malware signatures, and magic bytes on the server.
 * Never trusts client-supplied MIME headers alone.
 */
export function sniffMaterialFile(buf: Buffer, originalName: string): SniffedMaterial {
  if (buf.length < 4) {
    throw Errors.badRequest("Uploaded file is empty or corrupted.");
  }

  const cleanName = sanitizeFileName(originalName);
  const ext = path.extname(cleanName).toLowerCase();

  if (BLOCKED_EXTENSIONS.has(ext)) {
    throw Errors.badRequest(`Executable or script file type (${ext}) is strictly prohibited.`);
  }

  // Reject executable magic signatures
  if (
    (buf[0] === 0x4d && buf[1] === 0x5a) || // PE/MZ executable
    (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) || // ELF
    (buf[0] === 0x23 && buf[1] === 0x21) // Shebang script (#!)
  ) {
    throw Errors.badRequest("Executable binary or script files are strictly prohibited.");
  }

  // Lightweight EICAR/script malware scan on head
  const headSample = buf.subarray(0, Math.min(buf.length, 4096)).toString("utf8");
  if (headSample.includes(EICAR_SIGNATURE)) {
    throw Errors.badRequest("File rejected by malware safety check.");
  }

  // PDF: %PDF-
  if (ext === ".pdf") {
    if (buf.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw Errors.badRequest("Invalid PDF file signature.");
    }
    return { ext: "pdf", mime: "application/pdf", category: "document" };
  }

  // Legacy Office OLE2 binary format (.doc, .ppt, .xls)
  if (ext === ".doc" || ext === ".ppt" || ext === ".xls") {
    const ole = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
    if (buf.length < 8 || !buf.subarray(0, 8).equals(ole)) {
      throw Errors.badRequest(`Invalid ${ext.toUpperCase()} document signature.`);
    }
    const mime =
      ext === ".doc"
        ? "application/msword"
        : ext === ".ppt"
          ? "application/vnd.ms-powerpoint"
          : "application/vnd.ms-excel";
    return { ext: ext.slice(1), mime, category: "document" };
  }

  // OOXML ZIP container (.docx, .pptx, .xlsx)
  if (ext === ".docx" || ext === ".pptx" || ext === ".xlsx") {
    if (!(buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05))) {
      throw Errors.badRequest(`Invalid ${ext.toUpperCase()} document signature.`);
    }
    const mime =
      ext === ".docx"
        ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        : ext === ".pptx"
          ? "application/vnd.openxmlformats-officedocument.presentationml.presentation"
          : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    return { ext: ext.slice(1), mime, category: "document" };
  }

  // Plain text notes (.txt)
  if (ext === ".txt") {
    if (buf.includes(0x00) || /<script\b/i.test(headSample)) {
      throw Errors.badRequest("Text file contains disallowed binary or script content.");
    }
    return { ext: "txt", mime: "text/plain; charset=utf-8", category: "document" };
  }

  // Images (.jpg, .jpeg, .png, .webp)
  if (ext === ".jpg" || ext === ".jpeg") {
    if (!(buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff)) {
      throw Errors.badRequest("Invalid JPEG image signature.");
    }
    return { ext: "jpg", mime: "image/jpeg", category: "image" };
  }
  if (ext === ".png") {
    if (buf.length < 8 || !buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
      throw Errors.badRequest("Invalid PNG image signature.");
    }
    return { ext: "png", mime: "image/png", category: "image" };
  }
  if (ext === ".webp") {
    if (buf.length < 12 || buf.subarray(0, 4).toString("ascii") !== "RIFF" || buf.subarray(8, 12).toString("ascii") !== "WEBP") {
      throw Errors.badRequest("Invalid WEBP image signature.");
    }
    return { ext: "webp", mime: "image/webp", category: "image" };
  }

  // Videos (.mp4, .webm)
  if (ext === ".mp4") {
    if (buf.length < 12 || buf.subarray(4, 8).toString("ascii") !== "ftyp") {
      throw Errors.badRequest("Invalid MP4 video signature.");
    }
    return { ext: "mp4", mime: "video/mp4", category: "video" };
  }
  if (ext === ".webm") {
    if (!(buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3)) {
      throw Errors.badRequest("Invalid WEBM video signature.");
    }
    return { ext: "webm", mime: "video/webm", category: "video" };
  }

  throw Errors.badRequest(
    "Unsupported file format. Allowed: PDF, DOC, DOCX, PPT, PPTX, XLS, XLSX, TXT, JPG, JPEG, PNG, WEBP, MP4, WEBM.",
  );
}

export function enforceCategorySizeLimit(category: MaterialFileCategory, sizeBytes: number, limits: UploadLimits) {
  const maxMb =
    category === "document"
      ? limits.maxDocSizeMb
      : category === "image"
        ? limits.maxImageSizeMb
        : limits.maxVideoSizeMb;
  const maxBytes = maxMb * 1024 * 1024;
  if (sizeBytes > maxBytes) {
    throw Errors.badRequest(`File exceeds the ${maxMb} MB limit for ${category} uploads.`);
  }
}

export async function storeValidatedMaterialBuffer(
  buf: Buffer,
  originalName: string,
  folder: "materials" | "thumbnails" | "assignments" | "submissions",
  limits: UploadLimits,
  allowedCategories?: MaterialFileCategory[],
): Promise<StoredFileResult> {
  const sniffed = sniffMaterialFile(buf, originalName);
  if (allowedCategories && !allowedCategories.includes(sniffed.category)) {
    throw Errors.badRequest(`This upload field accepts ${allowedCategories.join(" or ")} files only.`);
  }
  enforceCategorySizeLimit(sniffed.category, buf.length, limits);

  const sanitizedOriginal = sanitizeFileName(originalName);
  const storedName = `${randomUUID()}.${sniffed.ext}`;

  const root = getPrivateStorageRoot();
  const dir = path.join(root, folder);
  await mkdir(dir, { recursive: true });
  const target = path.join(dir, storedName);
  await writeFile(target, buf);

  return {
    fileName: storedName,
    originalFileName: sanitizedOriginal,
    mimeType: sniffed.mime,
    fileSize: buf.length,
    storageProvider: "local",
    storageKey: `${folder}/${storedName}`,
    fileUrl: "",
    category: sniffed.category,
  };
}

export async function saveUploadChunk(uploadId: string, chunkIndex: number, buf: Buffer) {
  const cleanId = uploadId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanId || cleanId.length < 8) {
    throw Errors.badRequest("Invalid upload identifier.");
  }
  if (!Number.isInteger(chunkIndex) || chunkIndex < 0 || chunkIndex > 2000) {
    throw Errors.badRequest("Invalid chunk index.");
  }
  const tmpDir = path.join(getPrivateStorageRoot(), ".tmp", cleanId);
  await mkdir(tmpDir, { recursive: true });
  await writeFile(path.join(tmpDir, String(chunkIndex).padStart(6, "0")), buf);
}

export async function assembleUploadChunks(
  uploadId: string,
  totalChunks: number,
  originalName: string,
  folder: "materials" | "thumbnails" | "assignments" | "submissions",
  limits: UploadLimits,
  allowedCategories?: MaterialFileCategory[],
): Promise<StoredFileResult> {
  const cleanId = uploadId.replace(/[^a-zA-Z0-9_-]/g, "");
  if (!cleanId || cleanId.length < 8 || !Number.isInteger(totalChunks) || totalChunks < 1 || totalChunks > 2000) {
    throw Errors.badRequest("Invalid chunked upload metadata.");
  }
  const tmpDir = path.join(getPrivateStorageRoot(), ".tmp", cleanId);
  try {
    const entries = await readdir(tmpDir);
    if (entries.length < totalChunks) {
      throw Errors.badRequest(`Missing upload chunks (${entries.length}/${totalChunks} received).`);
    }
    const buffers: Buffer[] = [];
    let totalBytes = 0;
    const maxPossibleBytes = limits.maxVideoSizeMb * 1024 * 1024;
    for (let i = 0; i < totalChunks; i += 1) {
      const partPath = path.join(tmpDir, String(i).padStart(6, "0"));
      const s = await stat(partPath);
      totalBytes += s.size;
      if (totalBytes > maxPossibleBytes) {
        throw Errors.badRequest(`Combined file exceeds maximum allowed size (${limits.maxVideoSizeMb} MB).`);
      }
      buffers.push(await readFile(partPath));
    }
    const combined = Buffer.concat(buffers);
    return await storeValidatedMaterialBuffer(combined, originalName, folder, limits, allowedCategories);
  } finally {
    await rm(tmpDir, { recursive: true, force: true }).catch(() => {});
  }
}

export async function deleteStoredMaterialFile(storageProvider: string | undefined | null, storageKey: string | undefined | null) {
  if (!storageKey) return;
  try {
    if (storageProvider === "local") {
      const root = getPrivateStorageRoot();
      const target = path.resolve(root, storageKey);
      if (target.startsWith(root + path.sep)) {
        await unlink(target);
      }
      return;
    }
  } catch (err) {
    console.warn("[materials] storage cleanup failed:", (err as Error).message);
  }
}

function getSigningSecret(): string {
  const s = process.env.AUTH_SECRET;
  if (!s || s.length < 32) {
    throw new Error("AUTH_SECRET must be configured for file access tokens.");
  }
  return s;
}

export type FileAccessPayload = {
  kind: "material" | "material_thumb" | "assignment" | "submission";
  id: string;
  fileKey: string;
  userId: string;
  disposition: "inline" | "attachment";
  exp: number;
};

/** Short-lived signed URL payload preventing unauthorized direct file access. */
export function createFileAccessToken(
  payload: Omit<FileAccessPayload, "exp">,
  ttlSeconds = 300,
): string {
  const full: FileAccessPayload = {
    ...payload,
    exp: Math.floor(Date.now() / 1000) + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(full), "utf8").toString("base64url");
  const sig = createHmac("sha256", getSigningSecret()).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifyFileAccessToken(token: string | null | undefined): FileAccessPayload | null {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) return null;
  try {
    const expected = createHmac("sha256", getSigningSecret()).update(encoded).digest();
    const actual = Buffer.from(sig, "base64url");
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
      return null;
    }
    const data = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as FileAccessPayload;
    if (!data || !data.exp || data.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return data;
  } catch {
    return null;
  }
}

/** Parses and validates YouTube / Vimeo / Google Drive educational video links. */
export function parseExternalVideoUrl(rawUrl: string): {
  valid: boolean;
  provider: "youtube" | "vimeo" | "drive" | "other" | null;
  embedUrl: string | null;
  thumbnailUrl: string | null;
} {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { valid: true, provider: null, embedUrl: null, thumbnailUrl: null };
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { valid: false, provider: null, embedUrl: null, thumbnailUrl: null };
  }
  if (url.protocol !== "https:") {
    return { valid: false, provider: null, embedUrl: null, thumbnailUrl: null };
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  // YouTube
  if (host === "youtube.com" || host === "m.youtube.com" || host === "youtu.be" || host === "youtube-nocookie.com") {
    let videoId = "";
    if (host === "youtu.be") {
      videoId = url.pathname.split("/").filter(Boolean)[0] ?? "";
    } else if (url.pathname.startsWith("/embed/")) {
      videoId = url.pathname.split("/")[2] ?? "";
    } else if (url.pathname.startsWith("/shorts/")) {
      videoId = url.pathname.split("/")[2] ?? "";
    } else {
      videoId = url.searchParams.get("v") ?? "";
    }
    if (!/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
      return { valid: false, provider: null, embedUrl: null, thumbnailUrl: null };
    }
    return {
      valid: true,
      provider: "youtube",
      embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1`,
      thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    };
  }

  // Vimeo
  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const seg = url.pathname.split("/").filter(Boolean).pop() ?? "";
    if (!/^\d{5,15}$/.test(seg)) {
      return { valid: false, provider: null, embedUrl: null, thumbnailUrl: null };
    }
    return {
      valid: true,
      provider: "vimeo",
      embedUrl: `https://player.vimeo.com/video/${seg}`,
      thumbnailUrl: null,
    };
  }

  // Google Drive preview
  if (host === "drive.google.com") {
    const match = url.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (!match?.[1]) {
      return { valid: false, provider: null, embedUrl: null, thumbnailUrl: null };
    }
    return {
      valid: true,
      provider: "drive",
      embedUrl: `https://drive.google.com/file/d/${match[1]}/preview`,
      thumbnailUrl: null,
    };
  }

  return {
    valid: true,
    provider: "other",
    embedUrl: trimmed,
    thumbnailUrl: null,
  };
}
