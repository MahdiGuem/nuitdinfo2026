/**
 * Public POST /api/assistant — powers the partner Guide assistant's two brains.
 * `ask` → grounded answer text. `tour` → bounded intent (the client builds stops against its live layout).
 * Next.js 16 route handler (Web Request/Response); AI OPTIONAL; no FS/shell/secrets leaked.
 */
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { generateText, streamText, Output } from "ai";
import { getModel, isAiConfigured } from "@/ai/provider";
import { MASCOT_INSTRUCTIONS, TOUR_INSTRUCTIONS, buildPrompt } from "@/ai/systemPrompt";
import { TourIntentOutput } from "@/ai/tools";
import { intentFromAiOutput, parseTourIntentLocally } from "@/ai/tourPlanner";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z.object({
  mode: z.enum(["ask", "tour"]).default("ask"),
  question: z.string().min(1, "question required").max(2000),
  context: z.unknown().optional(),
  history: z
    .array(z.object({ kind: z.string().max(64), id: z.string().max(256).optional(), label: z.string().max(256).optional(), at: z.number().optional() }))
    .max(20)
    .optional(),
}).strict();

const MAX_CONTEXT_CHARS = 12000;

export async function POST(req: NextRequest) {
  const required = process.env.ASSISTANT_API_KEY;
  if (required) {
    const got = req.headers.get("authorization") ?? "";
    if (got !== `Bearer ${required}`) return NextResponse.json({ ok: false, reason: "unauthorized" }, { status: 401 });
  }

  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid-json" }, { status: 400 });
  }

  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, reason: "invalid-body", issues: parsed.error.issues.slice(0, 5) }, { status: 400 });
  }

  // The AI only PARSES the request. Stops are built client-side from real data.
  if (parsed.data.mode === "tour") {
    let intent = parseTourIntentLocally(parsed.data.question);
    if (isAiConfigured()) {
      try {
        const { output } = await generateText({
          model: getModel(),
          instructions: TOUR_INSTRUCTIONS,
          output: Output.object({ schema: TourIntentOutput }),
          prompt: parsed.data.question.slice(0, 2000),
        });
        intent = intentFromAiOutput(output);
      } catch {
        intent = parseTourIntentLocally(parsed.data.question);
      }
    }
    return NextResponse.json({ ok: true, intent });
  }

  if (!isAiConfigured()) {
    return NextResponse.json({ ok: false, reason: "ai-not-configured" }, { status: 503 });
  }

  const contextJson = safeJson(parsed.data.context).slice(0, MAX_CONTEXT_CHARS);
  const historySnippet = safeJson(parsed.data.history ?? []).slice(0, 4000);
  try {
    // Stream the provider's answer to the caller; the guide's typewriter reveals it progressively.
    const result = streamText({
      model: getModel(),
      instructions: MASCOT_INSTRUCTIONS,
      prompt: buildPrompt(parsed.data.question, contextJson, historySnippet),
    });
    return result.toTextStreamResponse();
  } catch {
    return NextResponse.json({ ok: false, reason: "ai-error" }, { status: 503 });
  }
}

function safeJson(v: unknown): string {
  try {
    return JSON.stringify(v) ?? "";
  } catch {
    return "";
  }
}
