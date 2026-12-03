/**
 * DEV ONLY: lets the ?edit=1 editor write the layout back to the repo.
 * Disabled in production (Vercel's filesystem is read-only anyway).
 */
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";

const FILE = path.join(process.cwd(), "src", "data", "museum.layout.json");

export async function POST(req: Request) {
  if (process.env.NODE_ENV !== "development") return new NextResponse("Editor is dev-only", { status: 403 });
  const body = await req.json();
  if (body?.version !== 1 || !body.hallway || !Array.isArray(body.rooms)) {
    return new NextResponse("Not a museum layout", { status: 400 });
  }
  await writeFile(FILE, JSON.stringify(body, null, 2) + "\n", "utf8");
  return NextResponse.json({ ok: true });
}
