/**
 * POST /api/decathlon — contextual AI for the secret Decathlon room.
 * task "benefits": rewrite the product's catalogue benefits for a beginner (plain words) or an expert (specs).
 * task "reviews": order reviews by relevance for that reader.
 * Only catalogue data from src/data/decathlon is sent to the model; nothing from the client is trusted
 * beyond the product id, the level and review ids. Without an AI key the client keeps its local rules.
 */
import { NextResponse, type NextRequest } from "next/server";
import { generateText, Output } from "ai";
import { z } from "zod";
import { getModel, isAiConfigured } from "@/ai/provider";
import { BIKE, SAMPLE_REVIEWS, SOCKS } from "@/decathlon/products";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z
  .object({
    task: z.enum(["benefits", "reviews"]),
    product: z.enum(["socks", "bike"]),
    level: z.enum(["beginner", "expert"]),
  })
  .strict();

const BenefitsOut = z.object({
  benefits: z.array(z.object({ label: z.string().max(40), text: z.string().max(240) })).max(8),
});
const ReviewsOut = z.object({ order: z.array(z.string().max(8)).max(12), reason: z.string().max(200) });

const READER = {
  beginner: "a beginner: no jargon, explain what each feature changes for them in daily use, short friendly sentences",
  expert: "an expert: precise component names, numbers and standards, compact spec style",
};

export async function POST(req: NextRequest) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid-json" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ ok: false, reason: "invalid-body" }, { status: 400 });
  // No key: a normal answer, the client keeps its local rules.
  if (!isAiConfigured()) return NextResponse.json({ ok: false, reason: "ai-not-configured" });

  const { task, product, level } = parsed.data;
  const data = product === "socks" ? SOCKS : BIKE;

  try {
    if (task === "benefits") {
      const { output } = await generateText({
        model: getModel(),
        instructions:
          `You rewrite Decathlon product benefits for ${READER[level]}. Answer in English. ` +
          "Use ONLY facts present in the catalogue data; never invent numbers, materials or claims. " +
          "Return exactly one item per catalogue benefit, in the same order, with a 1-3 word label.",
        output: Output.object({ schema: BenefitsOut }),
        prompt: JSON.stringify({
          product: data.name,
          designedFor: data.designedFor,
          benefits: data.benefits,
          features: data.features.slice(0, 9).map((f) => ({ title: f.title, text: f.text.slice(0, 500) })),
        }),
      });
      const benefits = output.benefits.slice(0, data.benefits.length);
      if (benefits.length !== data.benefits.length) throw new Error("count");
      return NextResponse.json({ ok: true, benefits });
    }

    const ids = new Set(SAMPLE_REVIEWS.map((r) => r.id));
    const { output } = await generateText({
      model: getModel(),
      instructions:
        `Sort these bike reviews from most to least useful for ${READER[level]} deciding whether to buy. ` +
        "Return every id exactly once, and one short reason.",
      output: Output.object({ schema: ReviewsOut }),
      prompt: JSON.stringify(SAMPLE_REVIEWS.map(({ id, stars, title, text }) => ({ id, stars, title, text }))),
    });
    const order = output.order.filter((id, i, a) => ids.has(id) && a.indexOf(id) === i);
    if (order.length !== ids.size) throw new Error("order");
    return NextResponse.json({ ok: true, order, reason: output.reason });
  } catch {
    return NextResponse.json({ ok: false, reason: "ai-failed" }, { status: 502 });
  }
}
