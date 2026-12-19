import { NextResponse } from "next/server";
import { z } from "zod";
import { reply } from "@/lib/pipeline";
import { aiFromEnv } from "@/lib/ai";
import { rateLimited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  version: z.object({
    id: z.string().max(100),
    text: z.string().min(1).max(20000),
    replies: z.array(z.string().max(6000)).max(10).optional(),
    template: z.enum(["website", "app", "logo", "ecommerce"]).default("website"),
    version: z.number().int().min(1).max(50).default(1),
    replyFrom: z.number().int().min(0).optional(),
  }),
  reply: z.string().trim().min(2, "Paste the client's reply first.").max(6000, "Keep the reply under 6,000 characters."),
  mask: z.boolean().optional().default(true),
  mode: z.enum(["auto", "rules"]).optional().default("auto"),
});

export async function POST(req: Request) {
  if (rateLimited(req)) return NextResponse.json({ error: "Too many reviews in a short time. Please wait a few minutes." }, { status: 429 });
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Send JSON: { version, reply }" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid request" }, { status: 400 });
  const { version, reply: answer, mask, mode } = parsed.data;
  if (version.text.length + answer.length > 24000) return NextResponse.json({ error: "This conversation is too long to check again." }, { status: 400 });
  const ai = mode === "rules" ? null : aiFromEnv();
  const result = await reply(version, answer, { mask, ai });
  if (mode === "rules") result.notes = ["Rules-only mode was chosen in Settings.", ...result.notes.filter((n) => !/AI/.test(n))];
  return NextResponse.json(result);
}
