/** DEV ONLY: lists images for the editor's pickers (public/stickers and public/objects). */
import { readdir } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const IMAGE = /\.(svg|png|webp|jpe?g|gif|avif)$/i;

async function list(folder: string): Promise<string[]> {
  const files = await readdir(path.join(process.cwd(), "public", folder)).catch(() => [] as string[]);
  return files.filter((f) => IMAGE.test(f)).map((f) => `/${folder}/${f}`);
}

export async function GET() {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Editor is dev-only", { status: 403 });
  const [stickers, objects] = await Promise.all([list("stickers"), list("objects")]);
  return NextResponse.json({ stickers, objects });
}
