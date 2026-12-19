import { NextResponse } from "next/server";
import { z } from "zod";
import { cloudFromEnv, ID } from "@/lib/cloud";
import { rateLimited } from "@/lib/ratelimit";

export const runtime = "nodejs";
const OFF = { error: "Synced answers are not set up on this server. Send answers on WhatsApp instead." };
const Body = z.object({ id: z.string().regex(ID, "Bad link."), text: z.string().trim().min(1, "Answer at least one question.").max(4000) });

/** The client's answer page saves its answers here (as well as sending them on WhatsApp). */
export async function POST(req: Request) {
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  const cloud = cloudFromEnv();
  if (!cloud) return NextResponse.json(OFF, { status: 503 });
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid" }, { status: 400 });
  try {
    await cloud.put("plainsight_answers", parsed.data.id, { text: parsed.data.text, at: new Date().toISOString() });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Couldn't save the answers. Send them on WhatsApp instead." }, { status: 502 });
  }
}

/** The freelancer's app picks them up with the same id. */
export async function GET(req: Request) {
  const cloud = cloudFromEnv();
  if (!cloud) return NextResponse.json(OFF, { status: 503 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return NextResponse.json({ error: "Bad id." }, { status: 400 });
  try {
    const p = (await cloud.get("plainsight_answers", id)) as { text?: string; at?: string } | null;
    if (!p?.text) return NextResponse.json({ error: "No answers yet." }, { status: 404 });
    return NextResponse.json({ text: p.text, at: p.at });
  } catch {
    return NextResponse.json({ error: "Couldn't check for answers right now." }, { status: 502 });
  }
}
