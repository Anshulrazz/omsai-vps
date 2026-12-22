import { readFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const MIME: Record<string, string> = {
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".avif": "image/avif",
};

export async function GET(_req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  const segments = (await ctx.params).path;
  if (!segments?.length) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const root = path.resolve(process.env.UPLOAD_DIR || "storage/uploads");
  const target = path.resolve(root, ...segments);
  if (!target.startsWith(root + path.sep)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const ext = path.extname(target).toLowerCase();
  const mime = MIME[ext];
  if (!mime) {
    return NextResponse.json({ error: "Unsupported file type" }, { status: 404 });
  }
  try {
    const file = await readFile(target);
    return new NextResponse(file, {
      status: 200,
      headers: {
        "Content-Type": mime,
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
}
