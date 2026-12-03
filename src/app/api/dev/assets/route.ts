/** DEV ONLY: lists sticker images in /public/stickers for the editor's picker. */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

export async function GET() {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Editor is dev-only", { status: 403 });
  const dir = path.join(process.cwd(), "public", "stickers");
  const files = await readdir(dir).catch(() => [] as string[]);
  return NextResponse.json({
    stickers: files.filter((f) => /\.(svg|png|webp|jpe?g)$/i.test(f)).map((f) => `/stickers/${f}`),
  });
}
