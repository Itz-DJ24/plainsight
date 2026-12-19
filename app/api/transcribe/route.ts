import { NextResponse } from "next/server";
import { z } from "zod";
import { AUDIO, IMAGE, MAX_BYTES, transcriberFromEnv } from "@/lib/transcribe";
import { rateLimited } from "@/lib/ratelimit";

export const runtime = "nodejs";
export const maxDuration = 60;

const Body = z.object({
  data: z.string().min(16, "The file is empty.").max(Math.ceil((MAX_BYTES * 4) / 3) + 8, "Keep files under 3 MB (about 3 minutes of voice note)."),
  mime: z.enum([...AUDIO, ...IMAGE], { message: "Use a voice note (ogg, opus, mp3, m4a, wav) or a screenshot (png, jpg, webp)." }),
});

export async function POST(req: Request) {
  if (rateLimited(req)) return NextResponse.json({ error: "Too many requests in a short time. Please wait a few minutes." }, { status: 429 });
  let json: unknown;
  try {
    json = await req.json();
  } catch {
    return NextResponse.json({ error: "Send JSON: { data, mime }" }, { status: 400 });
  }
  const parsed = Body.safeParse(json);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.issues[0]?.message ?? "Invalid file" }, { status: 400 });
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(parsed.data.data)) return NextResponse.json({ error: "The file could not be read." }, { status: 400 });
  const t = transcriberFromEnv();
  if (!t) return NextResponse.json({ error: "Voice notes and screenshots need an AI key on the server. Type or paste the message instead." }, { status: 503 });
  try {
    const out = await t(parsed.data.data, parsed.data.mime);
    if (!out.text) return NextResponse.json({ error: "No message found in that file." }, { status: 422 });
    return NextResponse.json({ text: out.text.slice(0, 6000), model: out.model });
  } catch (e) {
    return NextResponse.json({ error: `Couldn't read the file this time (${(e as Error).message}). Type or paste the message instead.` }, { status: 502 });
  }
}
