import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { Errors } from "@/lib/api";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** Detects image type from magic bytes rather than trusting the client MIME type. */
function sniffImage(buf: Buffer): { ext: string; mime: string } | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { ext: "jpg", mime: "image/jpeg" };
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return { ext: "png", mime: "image/png" };
  if (buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return { ext: "webp", mime: "image/webp" };
  if (buf.subarray(4, 12).toString("ascii") === "ftypavif") return { ext: "avif", mime: "image/avif" };
  return null;
}

/** Reads width/height for JPEG/PNG/WebP without extra dependencies (best effort). */
function imageSize(buf: Buffer, ext: string): { width: number; height: number } {
  try {
    if (ext === "png") return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
    if (ext === "webp") {
      const chunk = buf.subarray(12, 16).toString("ascii");
      if (chunk === "VP8 ") return { width: buf.readUInt16LE(26) & 0x3fff, height: buf.readUInt16LE(28) & 0x3fff };
      if (chunk === "VP8L") {
        const b = buf.readUInt32LE(21);
        return { width: (b & 0x3fff) + 1, height: ((b >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8X") return { width: 1 + buf.readUIntLE(24, 3), height: 1 + buf.readUIntLE(27, 3) };
    }
    if (ext === "jpg") {
      let i = 2;
      while (i < buf.length) {
        if (buf[i] !== 0xff) break;
        const marker = buf[i + 1]!;
        const len = buf.readUInt16BE(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) };
        }
        i += 2 + len;
      }
    }
  } catch {
    /* fall through */
  }
  return { width: 0, height: 0 };
}

export type UploadResult = { url: string; publicId: string; width: number; height: number };

export async function uploadImage(file: File, folder: "faculty" | "gallery" | "courses"): Promise<UploadResult> {
  if (file.size > MAX_UPLOAD_BYTES) throw Errors.badRequest("Image must be 5 MB or smaller.");
  const buffer = Buffer.from(await file.arrayBuffer());
  const kind = sniffImage(buffer);
  if (!kind) throw Errors.badRequest("Only JPEG, PNG, WebP or AVIF images are allowed.");

  // Local VPS disk storage (served by /uploads/[...path]).
  const root = path.resolve(process.env.UPLOAD_DIR || "storage/uploads");
  const name = `${randomUUID()}.${kind.ext}`;
  const dir = path.join(root, folder);
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, name), buffer);
  const size = imageSize(buffer, kind.ext);
  return { url: `/uploads/${folder}/${name}`, publicId: `local:${folder}/${name}`, ...size };
}

export async function deleteImage(publicId: string | undefined | null) {
  if (!publicId) return;
  try {
    const rel = publicId.startsWith("local:") ? publicId.slice(6) : publicId;
    const root = path.resolve(process.env.UPLOAD_DIR || "storage/uploads");
    const target = path.resolve(root, rel);
    if (target.startsWith(root + path.sep)) await unlink(target);
  } catch (err) {
    console.warn("[upload] delete failed:", (err as Error).message);
  }
}
