// Voice notes and screenshots → text. The text goes into the request box for the user to check;
// every quote in the review then comes from that text, never from the AI's reading of the file.
import { AiError } from "./ai";

export const AUDIO = ["audio/ogg", "audio/opus", "audio/mpeg", "audio/mp4", "audio/x-m4a", "audio/aac", "audio/wav", "audio/webm"] as const;
export const IMAGE = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_BYTES = 3_000_000; // Vercel functions accept ~4.5 MB bodies; base64 adds a third.

export const TRANSCRIBE_PROMPT = `This file is a message from a client to a freelancer: a voice note, or a screenshot of a chat or email.
Write out exactly what it says, word for word, in the language used. Keep Hinglish in Latin script as spoken; keep Hindi in Devanagari.
Do not summarise, translate, correct, or add anything. For a screenshot with several messages, write each message on its own line, in order, without names or times.
If a word cannot be made out, write [unclear]. If there is no message, return nothing. Return only the text.`;

const TIMEOUT = 30000;

async function timed(fn: (s: AbortSignal) => Promise<Response>): Promise<Response> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), TIMEOUT);
  try {
    return await fn(ctl.signal);
  } finally {
    clearTimeout(t);
  }
}

export async function geminiTranscribe(data: string, mime: string, key: string, model: string): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await timed((signal) =>
    fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({ contents: [{ role: "user", parts: [{ inline_data: { mime_type: mime, data } }, { text: TRANSCRIBE_PROMPT }] }] }),
      signal,
    }),
  );
  if (!res.ok) throw new AiError("Gemini", res.status);
  const j = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  return (j.candidates?.[0]?.content?.parts ?? []).map((p) => p.text ?? "").join("").trim();
}

/** Claude reads images (not audio). */
export async function claudeTranscribe(data: string, mime: string, key: string, model: string): Promise<string> {
  const res = await timed((signal) =>
    fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": key, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model,
        max_tokens: 2048,
        messages: [{ role: "user", content: [{ type: "image", source: { type: "base64", media_type: mime, data } }, { type: "text", text: TRANSCRIBE_PROMPT }] }],
      }),
      signal,
    }),
  );
  if (!res.ok) throw new AiError("Claude", res.status);
  const j = (await res.json()) as { content?: { type: string; text?: string }[] };
  return (j.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("").trim();
}

const reasonOf = (e: unknown) =>
  e instanceof AiError ? e.reason : /abort|timeout/i.test(`${(e as Error)?.name} ${(e as Error)?.message}`) ? "too slow (over 30 seconds)" : "could not be reached";

export function transcriberFromEnv(env: Record<string, string | undefined> = process.env) {
  const gKey = env.GEMINI_API_KEY;
  const cKey = env.ANTHROPIC_API_KEY;
  const g = env.MODEL_PRIMARY || "gemini-3.8-flash";
  const c = env.MODEL_CLAUDE || "claude-haiku-5-5";
  if (!gKey && !cKey) return null;
  // Same head-start idea as reviews: for screenshots, Claude starts if Gemini hasn't answered in 4 s.
  const hedge = Math.min(20000, Math.max(0, Number(env.TRANSCRIBE_HEDGE_MS ?? 4000)));
  return (data: string, mime: string): Promise<{ text: string; model: string }> => {
    const isImage = mime.startsWith("image/");
    const runs: { name: string; go: () => Promise<{ text: string; model: string }> }[] = [];
    if (gKey) runs.push({ name: "Gemini", go: async () => ({ text: await geminiTranscribe(data, mime, gKey, g), model: g }) });
    if (cKey && isImage) runs.push({ name: "Claude", go: async () => ({ text: await claudeTranscribe(data, mime, cKey, c), model: c }) });
    if (!runs.length) return Promise.reject(new Error("voice notes need a Gemini key on the server"));
    return new Promise((resolve, reject) => {
      const why: string[] = [];
      let started = 0, failed = 0, done = false;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const next = () => {
        if (done || started >= runs.length) return;
        const r = runs[started++];
        clearTimeout(timer);
        if (started < runs.length) timer = setTimeout(next, hedge);
        r.go().then(
          (out) => { if (!done) { done = true; clearTimeout(timer); resolve(out); } },
          (e) => {
            why.push(`${r.name} ${reasonOf(e)}`);
            failed++;
            if (done) return;
            if (failed === runs.length) { done = true; clearTimeout(timer); reject(new Error(why.join("; "))); }
            else if (failed === started) next();
          },
        );
      };
      next();
    });
  };
}
