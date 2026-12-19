import { NextResponse } from "next/server";
import { z } from "zod";
import { cloudFromEnv, ID } from "@/lib/cloud";
import { rateLimited } from "@/lib/ratelimit";

export const runtime = "nodejs";
const OFF = { error: "Cloud backup is not set up on this server. Use Export .json instead." };
const Body = z.object({ id: z.string().regex(ID, "Bad backup code."), reviews: z.array(z.record(z.string(), z.unknown())).max(50) });

export async function POST(req: Request) {
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests. Please wait a few minutes." }, { status: 429 });
  const cloud = cloudFromEnv();
  if (!cloud) return NextResponse.json(OFF, { status: 503 });
  const raw = await req.text();
  if (raw.length > 3_500_000) return NextResponse.json({ error: "Backup is too large. Delete old reviews first." }, { status: 413 });
  let json: unknown = null;
  try { json = JSON.parse(raw); } catch { /* handled below */ }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid" }, { status: 400 });
  try {
    await cloud.put("plainsight_backups", parsed.data.id, { reviews: parsed.data.reviews, at: new Date().toISOString() });
    return NextResponse.json({ ok: true, count: parsed.data.reviews.length });
  } catch {
    return NextResponse.json({ error: "Couldn't save the backup right now." }, { status: 502 });
  }
}

export async function GET(req: Request) {
  const cloud = cloudFromEnv();
  if (!cloud) return NextResponse.json(OFF, { status: 503 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!ID.test(id)) return NextResponse.json({ error: "That backup code doesn't look right." }, { status: 400 });
  try {
    const p = (await cloud.get("plainsight_backups", id)) as { reviews?: unknown[]; at?: string } | null;
    if (!p?.reviews) return NextResponse.json({ error: "No backup found for that code." }, { status: 404 });
    return NextResponse.json(p);
  } catch {
    return NextResponse.json({ error: "Couldn't reach the backup right now." }, { status: 502 });
  }
}
