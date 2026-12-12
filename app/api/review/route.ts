import { NextResponse } from "next/server";
import { z } from "zod";
import { review } from "@/lib/pipeline";
import { aiFromEnv } from "@/lib/ai";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  text: z.string().trim().min(3, "Paste a request first.").max(6000, "Keep requests under 6,000 characters."),
  mask: z.boolean().optional().default(true),
  mode: z.enum(["auto", "rules"]).optional().default("auto"),
});

export async function POST(req: Request) {
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Send JSON: { text, mask }" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  }
  const { text, mask, mode } = parsed.data;
  const ai = mode === "rules" ? null : aiFromEnv();
  const result = await review(text, { mask, ai });
  if (mode === "rules") result.notes = ["Rules-only mode was chosen in Settings."];
  return NextResponse.json(result);
}

export async function GET() {
  const ai = aiFromEnv();
  return NextResponse.json({
    ok: true,
    ai: Boolean(ai),
    primary: process.env.GEMINI_API_KEY ? process.env.MODEL_PRIMARY || "gemini-3.8-flash" : null,
    fallback: process.env.GROQ_API_KEY ? process.env.MODEL_FALLBACK || "openai/gpt-oss-120b" : null,
  });
}
