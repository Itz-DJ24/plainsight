import { afterEach, describe, expect, it, vi } from "vitest";
import { aiFromEnv, buildPrompt } from "@/lib/ai";
import { review } from "@/lib/pipeline";

const TEXT = "We need a booking website for our salon in Delhi. Maybe add payments later.";
const ITEMS = {
  items: [
    { decision: 1, label: "Deliverable", value: "booking website", quote: "a booking website", hedged: false },
    { decision: 3, label: "Feature", value: "payments", quote: "Maybe add payments later", hedged: true },
    { decision: 3, label: "Feature", value: "loyalty points", quote: "loyalty points for regulars", hedged: false },
  ],
};

afterEach(() => vi.unstubAllGlobals());

describe("AI layer", () => {
  it("prompt fences the request as data", () => {
    expect(buildPrompt("hello")).toContain("<<<REQUEST\nhello\nREQUEST>>>");
  });

  it("uses Gemini, then code checks every quote", async () => {
    const fetchMock = vi.fn(async (_url: string) => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(ITEMS) }] } }] }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const ai = aiFromEnv({ GEMINI_API_KEY: "k" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("ai");
    expect(r.model).toBe("gemini-3.8-flash");
    expect(String(fetchMock.mock.calls[0][0])).toContain("gemini-3.8-flash:generateContent");
    expect(r.dropped.map((d) => d.value)).toEqual(["loyalty points"]);
    expect(r.items.find((i) => i.value === "payments")?.status).toBe("unclear");
  });

  it("falls back to Groq when Gemini fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      String(url).includes("groq")
        ? new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(ITEMS) } }] }), { status: 200 })
        : new Response("down", { status: 503 }),
    ));
    const ai = aiFromEnv({ GEMINI_API_KEY: "k", GROQ_API_KEY: "g" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("ai-fallback");
    expect(r.model).toBe("openai/gpt-oss-120b");
  });

  it("drops to rules-only when every model fails", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("down", { status: 500 })));
    const ai = aiFromEnv({ GEMINI_API_KEY: "k", GROQ_API_KEY: "g" })!;
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("rules");
    expect(r.items.length).toBeGreaterThan(0);
  });

  it("no keys → rules only", () => expect(aiFromEnv({})).toBeNull());
});

describe("AI layer: Claude and failure reasons", () => {
  it("a slow Gemini doesn't hold up the answer: Claude starts after the head start and wins", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.includes("generativelanguage")) {
        await new Promise((r) => setTimeout(r, 1500));
        return new Response("{}", { status: 503 });
      }
      return new Response(JSON.stringify({ content: [{ type: "tool_use", name: "propose_items", input: ITEMS }] }), { status: 200 });
    });
    const t0 = Date.now();
    const out = await aiFromEnv({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "c", AI_HEDGE_MS: "100" })!(TEXT);
    expect(out.model).toBe("claude-haiku-5-5");
    expect(Date.now() - t0).toBeLessThan(1000);
  });
  it("uses Claude's tool call when Gemini is busy", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string) => {
      calls.push(url);
      if (url.includes("generativelanguage")) return new Response("{}", { status: 429 });
      return new Response(JSON.stringify({ content: [{ type: "tool_use", name: "propose_items", input: ITEMS }] }), { status: 200 });
    });
    const ai = aiFromEnv({ GEMINI_API_KEY: "g", ANTHROPIC_API_KEY: "c" });
    const r = await review(TEXT, { mask: false, ai });
    expect(r.mode).toBe("ai-fallback");
    expect(r.model).toBe("claude-haiku-5-5");
    expect(calls.some((u) => u.includes("api.anthropic.com"))).toBe(true);
    expect(r.dropped.map((d) => d.value)).toContain("loyalty points");
  });
  it("explains in plain words why the AI was skipped", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 429 }));
    const r = await review(TEXT, { mask: false, ai: aiFromEnv({ GEMINI_API_KEY: "g", GROQ_API_KEY: "q" }) });
    expect(r.mode).toBe("rules");
    expect(r.notes[0]).toMatch(/Gemini busy or out of free quota; Groq busy or out of free quota/);
  });
});
